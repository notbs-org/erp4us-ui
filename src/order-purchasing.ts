import { DateField } from './date-field';
import { PurchaseDue } from './purchase-due';
import { PriceBreakNote } from './price-break-note';
import { ActionIcon } from './action-icon';
import {
  Component,
  computed,
  linkedSignal,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { stepBy } from './actor-name';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ArticleApi } from './article-api';
import { pooled } from './article-insights-api';
import type { Message } from './messages';
import { RecordLink } from './record-link';
import { refusalText, type Refusal } from './refusal';
import {
  cancelOrderPurchaseOrder,
  confirmOrderPurchaseOrder,
  createDrafts,
  issueOrderPurchaseOrder,
  listOrderPurchaseOrders,
  orderPurchasePdfPath,
  orderPurchasingGrants as grants,
  readAvailability,
  readProposal,
  readReceipts,
  receiveGoods,
  type Availability,
  type AvailabilityPart,
  type OrderPurchaseOrder,
  type Proposal,
  type PurchaseReceipt,
  type ReceiptLine,
  type PurchasingRead,
  type PurchasingWrite,
  orderedVersions,
  type UnresolvedPart,
} from './order-purchasing-api';
import { goodsReceiptGrants, goodsReceiptRoute } from './goods-receipt-route';
import { Preferences } from './preferences';
import { RecordCell, RecordList, type RecordColumn } from './record-list';
import { statuses, Values } from './values';
import { recordScopeQuery } from './record-links';
import { salesOrdersRoute } from './sales-api';
import { purchaseProcess } from './process-stages';
import { ProcessStrip } from './process-strip';
import { purchaseDirectoryRoute } from './purchase-directory-api';
import { Feedback, StatusLabel } from './ui';
import { RecordMail } from './record-mail';
import { assemblableArticles, assemblyGrants } from './assembly-order-api';
import { findArticleBySku } from './supplier-catalog-api';
import { UnresolvedParts } from './unresolved-parts';

const writeFailures = {
  denied: 'orderPurchasingWriteDenied',
  missing: 'orderPurchasingMissingOrder',
  conflict: 'orderPurchasingConflict',
  invalid: 'orderPurchasingInvalid',
  unknown: 'orderPurchasingUnknown',
} as const satisfies Record<
  Exclude<PurchasingWrite<unknown>['kind'], 'ok'>,
  Message
>;
const readFailures = {
  denied: 'orderPurchasingDenied',
  missing: 'orderPurchasingMissingOrder',
  unavailable: 'orderPurchasingUnavailable',
} as const satisfies Record<
  Exclude<PurchasingRead<unknown>['kind'], 'ok'>,
  Message
>;
const reasonPattern = /^\S(?:[^\x00-\x1f\x7f]*\S)?$/;

