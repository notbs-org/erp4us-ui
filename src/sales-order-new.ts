import {
  Component,
  computed,
  effect,
  type ElementRef,
  HostListener,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import {
  confirmPartialOrder,
  createPartialOrder,
  partialOrderLimits,
  partialPieces,
  type PartialOrder,
} from './partial-order-api';
import type { PartnerReference } from './partner-api';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';
import { NewRecordActions } from './record-new-actions';
import { blank, RequiredFields } from './required-fields';
import {
  confirmSalesOrder,
  readPlanningProducts,
  SalesHttpError,
  salesOrdersRoute,
  saveSalesDraft,
  type SalesOrder,
} from './sales-api';
import { SalesCustomerSearch } from './sales-customer-search';
import { quotationGrants, salesQuotationsRoute } from './sales-quotation-api';
import { Feedback, PageHeading, type Crumb } from './ui';
import { Values } from './values';
import type { WarehouseResult } from './warehouse-api';

interface Product {
  sku: string;
  revision: string;
  name: string;
  price_eur?: string;
}
type OrderLine = { sku: string; product_revision: string; pieces: string };
/** Sales keeps an order with several lines as a partial-delivery order. */
type Saved =
  | { kind: 'legacy'; order: SalesOrder }
  | { kind: 'partial-delivery'; order: PartialOrder };

const crumbs = [
  { label: 'salesOrderList', route: salesOrdersRoute },
] as const satisfies readonly Crumb[];

const partialFailures = {
  denied: 'partialOrderDenied',
  missing: 'partialOrderDisabled',
  conflict: 'partialOrderConflict',
  invalid: 'partialOrderRejected',
  unavailable: 'partialOrderUnavailable',
  failed: 'partialOrderUnverified',
  stale: 'partialOrderUnavailable',
} as const satisfies Record<
  Exclude<WarehouseResult<unknown>['kind'], 'ok'>,
  Message
>;

const newLine = () =>
  new FormGroup({
    product: new FormControl('', {
      nonNullable: true,
      validators: Validators.required,
    }),
    pieces: new FormControl('1', {
      nonNullable: true,
      validators: Validators.required,
    }),
  });

/** A new sales order on its own page: a customer and one to eight lines.
 * Sales reads prices and terms itself; the person confirms the saved draft
 * right here or later. */
@Component({
  imports: [
    ActionIcon,
    Feedback,
    HlmButton,
    HlmCardImports,
    HlmComboboxImports,
    HlmInput,
    HlmLabel,
    NewRecordActions,
    PageHeading,
    ReactiveFormsModule,
    RequiredFields,
    RouterLink,
    SalesCustomerSearch,
  ],
  template: `
    <nabs-page-heading
      [title]="t()('orderNew')"
      [description]="t()('orderNewIntro')"
      [crumbs]="crumbs"
    />
    @if (!api.canCreateSalesDraft()) {
      <nabs-feedback
        [message]="
          t()(api.freshCredential() ? 'salesWriteDenied' : 'salesListSignIn')
        "
      />
      <a routerLink="/local-access">{{ t()('access') }}</a>
    } @else if (saved(); as result) {
      @let order = result.order;
      <section hlmCard aria-labelledby="order-new-saved">
        <div hlmCardHeader>
          <h2 #savedHeading hlmCardTitle id="order-new-saved" tabindex="-1">
            @if (order.status === 'confirmed') {
              {{ t()('orderNewDone') }} {{ order.orderNumber }}
            } @else {
              {{ t()('orderNewSaved') }}
            }
          </h2>
        </div>
        <div hlmCardContent class="stack">
          <p class="m-0">
            <bdi>{{ order.customer.code }}</bdi> ·
            <bdi>{{ order.customer.name }}</bdi>
          </p>
          <ul class="m-0 ps-4">
            @for (line of order.lines; track line.id) {
              <li>
                {{ format().quantity(line.pieces, line.unit) }} ×
                <span class="font-mono">{{ line.sku }}</span>
                @if (line.name) {
                  · {{ line.name }}
                }
              </li>
            }
          </ul>
          @if (result.kind === 'legacy') {
            <p class="m-0 font-semibold">
              {{ t()('salesOrderTotal') }}:
              {{ format().money(result.order.total, result.order.currency) }}
            </p>
          }
          @if (order.status !== 'confirmed') {
            <p class="m-0 text-sm text-muted-foreground">
              {{
                t()(
                  api.canConfirmSales()
                    ? 'partialOrderConfirmHint'
                    : 'partialOrderNoConfirmGrant'
                )
              }}
            </p>
          }
          <div class="flex flex-wrap items-center gap-2">
            @if (order.status !== 'confirmed' && api.canConfirmSales()) {
              <button
                hlmBtn
                type="button"
                [disabled]="busy()"
                (click)="confirm()"
              >
                <nabs-action-icon action="confirm" />
                {{ t()('salesConfirm') }}
              </button>
            }
            @if (scopeQuery(); as scope) {
              <a
                hlmBtn
                variant="outline"
                [replaceUrl]="true"
                [routerLink]="[salesOrdersRoute, order.id]"
                [queryParams]="
                  result.kind === 'legacy'
                    ? scope
                    : {
                        tenant: scope.tenant,
                        organization: scope.organization,
                        kind: result.kind,
                      }
                "
              >
                <nabs-action-icon action="open" />
                {{ t()('salesOpenOrder') }}
              </a>
            }
            <button
              hlmBtn
              variant="outline"
              type="button"
              [disabled]="busy()"
              (click)="restart()"
            >
              <nabs-action-icon action="create" />
              {{ t()('orderNewAnother') }}
            </button>
          </div>
          <nabs-feedback
            [tone]="busy() ? 'neutral' : 'error'"
            [message]="message() ? t()(message()!) : ''"
          />
        </div>
      </section>
    } @else {
      @for (round of [round()]; track round) {
        <form
          class="new-record"
          [formGroup]="form"
          novalidate
          [attr.aria-busy]="busy()"
          (ngSubmit)="save()"
        >
          <div class="main-column">
            <section hlmCard aria-labelledby="order-new-customer-title">
              <div hlmCardHeader>
                <h2 hlmCardTitle id="order-new-customer-title">
                  {{ t()('customer') }}
                </h2>
              </div>
              <div hlmCardContent>
                <nabs-sales-customer-search
                  fieldId="order-new-customer"
                  [label]="t()('salesCustomerDiscovery')"
                  [disabled]="busy()"
                  (selected)="customer.set($event)"
                />
              </div>
            </section>
            <section hlmCard aria-labelledby="order-new-lines-title">
              <div hlmCardHeader>
                <h2 hlmCardTitle id="order-new-lines-title">
                  {{ t()('orderNewLines') }}
                </h2>
              </div>
              <div hlmCardContent class="stack">
                <div class="lines" formArrayName="lines">
                  <div class="line-head" aria-hidden="true">
                    <span>{{ t()('planningProduct') }}</span>
                    <span>{{ t()('orderNewQuantity') }}</span>
                  </div>
                  @for (line of lines.controls; track line; let i = $index) {
                    @let id = 'order-new-line-' + i;
                    <fieldset class="line" [formGroupName]="i">
                      <legend class="sr-only">
                        {{ t()('partialOrderLine') }} {{ i + 1 }}
                      </legend>
                      <div class="field">
                        <label hlmLabel [for]="id + '-product'">{{
                          t()('planningProduct')
                        }}</label>
                        <hlm-combobox
                          formControlName="product"
                          [itemToString]="productLabel"
                        >
                          <hlm-combobox-input
                            class="min-h-(--control) max-[761px]:min-h-[44px]"
                            [inputId]="id + '-product'"
                            [placeholder]="t()('quotationChooseProduct')"
                            [triggerAriaLabel]="t()('quotationChooseProduct')"
                          />
                          <hlm-combobox-content *hlmComboboxPortal>
                            <hlm-combobox-empty>{{
                              t()('quotationNoProductMatch')
                            }}</hlm-combobox-empty>
                            <div hlmComboboxList>
                              @for (item of options(); track item.key) {
                                <hlm-combobox-item [value]="item.key">{{
                                  item.label
                                }}</hlm-combobox-item>
                              }
                            </div>
                          </hlm-combobox-content>
                        </hlm-combobox>
                      </div>
                      <div class="field">
                        <label hlmLabel [for]="id + '-pieces'">{{
                          t()('orderNewQuantity')
                        }}</label>
                        <input
                          hlmInput
                          [id]="id + '-pieces'"
                          formControlName="pieces"
                          required
                          inputmode="numeric"
                          autocomplete="off"
                          maxlength="4"
                          aria-describedby="order-new-quantity-help"
                        />
                      </div>
                      @if (lines.length > 1) {
                        @let remove =
                          t()('partialOrderRemoveLine') + ' ' + (i + 1);
                        <button
                          hlmBtn
                          variant="ghost"
                          class="remove"
                          type="button"
                          [disabled]="busy()"
                          [attr.aria-label]="remove"
                          [title]="remove"
                          (click)="lines.removeAt(i)"
                        >
                          <nabs-action-icon action="remove" />
                          <span>{{ t()('partialOrderRemoveLine') }}</span>
                        </button>
                      }
                    </fieldset>
                  }
                </div>
                <small id="order-new-quantity-help">{{
                  t()('orderNewQuantityHelp')
                }}</small>
                <div class="flex flex-wrap items-center gap-2">
                  <button
                    hlmBtn
                    variant="outline"
                    type="button"
                    [disabled]="busy() || lines.length >= maxLines"
                    (click)="addLine()"
                  >
                    <nabs-action-icon action="create" />
                    {{ t()('partialOrderAddLine') }}
                  </button>
                  @if (lines.length >= maxLines) {
                    <small>{{ t()('orderNewLineLimit') }}</small>
                  }
                </div>
              </div>
            </section>
          </div>
          <div class="side-column">
            <section hlmCard aria-labelledby="order-new-delivery-title">
              <div hlmCardHeader>
                <h2 hlmCardTitle id="order-new-delivery-title">
                  {{ t()('orderNewDelivery') }}
                </h2>
              </div>
              <div hlmCardContent class="stack">
                <p class="m-0 text-sm">
                  {{
                    t()(
                      lines.length > 1
                        ? 'orderNewSeveralLines'
                        : 'orderNewOneLine'
                    )
                  }}
                </p>
                @if (canQuote()) {
                  <p class="m-0 text-sm text-muted-foreground">
                    {{ t()('orderNewFromQuotation') }}
                  </p>
                  <a
                    hlmBtn
                    variant="outline"
                    class="justify-self-start"
                    [routerLink]="[salesQuotationsRoute, 'new']"
                    [queryParams]="scopeQuery()"
                  >
                    <nabs-action-icon action="open" />{{ t()('quotationNew') }}
                  </a>
                }
              </div>
            </section>
          </div>
          <nabs-new-actions
            class="action-bar"
            icon="save"
            [label]="t()('salesSaveDraft')"
            [busy]="busy()"
            [message]="message() ? t()(message()!) : ''"
            [cancelRoute]="salesOrdersRoute"
            [cancelQuery]="scopeQuery()"
          />
        </form>
      }
    }
  `,
  styleUrl: './record-new.css',
  styles: `
    .lines {
      --line-columns: minmax(0, 1fr) 6rem var(--action-height);
    }
  `,
})
export class SalesOrderNew {
  protected readonly api = inject(ArticleApi);
  readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  protected readonly crumbs = crumbs;
  protected readonly salesOrdersRoute = salesOrdersRoute;
  protected readonly salesQuotationsRoute = salesQuotationsRoute;
  protected readonly maxLines = partialOrderLimits.max;
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  protected readonly canQuote = computed(
    () =>
      this.api.grant()?.permissions.includes(quotationGrants.draft) ?? false,
  );
  protected readonly round = signal(0);
  protected readonly customer = signal<PartnerReference | null>(null);
  private readonly products = signal<Product[]>([]);
  protected readonly options = computed(() =>
    this.products().map((item) => ({
      key: `${item.sku}@${item.revision}`,
      label:
        `${item.sku} · ${item.name} (${item.revision})` +
        (item.price_eur
          ? ` · ${this.format().unitPrice(item.price_eur, undefined, 'EA', 'EUR')}`
          : ''),
    })),
  );
  private readonly labels = computed(
    () => new Map(this.options().map(({ key, label }) => [key, label])),
  );
  protected readonly productLabel = (key: string) =>
    this.labels().get(key) ?? key;
  protected readonly lines = new FormArray([newLine()]);
  protected readonly form = new FormGroup({ lines: this.lines });
  protected readonly saved = signal<Saved | null>(null);
  readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  private readonly savedHeading =
    viewChild<ElementRef<HTMLElement>>('savedHeading');
  private lifetime = new AbortController();
  // Reused for exact retries of the same intent.
  private command?: { identity: string; id: string };
  private confirmation?: { order: string; id: string };

  constructor() {
    // A changed session or company starts over with its own articles.
    effect((onCleanup) => {
      this.api.scopedContext();
      const allowed = this.api.canCreateSalesDraft();
      const controller = new AbortController();
      this.lifetime = controller;
      onCleanup(() => controller.abort());
      untracked(() => {
        this.busy.set(false);
        this.restart();
        this.products.set([]);
        if (allowed) void this.loadProducts(controller.signal);
      });
    });
    this.form.valueChanges.subscribe(() => this.message.set(null));
    // The saved order replaces the form; the focus follows it.
    effect(() => this.savedHeading()?.nativeElement.focus());
  }

  dirty() {
    return !this.saved() && (this.form.dirty || !!this.customer());
  }

  protected addLine() {
    if (this.lines.length < this.maxLines) this.lines.push(newLine());
  }

  private async loadProducts(signal: AbortSignal) {
    try {
      const products = await readPlanningProducts<Product>(
        this.api.requestHeaders(),
        signal,
      );
      if (signal.aborted) return;
      this.products.set(products);
      if (!products.length) this.message.set('partialOrderNoProducts');
    } catch {
      if (!signal.aborted) this.message.set('partialOrderNoProducts');
    }
  }

  protected async save() {
    if (this.busy() || this.saved() || !this.api.canCreateSalesDraft()) return;
    const customer = this.customer();
    if (!customer) {
      this.message.set('partialOrderNoCustomer');
      document.getElementById('order-new-customer')?.focus();
      return;
    }
    const values = this.lines.getRawValue();
    const lines: OrderLine[] = values.map(({ product, pieces }) => {
      const [sku = '', product_revision = ''] = product.split('@');
      return { sku, product_revision, pieces: pieces.trim() };
    });
    if (!lines.every((line) => line.sku && partialPieces.test(line.pieces))) {
      // An empty quantity alone is marked and counted by the form.
      const quantityOnly = lines.every(
        (line) =>
          line.sku && (blank(line.pieces) || partialPieces.test(line.pieces)),
      );
      this.message.set(quantityOnly ? null : 'partialOrderInvalid');
      return;
    }
    const identity = JSON.stringify([customer.id, lines]);
    if (this.command?.identity !== identity)
      this.command = { identity, id: crypto.randomUUID() };
    const { id } = this.command;
    const { signal } = this.lifetime;
    this.busy.set(true);
    this.message.set('partialOrderSaving');
    const result =
      lines.length === 1
        ? await this.saveOne(id, customer.id, lines[0], signal)
        : await this.saveSeveral(id, customer.id, lines, signal);
    if (signal.aborted) return;
    this.busy.set(false);
    if (typeof result === 'string') {
      this.message.set(result);
      return;
    }
    this.message.set(null);
    this.saved.set(result);
  }

  private async saveOne(
    id: string,
    customer_id: string,
    line: OrderLine,
    signal: AbortSignal,
  ): Promise<Saved | Message> {
    try {
      const headers = this.api.requestHeaders();
      const command = { id, customer_id, ...line };
      return {
        kind: 'legacy',
        order: await saveSalesDraft(headers, signal, command),
      };
    } catch (error) {
      return failure(error, 'salesInvalid', 422);
    }
  }

  private async saveSeveral(
    id: string,
    customer_id: string,
    lines: OrderLine[],
    signal: AbortSignal,
  ): Promise<Saved | Message> {
    const result = await createPartialOrder(
      { id, customer_id, lines },
      this.api.requestHeaders(),
      signal,
    );
    return result.kind === 'ok'
      ? { kind: 'partial-delivery', order: result.value }
      : partialFailures[result.kind];
  }

  protected async confirm() {
    const saved = this.saved();
    if (
      !saved ||
      saved.order.status !== 'draft' ||
      this.busy() ||
      !this.api.canConfirmSales()
    )
      return;
    if (this.confirmation?.order !== saved.order.id)
      this.confirmation = { order: saved.order.id, id: crypto.randomUUID() };
    const { id } = this.confirmation;
    const { signal } = this.lifetime;
    const headers = this.api.requestHeaders();
    this.busy.set(true);
    this.message.set('partialOrderConfirming');
    let result: Saved | Message;
    if (saved.kind === 'legacy')
      try {
        const { order } = saved;
        result = {
          kind: 'legacy',
          order: await confirmSalesOrder(headers, signal, order, id),
        };
      } catch (error) {
        result = failure(error, 'salesConfirmationStale', 409);
      }
    else {
      const answer = await confirmPartialOrder(
        saved.order,
        id,
        headers,
        signal,
      );
      result =
        answer.kind === 'ok'
          ? { kind: 'partial-delivery', order: answer.value }
          : partialFailures[answer.kind];
    }
    if (signal.aborted) return;
    this.busy.set(false);
    if (typeof result === 'string') this.message.set(result);
    else {
      this.message.set(null);
      this.saved.set(result);
    }
  }

  protected restart() {
    this.command = undefined;
    this.confirmation = undefined;
    this.saved.set(null);
    this.customer.set(null);
    this.lines.clear();
    this.lines.push(newLine());
    this.form.reset();
    this.message.set(null);
    this.round.update((round) => round + 1);
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) event.preventDefault();
  }
}

function failure(error: unknown, refused: Message, status: number): Message {
  const code = error instanceof SalesHttpError ? error.status : 0;
  return code === status
    ? refused
    : code === 401 || code === 403
      ? 'salesWriteDenied'
      : 'unavailable';
}
