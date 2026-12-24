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
import { PurchaseOrderStep } from './purchase-order-step';
import { stepBy } from './actor-name';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import {
  issueOrderPurchaseOrder,
  orderPurchasePdfPath,
  orderPurchasingGrants as grants,
  readOrderPurchaseOrder,
  type OrderPurchaseOrder,
  type PurchasingWrite,
  orderedVersions,
} from './order-purchasing-api';
import { Preferences } from './preferences';
import { RecordLink } from './record-link';
import { Feedback, StatusLabel } from './ui';
import { RecordMail } from './record-mail';
import { statuses, Values } from './values';

// Purchase orders with their facts, lines and the steps on them:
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
    PurchaseOrderStep,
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
            @if (order.number) {
              <span class="font-semibold">{{ order.number }}</span>
            }
            <nabs-status-label
              [tone]="purchaseStatus[order.state].tone"
              [icon]="purchaseStatus[order.state].icon"
              >{{ t()(purchaseStatus[order.state].label) }}</nabs-status-label
            >
            @if (order.overdue) {
              <nabs-status-label tone="error">{{
                t()('orderPurchasingOverdue')
              }}</nabs-status-label>
            }
          </dd>
          @if (order.cancellation; as cancellation) {
            <dt>{{ t()('orderPurchasingCancelledState') }}</dt>
            <dd>
              {{ format().instant(cancellation.cancelledAt) }}
              @if (by(cancellation); as actor) {
                · {{ actor }}
              }
            </dd>
            <dt>{{ t()('orderPurchasingCancelReason') }}</dt>
            <dd>{{ cancellation.reason }}</dd>
          } @else {
            <dt>{{ t()('orderPurchasingExpected') }}</dt>
            <dd>
              <nabs-purchase-due [order]="order" />
            </dd>
          }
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
                    <td
                      hlmTd
                      class="[overflow-wrap:normal] whitespace-normal tabular-nums"
                    >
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
        @let arriving =
          order.state === 'issued' || order.state === 'partly_received';
        @if (order.state === 'draft' || arriving) {
          <p class="m-0 flex flex-wrap items-center gap-2">
            @if (order.state === 'draft' && canIssue()) {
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
            }
            @if (arriving && canConfirm()) {
              <button
                hlmBtn
                variant="outline"
                type="button"
                [attr.aria-expanded]="isOpen(order, 'confirm')"
                (click)="toggle(order, 'confirm')"
              >
                <nabs-action-icon action="confirm" />
                {{ t()('orderPurchasingConfirm') }}
              </button>
            }
            @if (canIssue()) {
              <button
                hlmBtn
                variant="outline"
                type="button"
                [attr.aria-expanded]="isOpen(order, 'cancel')"
                (click)="toggle(order, 'cancel')"
              >
                <nabs-action-icon action="stop" />
                {{ t()('orderPurchasingCancel') }}
              </button>
            }
          </p>
          @if (open()?.id === order.id) {
            <nabs-purchase-order-step
              [order]="order"
              [step]="open()!.step"
              (answered)="finish(order, $event)"
            />
          }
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
  protected readonly canIssue = computed(() => this.may(grants.issue));
  protected readonly canConfirm = computed(() => this.may(grants.confirm));
  /** The step whose form is open. */
  protected readonly open = signal<{
    id: string;
    step: 'confirm' | 'cancel';
  } | null>(null);
  protected readonly hasDraft = computed(() =>
    this.orders().some((order) => order.state === 'draft'),
  );
  private readonly lifetime = new AbortController();
  // Reused only to repeat the same command after an unconfirmed answer.
  private retry: { key: string; id: string } | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  private may(grant: string) {
    const held = this.api.grant()?.permissions ?? [];
    return held.includes(grants.read) && held.includes(grant);
  }
  protected by(step: { by: string | null; byName: string | null }) {
    return stepBy(this.t(), this.api.actorId(), step.by, step.byName);
  }
  protected isOpen(order: OrderPurchaseOrder, step: 'confirm' | 'cancel') {
    const open = this.open();
    return open?.id === order.id && open.step === step;
  }
  protected toggle(order: OrderPurchaseOrder, step: 'confirm' | 'cancel') {
    this.message.set(null);
    this.open.set(this.isOpen(order, step) ? null : { id: order.id, step });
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
    if (result.kind === 'unknown') {
      this.message.set('orderPurchasingUnknown');
      return;
    }
    this.retry = null;
    await this.finish(order, result);
    if (result.kind === 'ok') this.message.set('stockOrderIssued');
  }

  /** A step was answered: shows the saved order, or reads the one that
   * changed in the meantime. */
  protected async finish(
    order: OrderPurchaseOrder,
    result: PurchasingWrite<OrderPurchaseOrder>,
  ) {
    this.open.set(null);
    // Answers to a command carry no tags.
    if (result.kind === 'ok')
      return this.replace({ ...result.value, tags: order.tags });
    this.message.set(
      result.kind === 'conflict'
        ? 'orderPurchasingStale'
        : result.kind === 'denied'
          ? 'orderPurchasingWriteDenied'
          : 'orderPurchasingInvalid',
    );
    if (result.kind !== 'conflict') return;
    const signal = this.lifetime.signal;
    const read = await readOrderPurchaseOrder(
      order.id,
      this.api.requestHeaders(),
      signal,
    );
    if (!signal.aborted && read.kind === 'ok') this.replace(read.value);
  }

  private replace(saved: OrderPurchaseOrder) {
    this.orders.update((list) =>
      list.map((entry) => (entry.id === saved.id ? saved : entry)),
    );
  }
}
