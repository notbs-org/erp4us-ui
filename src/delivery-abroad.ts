import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { LucideGlobe } from '@lucide/angular';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { ArticleApi } from './article-api';
import { Preferences } from './preferences';
import { RecordLink } from './record-link';
import {
  isTaxFree,
  readDeliveryAbroad,
  taxCaseLabels,
  type DeliveryAbroad,
  type TaxCase,
} from './tax-case';

/** Says while a quotation or an order is written that the customer is
 * supplied abroad and how that will be billed. Nothing for customers at
 * home, and nothing when it cannot be told. */
@Component({
  selector: 'nabs-delivery-abroad',
  imports: [HlmAlertImports, LucideGlobe, RecordLink],
  template: `
    @if (abroad(); as facts) {
      <div hlmAlert role="note">
        <svg lucideGlobe aria-hidden="true"></svg>
        <p hlmAlertTitle class="m-0">{{ title() }}</p>
        <div hlmAlertDescription>
          @if (facts.vatIdMissing) {
            <p class="m-0">
              {{ t()('deliveryAbroadVatId') }}
              <nabs-record-link kind="partner" [ref]="customerId()">{{
                t()('deliveryAbroadVatIdAdd')
              }}</nabs-record-link>
            </p>
          } @else {
            <p class="m-0">
              {{ said('deliveryAbroadGoods', facts.goods) }}
              {{ said('deliveryAbroadServices', facts.services) }}
            </p>
          }
          @if (!facts.withinEu) {
            <p class="m-0">{{ t()('deliveryAbroadCustoms') }}</p>
          }
        </div>
      </div>
    }
  `,
})
export class DeliveryAbroadNote {
  readonly customerId = input<string | null | undefined>(null);
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly abroad = signal<DeliveryAbroad | null>(null);

  constructor() {
    effect((onCleanup) => {
      const id = this.customerId();
      this.api.scopedContext();
      this.abroad.set(null);
      if (!id || !this.api.freshCredential()) return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void readDeliveryAbroad(id, {
        headers: this.api.requestHeaders(),
        signal: controller.signal,
      }).then((read) => {
        if (!controller.signal.aborted && read.kind === 'ok')
          this.abroad.set(read.value.abroad ? read.value : null);
      });
    });
  }

  protected readonly title = computed(() => {
    const code = this.abroad()?.country ?? '';
    const names = new Intl.DisplayNames(this.preferences.locale(), {
      type: 'region',
      fallback: 'code',
    });
    return this.t()('deliveryAbroad').replace(
      '{country}',
      code ? (names.of(code) ?? code) : '–',
    );
  });

  protected said(
    message: 'deliveryAbroadGoods' | 'deliveryAbroadServices',
    kind: TaxCase,
  ) {
    return isTaxFree(kind)
      ? this.t()(message).replace('{case}', this.t()(taxCaseLabels[kind]))
      : '';
  }
}
