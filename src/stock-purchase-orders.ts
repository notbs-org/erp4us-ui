import { PriceBreakNote } from './price-break-note';
import { ActionIcon } from './action-icon';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  model,
  signal,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { PurchaseDue } from './purchase-due';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import {
  issueOrderPurchaseOrder,
  orderPurchasePdfPath,
  orderPurchasingGrants as grants,
  type OrderPurchaseOrder,
  orderedVersions,
} from './order-purchasing-api';
import { Preferences } from './preferences';
import { RecordLink } from './record-link';
import { Feedback, StatusLabel } from './ui';
import { RecordMail } from './record-mail';
import { statuses, Values } from './values';

// Purchase orders with their facts, lines and the explicit Issue command:
// the purchase-order detail, and the drafts just made for stock or a reorder.
// Every figure is Procurement's answer.
@Component({
  selector: 'nabs-stock-purchase-orders',
  imports: [
    RecordLink,
    ActionIcon,
    HlmButtonImports,
    HlmTableImports,
    Feedback,
    PriceBreakNote,
    PurchaseDue,
    RecordMail,
    StatusLabel,
  ],
  template: `
    @for (order of orders(); track order.id) {
      <section
        class="order"
        [attr.aria-label]="order.number ?? t()('orderPurchasingDraft')"
      >
        <dl
          class="m-0 grid grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-4 gap-y-2 [&_dt]:text-muted-foreground"
        >
          <dt>{{ t()('orderPurchaseListSupplier') }}</dt>
          <dd>
            <nabs-record-link kind="partner" [ref]="order.supplier.id"
              ><bdi>{{ order.supplier.name }}</bdi></nabs-record-link
            >
            <bdi class="font-mono text-muted-foreground">
              {{ order.supplier.code }}</bdi
            >
          </dd>
          <dt>{{ t()('purchaseOrderSummary') }}</dt>
          <dd class="flex flex-wrap items-center gap-2">
            <span class="font-semibold">{{
              order.number ?? t()('orderPurchasingDraft')
            }}</span>
            <nabs-status-label
              [tone]="purchaseStatus[order.state].tone"
              [icon]="purchaseStatus[order.state].icon"
              >{{ t()(purchaseStatus[order.state].label) }}</nabs-status-label
            >
          </dd>
          <dt>{{ t()('orderPurchasingExpected') }}</dt>
          <dd>
            <nabs-purchase-due [order]="order" />
          </dd>
          @if (order.confirmation?.supplierReference; as reference) {
            <dt>{{ t()('orderPurchasingSupplierReference') }}</dt>
            <dd>
              <bdi>{{ reference }}</bdi>
            </dd>
          }
          @if (order.total !== null) {
            <dt>{{ t()('orderPurchasingTotal') }}</dt>
            <dd>{{ format().money(order.total, order.currency) }}</dd>
          }
        </dl>
        <!-- Focusable, so a narrow screen scrolls the lines by keyboard. -->
        <div
          class="overflow-x-auto"
          tabindex="0"
          role="region"
          [attr.aria-label]="t()('purchaseOrderLines')"
        >
          <table hlmTable [attr.aria-label]="t()('purchaseOrderLines')">
            <thead hlmTHead>
              <tr hlmTr>
                <th hlmTh scope="col">{{ t()('purchaseOrderQuantity') }}</th>
                <th hlmTh scope="col">{{ t()('purchaseOrderArticle') }}</th>
                <th hlmTh scope="col">
                  {{ t()('purchaseOrderSupplierNumber') }}
                </th>
                @if (order.total !== null) {
                  <th hlmTh scope="col">
                    {{ t()('orderPurchasingUnitPrice') }}
                  </th>
                  <th hlmTh scope="col">{{ t()('purchaseOrderNet') }}</th>
                }
                <th hlmTh scope="col">{{ t()('orderPurchasingExpected') }}</th>
              </tr>
            </thead>
            <tbody hlmTBody>
              @for (line of order.lines; track $index) {
                <tr hlmTr>
                  <td hlmTd class="min-w-32 tabular-nums whitespace-normal">
                    {{ format().ordered(line.quantity, line.packed) }}
                  </td>
                  <td hlmTd class="min-w-36 whitespace-normal">
                    @if (line.sku) {
                      <span class="font-mono"
                        ><nabs-record-link kind="article" [ref]="line.sku">{{
                          line.sku
                        }}</nabs-record-link></span
                      >
                      @if (line.version; as version) {
                        · {{ version.label }}
                      }
                      <br />
                    }
                    {{ line.name }}
                  </td>
                  <td hlmTd>
                    <bdi>{{ line.supplierArticleNumber ?? '' }}</bdi>
                  </td>
                  @if (line.unitPrice !== null && line.net !== null) {
                    <td hlmTd class="whitespace-normal tabular-nums">
                      {{
                        format().unitPrice(
                          line.unitPrice,
                          line.pricePer,
                          'EA',
                          order.currency
                        )
                      }}
                      <nabs-price-break-note
                        [from]="line.priceBreakFrom"
                        [cheaper]="line.cheaperBreak"
                        [quantity]="line.quantity"
                        [net]="line.net"
                        [currency]="order.currency"
                      />
                    </td>
                    <td hlmTd class="tabular-nums">
                      {{ format().money(line.net, order.currency) }}
                    </td>
                  }
                  <td hlmTd>{{ format().date(line.dueDate) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (order.state === 'draft' && canIssue()) {
          <p class="m-0 flex flex-wrap items-center gap-2">
            <button
              hlmBtn
              type="button"
              aria-describedby="stock-orders-issue-help"
              [disabled]="busy()"
              (click)="issue(order)"
            >
              <nabs-action-icon action="publish" />
              {{ t()('orderPurchasingIssue') }}
            </button>
          </p>
        }
        @if (order.number && order.state !== 'draft') {
          <nabs-record-mail
            [record]="{ kind: 'order-purchase-order', id: order.id }"
            [number]="order.number"
            [partnerId]="order.supplier.id"
            [pdfPath]="order.total === null ? null : pdfPath(order)"
            [sendable]="order.state !== 'cancelled' && order.total !== null"
            [articleVersions]="orderedVersions(order.lines)"
            audience="supplier"
          />
        }
      </section>
    }
    @if (canIssue() && hasDraft()) {
      <p id="stock-orders-issue-help" class="text-sm text-muted-foreground">
        {{ t()('orderPurchasingIssueHelp') }}
      </p>
    }
    <nabs-feedback
      [tone]="message() === 'stockOrderIssued' ? 'neutral' : 'error'"
      [message]="message() ? t()(message()!) : ''"
    />
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--section-gap, var(--space-4));
      overflow-wrap: anywhere;
    }
    .order {
      display: grid;
      gap: var(--space-3);
    }
  `,
})
export class StockPurchaseOrders {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  protected readonly orderedVersions = orderedVersions;
  protected readonly purchaseStatus = statuses.purchaseOrder;
  protected readonly pdfPath = orderPurchasePdfPath;
  readonly orders = model.required<OrderPurchaseOrder[]>();
  protected readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  protected readonly canIssue = computed(() => {
    const held = this.api.grant()?.permissions ?? [];
    return held.includes(grants.read) && held.includes(grants.issue);
  });
  protected readonly hasDraft = computed(() =>
    this.orders().some((order) => order.state === 'draft'),
  );
  private readonly lifetime = new AbortController();
  // Reused only to repeat the same command after an unconfirmed answer.
  private retry: { key: string; id: string } | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  protected async issue(order: OrderPurchaseOrder) {
    if (this.busy()) return;
    const key = `${order.id}:${order.revision}`;
    if (this.retry?.key !== key) this.retry = { key, id: crypto.randomUUID() };
    const signal = this.lifetime.signal;
    this.busy.set(true);
    this.message.set(null);
    const result = await issueOrderPurchaseOrder(
      order,
      this.retry.id,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'ok') {
      this.retry = null;
      this.orders.update((list) =>
        list.map((entry) => (entry.id === order.id ? result.value : entry)),
      );
      this.message.set('stockOrderIssued');
      return;
    }
    if (result.kind !== 'unknown') this.retry = null;
    this.message.set(
      result.kind === 'conflict'
        ? 'orderPurchasingStale'
        : result.kind === 'denied'
          ? 'orderPurchasingWriteDenied'
          : result.kind === 'unknown'
            ? 'orderPurchasingUnknown'
            : 'orderPurchasingInvalid',
    );
  }
}
