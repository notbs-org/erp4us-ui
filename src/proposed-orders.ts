import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArticleApi } from './article-api';
import type { ProposedOrder } from './order-purchasing-api';
import { partnersRoute } from './partner-api';
import { Preferences } from './preferences';
import { PriceBreakNote } from './price-break-note';
import { recordScopeQuery } from './record-links';
import { findArticleBySku } from './supplier-catalog-api';
import { Values } from './values';

/** Procurement's proposed purchase orders for stock, one per supplier, with
 * their lines. */
@Component({
  selector: 'nabs-proposed-orders',
  imports: [PriceBreakNote, RouterLink],
  template: `
    @for (order of orders(); track order.supplier.id + order.currency) {
      <article
        class="rounded-sm border px-3 py-2"
        [attr.aria-label]="order.supplier.name"
      >
        <h3 class="m-0 text-sm font-semibold">
          <a
            [routerLink]="[partnersRoute, order.supplier.id, 'file']"
            [queryParams]="scopeQuery()"
            ><bdi>{{ order.supplier.name }}</bdi>
            <span class="font-mono text-muted-foreground">
              {{ order.supplier.code }}</span
            ></a
          >
        </h3>
        <p class="m-0">
          {{ t()('orderPurchasingExpected') }}:
          {{ format().date(order.expectedDate) }}
          @if (order.total !== null) {
            · {{ t()('orderPurchasingTotal') }}:
            {{ format().money(order.total, order.currency) }}
          }
        </p>
        <ul class="my-1 ps-4">
          @for (line of order.lines; track $index) {
            <li>
              {{ format().ordered(line.quantity, line.packed) }} ×
              @if (articleIds()[line.sku]; as id) {
                <a [routerLink]="['/products', id]" [queryParams]="scopeQuery()"
                  >{{ line.sku
                  }}{{ line.version ? ' · ' + line.version.label : '' }} ·
                  {{ line.name }}</a
                >
              } @else {
                {{ line.sku
                }}{{ line.version ? ' · ' + line.version.label : '' }} ·
                {{ line.name }}
              }
              @if (line.supplierArticleNumber; as number) {
                ({{ t()('orderPurchasingSupplierNumber') }}
                <bdi>{{ number }}</bdi>)
              }
              @if (line.unitPrice !== null && line.net !== null) {
                ·
                {{
                  format().unitPrice(
                    line.unitPrice,
                    line.pricePer,
                    'EA',
                    order.currency
                  )
                }}
                · {{ t()('orderPurchasingNet') }}
                {{ format().money(line.net, order.currency) }}
              }
              @if (line.packed; as packed) {
                @if (packed.needed !== line.quantity) {
                  ·
                  {{
                    t()('orderPurchasingPackedNeeded').replace(
                      '{quantity}',
                      format().quantity(packed.needed, 'EA')
                    )
                  }}
                }
              }
              @if (line.net !== null) {
                <nabs-price-break-note
                  [from]="line.priceBreakFrom"
                  [cheaper]="line.cheaperBreak"
                  [quantity]="line.quantity"
                  [net]="line.net"
                  [currency]="order.currency"
                />
              }
            </li>
          }
        </ul>
      </article>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class ProposedOrders {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  readonly orders = input.required<readonly ProposedOrder[]>();
  protected readonly partnersRoute = partnersRoute;
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant() ?? undefined),
  );
  /** Article IDs by SKU: the proposal names articles only by SKU. */
  protected readonly articleIds = signal<Readonly<Record<string, string>>>({});

  constructor() {
    effect((onCleanup) => {
      const skus = this.orders().flatMap((order) =>
        order.lines.map((line) => line.sku),
      );
      const active = new AbortController();
      onCleanup(() => active.abort());
      untracked(() => void this.findArticles(skus, active.signal));
    });
  }

  // Resolve each SKU once, a few at a time; an unresolved article stays text.
  private async findArticles(skus: (string | null)[], signal: AbortSignal) {
    const known = this.articleIds();
    const pending = [...new Set(skus)].filter((sku) => sku && !known[sku]);
    const headers = this.api.requestHeaders();
    const next = async (): Promise<void> => {
      const sku = pending.shift();
      if (!sku || signal.aborted) return;
      const found = await findArticleBySku(sku, headers, signal);
      if (signal.aborted) return;
      if (found.kind === 'found')
        this.articleIds.update((ids) => ({ ...ids, [sku]: found.article.id }));
      return next();
    };
    await Promise.all(Array.from({ length: 4 }, next));
  }
}
