import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { ArticleApi } from './article-api';
import type { OwnerRead } from './owner-client';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';
import { RecordCell, RecordList, type RecordColumn } from './record-list';
import {
  listSupplierInvoices,
  owed,
  supplierInvoicesRoute,
  type SupplierInvoice,
  type SupplierInvoicePage,
} from './supplier-invoice-api';
import { Feedback, StatusLabel } from './ui';
import { status, Values } from './values';

// The supplier's invoices that name a purchase order. Hidden without one.
@Component({
  selector: 'nabs-purchase-order-invoices',
  imports: [Feedback, RecordCell, RecordList, StatusLabel],
  template: `
    @if (loaded(); as invoices) {
      @if (invoices.kind !== 'ok' || invoices.value.items.length) {
        <section
          class="mt-(--section-gap) min-w-0 rounded-lg border bg-card p-4 text-card-foreground [overflow-wrap:anywhere] @container"
          aria-labelledby="purchase-order-invoices-heading"
        >
          <h2
            id="purchase-order-invoices-heading"
            class="mt-0 mb-3 text-base font-semibold"
          >
            {{ t()('supplierInvoiceList') }}
          </h2>
          @if (invoices.kind === 'ok') {
            <nabs-record-list
              key="id"
              [caption]="t()('supplierInvoiceList')"
              [hideCaption]="true"
              [columns]="columns()"
              [rows]="invoices.value.items"
            >
              <ng-template
                [nabsCellOf]="invoices.value.items"
                nabsCell="status"
                let-item
              >
                @let state = invoiceStatus(item.status);
                <nabs-status-label [tone]="state.tone" [icon]="state.icon">{{
                  t()(state.label)
                }}</nabs-status-label>
              </ng-template>
            </nabs-record-list>
          } @else {
            <nabs-feedback tone="error" [message]="t()('siUnavailable')" />
          }
        </section>
      }
    }
  `,
})
export class PurchaseOrderInvoices {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  private readonly format = inject(Values).format;
  readonly orderId = input.required<string>();
  protected readonly loaded = signal<OwnerRead<SupplierInvoicePage> | null>(
    null,
  );
  protected readonly invoiceStatus = (state: string) =>
    status('supplierInvoice', state);
  protected readonly columns = computed((): RecordColumn<SupplierInvoice>[] => {
    const t = this.t();
    const format = this.format();
    const queryParams = recordScopeQuery(this.api.grant());
    return [
      {
        key: 'number',
        label: t('siInvoice'),
        header: true,
        value: (item) => item.invoice.number,
        link: (item) => ({
          route: [supplierInvoicesRoute, item.id],
          queryParams,
        }),
      },
      {
        key: 'issued',
        label: t('siIssueDate'),
        value: (item) => format.date(item.invoice.issueDate),
      },
      {
        key: 'due',
        label: t('siDueDate'),
        value: (item) =>
          item.invoice.dueDate ? format.date(item.invoice.dueDate) : '–',
      },
      {
        key: 'gross',
        label: t('siGross'),
        numeric: true,
        value: (item) => format.money(owed(item), item.invoice.currency),
      },
      { key: 'status', label: t('siStatus') },
    ];
  });

  constructor() {
    effect((onCleanup) => {
      const id = this.orderId();
      this.loaded.set(null);
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      const { signal } = controller;
      void listSupplierInvoices(
        this.api.requestHeaders(),
        signal,
        null,
        undefined,
        id,
      ).then((result) => {
        if (!signal.aborted) this.loaded.set(result);
      });
    });
  }
}