// What a confirmed Sales order is missing, the purchase proposal per
// preferred supplier and the purchase orders raised for it. Every figure is
// Procurement's; the page writes only on an explicit command.
@Component({
  selector: 'nabs-order-purchasing',
  host: { '[hidden]': 'settled()' },
  imports: [
    RecordLink,
    DateField,
    ActionIcon,
    PriceBreakNote,
    PurchaseDue,
    HlmInputImports,
    HlmLabelImports,
    HlmButtonImports,
    Feedback,
    ReactiveFormsModule,
    RouterLink,
    ProcessStrip,
    StatusLabel,
    RecordCell,
    RecordMail,
    RecordList,
    UnresolvedParts,
  ],
  template: `
    <section
      class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground [overflow-wrap:anywhere]"
      aria-labelledby="order-purchasing"
    >
      <h2 class="mt-0 mb-3 text-base font-semibold" id="order-purchasing">
        {{ t()('orderPurchasing') }}
      </h2>
      <!-- Everything in stock: there is nothing to buy and no such flow. -->
      @if (missing().length || orders()?.length) {
        <nabs-process-strip
          [label]="t()('purchaseFlow')"
          [stages]="stages()"
          current="need"
          [sticky]="false"
        />
      }
      @if (availability(); as current) {
        @if (current.blocked) {
          <p class="notice" role="status">
            {{ t()('orderPurchasingBlocked') }}
          </p>
        }
        @if (current.orderState === 'cancelled') {
          <p>{{ t()('orderPurchasingCancelled') }}</p>
        }
        @if (current.parts.length) {
          <nabs-record-list
            [caption]="t()('orderPurchasing')"
            [hideCaption]="true"
            [columns]="partColumns()"
            [rows]="current.parts"
            [key]="partKey"
          >
            <ng-template [nabsCellOf]="current.parts" nabsCell="part" let-part>
              @let article = names()[part.sku];
              @if (article) {
                <a
                  class="block"
                  [routerLink]="['/products', article.id]"
                  [queryParams]="scopeQuery()"
                  >{{ article.name }}</a
                >
              }
              <span class="font-mono text-xs text-muted-foreground"
                ><nabs-record-link kind="article" [ref]="part.sku">{{
                  part.sku
                }}</nabs-record-link
                >{{ part.revision ? ' / ' + part.revision : '' }}</span
              >
            </ng-template>
            <ng-template
              [nabsCellOf]="current.parts"
              nabsCell="missing"
              let-part
            >
              <strong>{{ format().quantity(part.missing) }}</strong>
            </ng-template>
          </nabs-record-list>
        }
        @if (toAssemble().length) {
          <!-- Built, not bought: the assembly names the parts to buy. -->
          <nabs-unresolved-parts
            class="mt-3 block"
            [parts]="toAssemble()"
            [assemblable]="assemblable()"
            (assemble)="assemble.emit($event)"
          />
        }
        @if (!anyMissing()) {
          @if (!toAssemble().length && !cancelled()) {
            <p>{{ t()('orderPurchasingNothingMissing') }}</p>
          }
        } @else if (canDraft()) {
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <button
              hlmBtn
              variant="outline"
              type="button"
              [attr.aria-expanded]="proposalOpen()"
              aria-controls="order-purchasing-proposal"
              [disabled]="busy()"
              (click)="propose()"
            >
              <nabs-action-icon action="review" />
              {{ t()('orderPurchasingPropose') }}
            </button>
          </div>
        } @else {
          <p>{{ t()('orderPurchasingBuyerNeeded') }}</p>
        }
      }
      @if (readMessage(); as notice) {
        @if (notice === 'busy') {
          <nabs-record-list
            [caption]="t()('orderPurchasing')"
            [hideCaption]="true"
            [columns]="partColumns()"
            [rows]="null"
            [key]="partKey"
          />
        } @else if (notice === 'orderPurchasingMissingOrder') {
          <!-- Nothing planned yet is a plain empty state, not an error. -->
          <p class="text-muted-foreground">{{ t()(notice) }}</p>
        } @else {
          <nabs-feedback tone="error" [message]="t()(notice)" />
        }
      }
      @if (proposalOpen()) {
        <div id="order-purchasing-proposal" class="proposal">
          <h3>{{ t()('orderPurchasingProposal') }}</h3>
          <p id="order-purchasing-proposal-intro">
            {{ t()('orderPurchasingProposalIntro') }}
          </p>
          @if (proposal(); as current) {
            @for (order of current.purchaseOrders; track $index) {
              <article class="supplier" [attr.aria-label]="order.supplier.name">
                <h4>
                  <nabs-record-link kind="partner" [ref]="order.supplier.id">{{
                    order.supplier.name
                  }}</nabs-record-link>
                  ·
                  <span class="font-mono text-muted-foreground">{{
                    order.supplier.code
                  }}</span>
                </h4>
                <p>
                  {{ t()('orderPurchasingExpected') }}:
                  {{ format().date(order.expectedDate) }}
                  @if (order.total !== null) {
                    · {{ t()('orderPurchasingTotal') }}:
                    {{ format().money(order.total, order.currency) }}
                  }
                </p>
                <ul>
                  @for (line of order.lines; track $index) {
                    <li>
                      {{ format().ordered(line.quantity, line.packed) }} ×
                      <nabs-record-link kind="article" [ref]="line.sku">{{
                        line.sku
                      }}</nabs-record-link>{{
                        line.version ? ' · ' + line.version.label : ''
                      }}
                      ·
                      {{ line.name }}
                      @if (line.supplierArticleNumber; as number) {
                        ({{ t()('orderPurchasingSupplierNumber') }}
                        <bdi>{{ number }}</bdi>)
                      }
                      @if (line.unitPrice !== null && line.net !== null) {
                        ·
                        {{ t()('orderPurchasingUnitPrice') }}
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
                      · {{ t()('orderPurchasingLeadTime') }}
                      {{ line.leadTimeDays }} {{ t()('orderPurchasingDays') }}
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
            @if (unresolved().length) {
              <h4>{{ t()('orderPurchasingUnresolved') }}</h4>
              <nabs-unresolved-parts
                [parts]="unresolved()"
                [assemblable]="assemblable()"
                (assemble)="assemble.emit($event)"
              />
            }
            @if (!current.purchaseOrders.length) {
              <p>{{ t()('orderPurchasingNoProposal') }}</p>
            } @else if (canDraft()) {
              <div class="mt-3 flex flex-wrap items-center gap-2">
                <button
                  hlmBtn
                  type="button"
                  aria-describedby="order-purchasing-proposal-intro"
                  [disabled]="busy()"
                  (click)="create()"
                >
                  <nabs-action-icon action="create" />
                  {{ t()('orderPurchasingCreate') }}
                </button>
              </div>
            }
          }
        </div>
      }
      @if (writeMessage(); as notice) {
        <nabs-feedback
          [tone]="notice === 'orderPurchasingCreating' ? 'neutral' : 'error'"
          [message]="writeRefusal() ?? t()(notice)"
        />
      }
      <h3 id="order-purchasing-orders">{{ t()('orderPurchasingOrders') }}</h3>
      @if (orders(); as list) {
        @if (!list.length) {
          <p>{{ t()('orderPurchasingNoOrders') }}</p>
        }
        <ul class="orders" aria-labelledby="order-purchasing-orders">
          @for (order of list; track order.id) {
            <li>
              <strong
                ><nabs-record-link kind="purchase-order" [ref]="order.number">{{
                  order.number ?? t()('orderPurchasingDraft')
                }}</nabs-record-link></strong
              >
              ·
              <nabs-record-link kind="partner" [ref]="order.supplier.id">{{
                order.supplier.name
              }}</nabs-record-link>
              ·
              <nabs-status-label
                [tone]="purchaseStatus[order.state].tone"
                [icon]="purchaseStatus[order.state].icon"
                >{{ t()(purchaseStatus[order.state].label) }}</nabs-status-label
              >
              @if (order.state === 'issued' && by(order); as issuer) {
                {{ issuer }}
              }
              @if (order.overdue) {
                <nabs-status-label tone="error">{{
                  t()('orderPurchasingOverdue')
                }}</nabs-status-label>
              }
              · {{ t()('orderPurchasingExpected') }}
              <nabs-purchase-due [order]="order" />
              @if (order.total !== null) {
                · {{ format().money(order.total, order.currency) }}
              }
              @if (order.cancellation; as cancellation) {
                <br />{{ t()('orderPurchasingCancelReason') }}:
                {{ cancellation.reason }}
                @if (by(cancellation); as actor) {
                  · {{ actor }}
                }
              }
              @if (order.confirmation; as confirmation) {
                <br />{{ t()('orderPurchasingConfirmedDate') }}
                {{ format().date(confirmation.deliveryDate) }}
                @if (confirmation.supplierReference; as reference) {
                  · {{ t()('orderPurchasingSupplierReference') }}:
                  <bdi>{{ reference }}</bdi>
                }
                @if (by(confirmation); as actor) {
                  · {{ actor }}
                }
              }
              @if (order.state !== 'draft' && order.state !== 'cancelled') {
                <ul class="received">
                  @for (line of order.lines; track $index) {
                    @if (line.received !== null && line.sku) {
                      <li>
                        <nabs-record-link kind="article" [ref]="line.sku">{{
                          line.sku
                        }}</nabs-record-link>{{
                          line.version ? ' · ' + line.version.label : ''
                        }}:
                        {{
                          t()('orderPurchasingReceivedOf')
                            .replace('{received}', line.received)
                            .replace('{ordered}', line.quantity)
                        }}
                        @if (line.supplierArticleNumber; as number) {
                          · {{ t()('orderPurchasingSupplierNumber') }}
                          <bdi>{{ number }}</bdi>
                        }
                      </li>
                    }
                  }
                </ul>
                @if (canReadReceipts()) {
                  <a
                    [routerLink]="[goodsReceiptRoute, order.number ?? order.id]"
                    [queryParams]="scopeQuery()"
                    >{{ t()('goodsReceiptOpenFromOrder') }}</a
                  >
                }
              }
              @if (order.number && order.state !== 'draft') {
                <nabs-record-mail
                  [record]="{ kind: 'order-purchase-order', id: order.id }"
                  [number]="order.number"
                  [partnerId]="order.supplier.id"
                  [pdfPath]="order.total === null ? null : pdfPath(order)"
                  [sendable]="
                    order.state !== 'cancelled' && order.total !== null
                  "
                  [articleVersions]="orderedVersions(order.lines)"
                  audience="supplier"
                />
              }
              @if (open(order) && (canConfirm() || canReceive())) {
                <span class="row-actions">
                  @if (canConfirm()) {
                    <button
                      hlmBtn
                      variant="outline"
                      type="button"
                      [disabled]="busy()"
                      (click)="toggle(order, 'confirm')"
                    >
                      <nabs-action-icon action="confirm" />
                      {{ t()('orderPurchasingConfirm') }}
                    </button>
                  }
                  @if (canReceive()) {
                    <button
                      hlmBtn
                      variant="outline"
                      type="button"
                      [disabled]="busy()"
                      (click)="toggle(order, 'receive')"
                    >
                      <nabs-action-icon action="receive" />
                      {{ t()('orderPurchasingReceive') }}
                    </button>
                  }
                </span>
              }
              @if (
                canIssue() &&
                order.state !== 'cancelled' &&
                order.state !== 'received'
              ) {
                <span class="row-actions">
                  @if (order.state === 'draft') {
                    <button
                      hlmBtn
                      variant="outline"
                      type="button"
                      [disabled]="busy()"
                      (click)="toggle(order, 'issue')"
                    >
                      <nabs-action-icon action="publish" />
                      {{ t()('orderPurchasingIssue') }}
                    </button>
                  }
                  <button
                    hlmBtn
                    variant="outline"
                    type="button"
                    [disabled]="busy()"
                    (click)="toggle(order, 'cancel')"
                  >
                    <nabs-action-icon action="stop" />
                    {{ t()('orderPurchasingCancel') }}
                  </button>
                </span>
              }
              @if (pending()?.order === order) {
                @if (pending()?.mode === 'confirm') {
                  <div class="confirm">
                    <p id="order-purchasing-confirm-help">
                      {{ t()('orderPurchasingConfirmHelp') }}
                    </p>
                    <label hlmLabel class="block">
                      {{ t()('orderPurchasingConfirmedDate') }}
                      <nabs-date-field
                        class="mt-1"
                        [formControl]="deliveryDate"
                      />
                    </label>
                    <label hlmLabel class="block">
                      {{ t()('orderPurchasingSupplierReference') }}
                      <input
                        class="mt-1"
                        hlmInput
                        [formControl]="supplierReference"
                        maxlength="64"
                      />
                    </label>
                    <button
                      hlmBtn
                      type="button"
                      aria-describedby="order-purchasing-confirm-help"
                      [disabled]="busy()"
                      (click)="confirm(order)"
                    >
                      <nabs-action-icon action="save" />
                      {{ t()('orderPurchasingConfirmSave') }}
                    </button>
                  </div>
                } @else if (pending()?.mode === 'receive') {
                  <div class="confirm">
                    <p id="order-purchasing-receive-help">
                      {{ t()('orderPurchasingReceiveHelp') }}
                    </p>
                    @if (receiptLines(); as lines) {
                      @for (line of lines; track line.lineId) {
                        <label hlmLabel>
                          {{ line.sku
                          }}{{ line.version ? ' · ' + line.version.label : '' }}
                          @if (line.revision) {
                            / {{ line.revision }}
                          }
                          ·
                          {{
                            t()('orderPurchasingOpenOf')
                              .replace('{open}', line.open)
                              .replace('{ordered}', line.ordered)
                          }}
                          <input
                            hlmInput
                            inputmode="numeric"
                            [formControl]="line.control"
                            (input)="writeMessage.set(null)"
                            [aria-describedby]="'order-purchasing-receive-help'"
                          />
                        </label>
                      }
                      @if (lines.length) {
                        <button
                          hlmBtn
                          type="button"
                          aria-describedby="order-purchasing-receive-help"
                          [disabled]="busy()"
                          (click)="receive(order)"
                        >
                          <nabs-action-icon action="save" />
                          {{ t()('orderPurchasingReceiveSave') }}
                        </button>
                      } @else {
                        <p>{{ t()('orderPurchasingNothingOpen') }}</p>
                      }
                    }
                  </div>
                } @else if (pending()?.mode === 'issue') {
                  <div class="confirm">
                    <p id="order-purchasing-issue-help">
                      {{ t()('orderPurchasingIssueHelp') }}
                    </p>
                    <button
                      hlmBtn
                      type="button"
                      aria-describedby="order-purchasing-issue-help"
                      [disabled]="busy()"
                      (click)="issue(order)"
                    >
                      <nabs-action-icon action="confirm" />
                      {{ t()('orderPurchasingIssueConfirm') }}
                    </button>
                  </div>
                } @else {
                  <div class="confirm">
                    <p id="order-purchasing-cancel-help">
                      {{ t()('orderPurchasingCancelHelp') }}
                    </p>
                    <label hlmLabel class="block">
                      {{ t()('orderPurchasingCancelReason') }}
                      <input
                        class="mt-1"
                        hlmInput
                        [formControl]="reason"
                        maxlength="500"
                      />
                    </label>
                    <button
                      hlmBtn
                      variant="destructive"
                      type="button"
                      aria-describedby="order-purchasing-cancel-help"
                      [disabled]="busy()"
                      (click)="cancel(order)"
                    >
                      <nabs-action-icon action="stop" />
                      {{ t()('orderPurchasingCancelConfirm') }}
                    </button>
                  </div>
                }
              }
            </li>
          }
        </ul>
        @if (receipt(); as booked) {
          <section
            class="receipt"
            aria-labelledby="order-purchasing-receipt"
            aria-live="polite"
          >
            <h4 id="order-purchasing-receipt">
              {{ t()('orderPurchasingReceiptBooked') }}
            </h4>
            <ul>
              @for (line of booked.lines; track line.lineId) {
                <li>
                  <nabs-record-link kind="article" [ref]="line.sku">{{
                    line.sku
                  }}</nabs-record-link>{{
                    line.version ? ' · ' + line.version.label : ''
                  }}: {{ format().quantity(line.quantity, 'EA') }} ·
                  {{
                    t()('orderPurchasingReceivedOf')
                      .replace('{received}', line.receivedTotal)
                      .replace('{ordered}', line.ordered)
                  }}
                </li>
              }
            </ul>
            @if (booked.allocations.length) {
              <p>{{ t()('orderPurchasingServed') }}</p>
              <ul>
                @for (served of booked.allocations; track $index) {
                  <li>
                    <a
                      [routerLink]="[salesOrdersRoute, served.salesOrderId]"
                      [queryParams]="scopeQuery()"
                      >{{ t()('orderPurchasingServedOrder') }}</a
                    >
                    ·
                    <nabs-record-link kind="article" [ref]="served.sku">{{
                      served.sku
                    }}</nabs-record-link>:
                    {{ format().quantity(served.quantity, 'EA') }}
                    @if (served.deliveryDate) {
                      · {{ t()('orderPurchasingDeliveryDate') }}
                      {{ format().date(served.deliveryDate) }}
                    }
                  </li>
                }
              </ul>
            } @else {
              <p>{{ t()('orderPurchasingServedNone') }}</p>
            }
          </section>
        }
      } @else if (ordersMessage(); as notice) {
        @if (notice === 'busy') {
          <p class="sr-only" role="status">{{ t()('busy') }}</p>
        } @else if (notice === 'orderPurchasingMissingOrder') {
          <p class="text-muted-foreground">{{ t()(notice) }}</p>
        } @else {
          <nabs-feedback tone="error" [message]="t()(notice)" />
        }
      }
    </section>
  `,
  styles: `
    .card {
      overflow-wrap: anywhere;
    }
    nabs-record-list {
      margin-block-end: var(--space-3);
    }
    nabs-status-label + nabs-status-label {
      margin-inline-start: var(--space-1);
    }
    .notice {
      border-inline-start: 3px solid var(--warning, var(--accent));
      padding-inline-start: var(--space-2);
    }
    .code {
      color: var(--muted);
    }
    .proposal,
    .supplier {
      display: grid;
      gap: var(--space-2);
      margin-block: var(--space-3);
    }
    .supplier {
      border: 1px solid var(--edge);
      border-radius: var(--radius-sm);
      padding: var(--space-2) var(--space-3);
    }
    .supplier h4,
    .supplier p {
      margin: 0;
    }
    .orders {
      display: grid;
      gap: var(--space-2);
      padding-inline-start: var(--space-4);
    }
    .row-actions {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-inline-start: var(--space-2);
    }
    .confirm {
      display: grid;
      gap: var(--space-2);
      justify-items: start;
      margin-block: var(--space-2);
    }
    .confirm label {
      display: grid;
      gap: var(--space-1);
    }
    .received {
      margin: 0;
      padding-inline-start: var(--space-4);
    }
    .receipt {
      border: 1px solid var(--edge);
      border-radius: var(--radius-sm);
      padding: var(--space-2) var(--space-3);
    }
  `,
})
export class OrderPurchasing {
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  readonly orderId = input.required<string>();
  /** A cancelled order shows here only purchase orders somebody has to stop. */
  readonly cancelled = input(false);
  protected readonly settled = computed(
    () =>
      this.cancelled() &&
      (this.orders()?.every((order) => order.state === 'cancelled') ??
        this.ordersMessage() === 'busy'),
  );
  /** SKUs of order lines the person can create an assembly order for. */
  readonly assemblable = input<readonly string[]>([]);
  /** SKUs of order lines the company builds itself. */
  readonly assembled = input<readonly string[]>([]);
  /** "Create assembly" for the order line of this SKU. */
  readonly assemble = output<string>();
  /** A purchase order was drafted, issued, confirmed, cancelled or received. */
  readonly changed = output<void>();
  protected readonly format = inject(Values).format;
  protected readonly orderedVersions = orderedVersions;
  protected readonly partKey = (part: AvailabilityPart) =>
    `${part.sku}/${part.revision ?? ''}`;
  protected readonly partColumns = computed(
    (): RecordColumn<AvailabilityPart>[] => {
      const t = this.t();
      const { quantity } = this.format();
      const figure = (
        key: keyof AvailabilityPart & string,
        label: Message,
        value: (part: AvailabilityPart) => string,
      ) => ({
        key,
        label: t(label),
        numeric: true,
        value,
        sort: (part: AvailabilityPart) =>
          part[key] == null ? null : Number(part[key]),
      });
      return [
        {
          key: 'part',
          label: t('orderPurchasingPart'),
          header: true,
          wrap: true,
          value: (part) =>
            part.revision ? `${part.sku} / ${part.revision}` : part.sku,
        },
        figure('needed', 'orderPurchasingNeeded', (p) => quantity(p.needed)),
        figure('missing', 'orderPurchasingMissing', (p) => quantity(p.missing)),
        figure('inStock', 'orderPurchasingInStock', (p) =>
          p.inStock === null
            ? t('orderPurchasingNotTracked')
            : quantity(p.inStock),
        ),
        figure('available', 'orderPurchasingAvailable', (p) =>
          quantity(p.available),
        ),
        figure('reserved', 'orderPurchasingReserved', (p) =>
          quantity(p.reserved),
        ),
        // Shown only where the order has open assembly orders (core#854).
        ...(this.availability()?.parts.some((p) => p.inAssembly !== '0')
          ? [
              figure('inAssembly', 'assemblyStateOpen', (p) =>
                quantity(p.inAssembly),
              ),
            ]
          : []),
        // Likewise only while a draft waits to be issued.
        ...(this.availability()?.parts.some((p) => p.drafted !== '0')
          ? [
              figure('drafted', 'orderPurchasingDrafted', (p) =>
                quantity(p.drafted),
              ),
            ]
          : []),
        figure('ordered', 'orderPurchasingOrdered', (p) => quantity(p.ordered)),
      ];
    },
  );
  private readonly permissions = computed(
    () => this.api.grant()?.permissions ?? [],
  );
  // Who issued, confirmed or cancelled (core#699).
  protected by(step: { by: string | null; byName: string | null }) {
    return stepBy(this.t(), this.api.actorId(), step.by, step.byName);
  }
  private has(...names: string[]) {
    const held = this.permissions();
    return names.every((name) => held.includes(name));
  }
  protected readonly canPropose = computed(() =>
    this.has(grants.read, grants.reservation, grants.article, grants.partner),
  );
  protected readonly canDraft = computed(
    () => this.canPropose() && this.has(grants.draft),
  );
  protected readonly canIssue = computed(() =>
    this.has(grants.read, grants.issue),
  );
  protected readonly canConfirm = computed(() =>
    this.has(grants.read, grants.confirm),
  );
  protected readonly canReadReceipts = computed(() =>
    this.has(...goodsReceiptGrants),
  );
  protected readonly goodsReceiptRoute = goodsReceiptRoute;
  protected readonly canReceive = computed(() =>
    this.has(grants.reservation, grants.receive),
  );
  protected readonly salesOrdersRoute = salesOrdersRoute;
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  protected readonly deliveryDate = new FormControl('', { nonNullable: true });
  protected readonly supplierReference = new FormControl('', {
    nonNullable: true,
  });
  protected readonly receiptLines = signal<
    (ReceiptLine & { control: FormControl<string> })[] | null
  >(null);
  protected readonly receipt = signal<PurchaseReceipt | null>(null);
  protected readonly availability = signal<Availability | null>(null);
  protected readonly readMessage = signal<Message | null>(null);
  readonly proposalOpen = signal(false);
  protected readonly proposal = signal<Proposal | null>(null);
  protected readonly orders = signal<OrderPurchaseOrder[] | null>(null);
  // The purchase this order needs, as Procurement reports its orders.
  protected readonly stages = computed(() => {
    const live = (this.orders() ?? []).filter(
      (order) => order.state !== 'cancelled' && order.state !== 'draft',
    );
    const drafts = this.orders()?.some((order) => order.state === 'draft');
    const scope = this.scopeQuery();
    const first = live[0];
    return purchaseProcess(this.t(), {
      need: { state: this.missing().length ? 'current' : 'done' },
      'purchase-order': {
        link:
          first && scope && this.api.canReadPurchaseOrders()
            ? {
                route: [purchaseDirectoryRoute, first.number ?? first.id],
                queryParams: scope,
              }
            : null,
        state: drafts ? 'current' : live.length ? 'done' : undefined,
      },
      confirmation: {
        state: !live.length
          ? undefined
          : live.every((order) => order.confirmation)
            ? 'done'
            : live.every(
                  (order) => order.confirmation || order.state === 'received',
                )
              ? undefined
              : 'current',
      },
      receipt: {
        state: !live.length
          ? undefined
          : live.every((order) => order.state === 'received')
            ? 'done'
            : live.some((order) => order.state === 'partly_received')
              ? 'current'
              : undefined,
      },
    });
  });
  protected readonly ordersMessage = signal<Message | null>(null);
  protected readonly writeMessage = signal<Message | null>(null);
  // Why the owner refused the last command; a new message clears it.
  private readonly refusal = linkedSignal<Message | null, Refusal | null>({
    source: this.writeMessage,
    computation: () => null,
  });
  protected readonly writeRefusal = computed(() =>
    refusalText(this.t(), this.refusal()),
  );
  protected readonly busy = signal(false);
  protected readonly pending = signal<{
    order: OrderPurchaseOrder;
    mode: 'issue' | 'cancel' | 'confirm' | 'receive';
  } | null>(null);
  protected readonly reason = new FormControl('', { nonNullable: true });
  protected readonly missing = computed(
    () =>
      this.availability()?.parts.filter((part) => part.missing !== '0') ?? [],
  );
  /** Missing parts that the company builds itself, with the released
   * revisions, newest first. */
  private readonly built = signal<ReadonlyMap<string, readonly string[]>>(
    new Map(),
  );
  protected readonly toAssemble = computed(() =>
    this.missing()
      .filter(
        ({ sku }) => this.assembled().includes(sku) || this.built().has(sku),
      )
      .map((part): UnresolvedPart => ({
        ...part,
        revision: part.revision ?? this.built().get(part.sku)?.[0] ?? null,
        name: this.names()[part.sku]?.name ?? null,
        reason: 'assembled',
      })),
  );
  /** Something a supplier can deliver is missing. */
  protected readonly anyMissing = computed(
    () => this.missing().length > this.toAssemble().length,
  );
  readonly canOrderParts = computed(() => this.anyMissing() && this.canDraft());
  /** Nothing is to buy, only own assemblies are missing. */
  readonly onlyAssemblies = computed(
    () => this.toAssemble().length > 0 && !this.anyMissing(),
  );
  /** What cannot be proposed, without what is to be assembled: that has its
   * own line above. */
  protected readonly unresolved = computed(() => {
    const built = this.toAssemble().map((part) => part.sku);
    return (this.proposal()?.unresolved ?? []).filter(
      (part) => !built.includes(part.sku),
    );
  });
  /** The parts by article number: Inventory and Procurement count by it. */
  protected readonly names = signal<
    Readonly<Record<string, { id: string; name: string }>>
  >({});
  private lifetime = new AbortController();
  // Reused only to repeat the same command after an unconfirmed answer.
  private retry: { key: string; id: string } | null = null;

  constructor() {
    effect(() => {
      const id = this.orderId();
      this.api.scopedContext();
      untracked(() => {
        this.lifetime.abort();
        this.lifetime = new AbortController();
        this.busy.set(false);
        this.retry = null;
        this.proposalOpen.set(false);
        this.proposal.set(null);
        this.pending.set(null);
        this.receipt.set(null);
        this.writeMessage.set(null);
        void this.refresh(id);
      });
    });
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  private async refresh(id: string) {
    const signal = this.lifetime.signal;
    const headers = this.api.requestHeaders();
    this.availability.set(null);
    this.orders.set(null);
    this.readMessage.set('busy');
    this.ordersMessage.set('busy');
    const [availability, orders] = await Promise.all([
      readAvailability(id, headers, signal),
      listOrderPurchaseOrders({ salesOrderId: id }, headers, signal),
    ]);
    const missing =
      availability.kind === 'ok' && this.has(assemblyGrants.read)
        ? availability.value.parts.filter((part) => part.missing !== '0')
        : [];
    const built = missing.length
      ? await assemblableArticles(
          missing.map((part) => part.sku),
          headers,
          signal,
        )
      : null;
    if (signal.aborted) return;
    this.built.set(built?.kind === 'ok' ? built.value : new Map());
    if (availability.kind === 'ok') {
      this.availability.set(availability.value);
      void this.loadNames(availability.value, signal);
      this.readMessage.set(null);
    } else this.readMessage.set(readFailures[availability.kind]);
    if (orders.kind === 'ok') {
      this.orders.set(orders.value.items);
      this.ordersMessage.set(null);
    } else this.ordersMessage.set(readFailures[orders.kind]);
  }

  private async loadNames(value: Availability, signal: AbortSignal) {
    if (!this.has(grants.article)) return;
    const wanted = new Set(value.parts.map((part) => part.sku));
    const headers = this.api.requestHeaders();
    await pooled(
      [...wanted].filter((sku) => !this.names()[sku]),
      4,
      (sku) => findArticleBySku(sku, headers, signal),
      (sku, found) => {
        if (signal.aborted || found.kind !== 'found') return;
        const { id, name } = found.article;
        this.names.update((names) => ({ ...names, [sku]: { id, name } }));
      },
    );
  }

  private commandId(key: string) {
    if (this.retry?.key !== key) this.retry = { key, id: crypto.randomUUID() };
    return this.retry.id;
  }

  /** Opens the purchase proposal from elsewhere on the order's page. */
  openProposal() {
    if (!this.proposalOpen()) void this.propose();
    this.show();
  }

  show() {
    setTimeout(() =>
      document
        .getElementById('order-purchasing')
        ?.scrollIntoView({ block: 'start' }),
    );
  }

  protected async propose() {
    if (this.proposalOpen()) {
      this.proposalOpen.set(false);
      return;
    }
    this.proposalOpen.set(true);
    await this.loadProposal();
  }

  private async loadProposal() {
    const signal = this.lifetime.signal;
    this.proposal.set(null);
    this.writeMessage.set(null);
    const result = await readProposal(
      this.orderId(),
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    if (result.kind === 'ok') this.proposal.set(result.value);
    else this.writeMessage.set(readFailures[result.kind]);
  }

  protected async create() {
    if (this.busy()) return;
    const id = this.orderId();
    const signal = this.lifetime.signal;
    const commandId = this.commandId(`drafts:${id}`);
    this.busy.set(true);
    this.writeMessage.set('orderPurchasingCreating');
    const result = await createDrafts(
      id,
      commandId,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'ok') {
      this.retry = null;
      this.writeMessage.set(null);
      this.proposalOpen.set(false);
      this.proposal.set(null);
      this.changed.emit();
      await this.refresh(id);
      return;
    }
    if (result.kind !== 'unknown') this.retry = null;
    if (result.kind === 'conflict') await this.loadProposal();
    this.writeMessage.set(writeFailures[result.kind]);
    this.refusal.set(result.refusal ?? null);
  }

  /** Issued or partly received: the supplier can confirm and goods arrive. */
  protected open(order: OrderPurchaseOrder) {
    return order.state === 'issued' || order.state === 'partly_received';
  }

  protected toggle(
    order: OrderPurchaseOrder,
    mode: 'issue' | 'cancel' | 'confirm' | 'receive',
  ) {
    const current = this.pending();
    const closing = current?.order === order && current.mode === mode;
    this.writeMessage.set(null);
    this.receipt.set(null);
    this.reason.setValue('');
    this.deliveryDate.setValue(
      order.confirmation?.deliveryDate ?? order.expectedDate,
    );
    this.supplierReference.setValue(
      order.confirmation?.supplierReference ?? '',
    );
    this.receiptLines.set(null);
    this.pending.set(closing ? null : { order, mode });
    if (!closing && mode === 'receive') void this.loadReceipts(order);
  }

  // Inventory's open quantity per line prefills what arrived.
  private async loadReceipts(order: OrderPurchaseOrder) {
    const signal = this.lifetime.signal;
    const result = await readReceipts(
      order.id,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted || this.pending()?.order !== order) return;
    if (result.kind !== 'ok') {
      this.writeMessage.set(
        result.kind === 'missing'
          ? 'orderPurchasingNotInInventory'
          : readFailures[result.kind],
      );
      return;
    }
    this.receiptLines.set(
      result.value.lines
        .filter((line) => line.open !== '0')
        .map((line) => ({
          ...line,
          control: new FormControl(line.open, { nonNullable: true }),
        })),
    );
  }

  protected confirm(order: OrderPurchaseOrder) {
    if (this.deliveryDate.invalid) return;
    const deliveryDate = this.deliveryDate.value;
    const supplierReference = this.supplierReference.value.trim() || null;
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) ||
      (supplierReference !== null &&
        (!reasonPattern.test(supplierReference) ||
          supplierReference.length > 64))
    ) {
      this.writeMessage.set('orderPurchasingConfirmInvalid');
      return;
    }
    return this.command(
      `confirm:${order.id}:${order.revision}:${deliveryDate}:${supplierReference}`,
      (commandId, headers, signal) =>
        confirmOrderPurchaseOrder(
          order,
          commandId,
          { deliveryDate, supplierReference },
          headers,
          signal,
        ),
    );
  }

  protected async receive(order: OrderPurchaseOrder) {
    const lines = this.receiptLines() ?? [];
    const chosen = lines
      .map((line) => ({ line, pieces: line.control.value.trim() }))
      .filter(({ pieces }) => pieces !== '0' && pieces !== '');
    if (
      !chosen.length ||
      chosen.some(
        ({ line, pieces }) =>
          !/^[1-9]\d{0,6}$/.test(pieces) || +pieces > +line.open,
      )
    ) {
      this.writeMessage.set('orderPurchasingReceiveInvalid');
      return;
    }
    if (this.busy()) return;
    const signal = this.lifetime.signal;
    const key = `receive:${order.id}:${chosen
      .map(({ line, pieces }) => `${line.lineId}=${pieces}`)
      .join(',')}`;
    this.busy.set(true);
    this.writeMessage.set(null);
    const result = await receiveGoods(
      order.id,
      this.commandId(key),
      chosen.map(({ line, pieces }) => ({ lineId: line.lineId, pieces })),
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'unknown') {
      this.writeMessage.set('orderPurchasingReceiveUnknown');
      return;
    }
    this.retry = null;
    this.pending.set(null);
    await this.refresh(this.orderId());
    if (result.kind === 'ok') {
      this.receipt.set(result.value);
      this.rereadOrders(signal);
    } else {
      this.writeMessage.set(
        result.kind === 'conflict'
          ? 'orderPurchasingStale'
          : result.kind === 'missing'
            ? 'orderPurchasingNotInInventory'
            : result.kind === 'invalid'
              ? 'orderPurchasingReceiveTooMuch'
              : writeFailures[result.kind],
      );
      this.refusal.set(result.refusal ?? null);
    }
  }

  /** Purchasing learns a receipt from Inventory's event a moment later. */
  private rereadOrders(signal: AbortSignal) {
    setTimeout(() => {
      if (signal.aborted) return;
      void listOrderPurchaseOrders(
        { salesOrderId: this.orderId() },
        this.api.requestHeaders(),
        signal,
      ).then((orders) => {
        if (signal.aborted) return;
        this.changed.emit();
        if (orders.kind === 'ok' && !this.pending())
          this.orders.set(orders.value.items);
      });
    }, 2500);
  }

  protected issue(order: OrderPurchaseOrder) {
    return this.command(
      `issue:${order.id}:${order.revision}`,
      (commandId, headers, signal) =>
        issueOrderPurchaseOrder(order, commandId, headers, signal),
    );
  }

  protected cancel(order: OrderPurchaseOrder) {
    const reason = this.reason.value.trim();
    if (!reasonPattern.test(reason) || reason.length > 500) {
      this.writeMessage.set('orderPurchasingReasonRequired');
      return;
    }
    return this.command(
      `cancel:${order.id}:${order.revision}:${reason}`,
      (commandId, headers, signal) =>
        cancelOrderPurchaseOrder(order, commandId, reason, headers, signal),
    );
  }

  private async command(
    key: string,
    send: (
      commandId: string,
      headers: Record<string, string>,
      signal: AbortSignal,
    ) => Promise<PurchasingWrite<OrderPurchaseOrder>>,
  ) {
    if (this.busy()) return;
    const signal = this.lifetime.signal;
    this.busy.set(true);
    this.writeMessage.set(null);
    const result = await send(
      this.commandId(key),
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'unknown') {
      this.writeMessage.set('orderPurchasingUnknown');
      return;
    }
    this.retry = null;
    this.pending.set(null);
    // Saved, stale or refused: read the owner's figures again.
    this.changed.emit();
    await this.refresh(this.orderId());
    if (result.kind !== 'ok') {
      this.writeMessage.set(
        result.kind === 'conflict'
          ? 'orderPurchasingStale'
          : writeFailures[result.kind],
      );
      this.refusal.set(result.refusal ?? null);
    }
  }

  protected readonly purchaseStatus = statuses.purchaseOrder;
  protected readonly pdfPath = orderPurchasePdfPath;
}
