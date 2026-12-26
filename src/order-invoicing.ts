import {
  LucideChevronRight,
  LucideGlobe,
  LucideTriangleAlert,
} from '@lucide/angular';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RequiredFields } from './required-fields';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmRadioGroupImports } from '@spartan-ng/helm/radio-group';
import { Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import {
  sameCashDiscount,
  typedCashDiscount,
  type CashDiscount,
} from './cash-discount';
import {
  CashDiscountFields,
  cashDiscountGroup,
  shownCashDiscount,
} from './cash-discount-fields';
import {
  companyProfileRoute,
  companyProfileWrite,
} from './company-profile-api';
import type { Message } from './messages';
import { refusalText, type Refusal } from './refusal';
import type { OwnerFailure, OwnerWrite } from './owner-client';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';
import {
  invoiceIssueGrants,
  paymentAmount,
  sumOf,
  type Deduction,
  issueInvoice,
  previewInvoice,
  salesInvoicesRoute,
  type Invoice,
  type EInvoiceEntry,
  type SellerEntry,
  type InvoiceDiscount,
  type InvoicePreview,
  type IssueInput,
} from './sales-invoice-api';
import type { Fulfillment } from './order-shipping-api';
import { salesOrdersRoute } from './sales-api';
import { salesOrderFileSegment } from './sales-order-flow';
import { RecordLink } from './record-link';
import {
  isTaxFree,
  taxCaseLabels,
  taxFreeCases,
  type TaxFreeCase,
} from './tax-case';
import { cashDiscountText, deductionText, taxText } from './tax-text';
import { typedDecimal } from './typed-number';
import { Feedback } from './ui';
import { Values } from './values';

export type InvoicingOrder = {
  id: string;
  revision?: number;
  customer?: {
    id?: string;
    paymentDays?: number;
    cashDiscount?: CashDiscount | null;
  };
  lines: readonly { id?: string; sku: string; name: string | null }[];
  pricesIncludeVat?: boolean;
  fulfillment: Fulfillment | null;
  billedShipmentIds?: readonly string[];
  billedServiceIds?: readonly string[];
};

const failures = {
  denied: 'invoiceIssueDenied',
  missing: 'salesOrderMissing',
  conflict: 'invoiceIssueConflict',
  invalid: 'invoiceIssueRefused',
  unknown: 'invoiceIssueUnknown',
} as const satisfies Record<OwnerFailure<OwnerWrite<Invoice>>, Message>;
// The common German rates; Sales takes one rate per delivered line. Without a
// choice a line has the VAT of its article.
const vatRates = ['19', '7', '0'] as const;
const asArticle = '';
const isCase = (value: string): value is TaxFreeCase =>
  taxFreeCases.includes(value as TaxFreeCase);

export function canIssueInvoices(permissions: readonly string[]) {
  return invoiceIssueGrants.every((grant) => permissions.includes(grant));
}

// Issue an invoice for an order (core#768). Sales bills every delivery note
// and every service done that is not billed yet (core#855), or those the
// person chose for a partial invoice, prices the quantities, takes each
// article's VAT rate unless one is chosen and decides whether the invoice is
// final.
@Component({
  selector: 'nabs-order-invoicing',
  imports: [
    LucideChevronRight,
    LucideGlobe,
    LucideTriangleAlert,
    HlmAlertImports,
    HlmCollapsibleImports,
    RequiredFields,
    ActionIcon,
    CashDiscountFields,
    Feedback,
    HlmButtonImports,
    HlmCheckbox,
    HlmInputImports,
    HlmLabelImports,
    HlmNativeSelectImports,
    HlmRadioGroupImports,
    ReactiveFormsModule,
    RecordLink,
    RouterLink,
  ],
  template: `
    <section
      class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground [overflow-wrap:anywhere]"
      aria-labelledby="order-invoicing-title"
    >
      <h2
        #heading
        tabindex="-1"
        class="mt-0 mb-3 text-base font-semibold"
        id="order-invoicing-title"
      >
        {{ t()(deliverable() ? 'stageInvoice' : 'invoiceProgress') }}
      </h2>
      @if (!open()) {
        <button
          hlmBtn
          variant="outline"
          type="button"
          aria-controls="order-invoicing-form"
          aria-expanded="false"
          (click)="show()"
        >
          <nabs-action-icon action="invoice" />
          {{ t()('invoiceCreate') }}
        </button>
      } @else {
        <form
          id="order-invoicing-form"
          class="grid max-w-2xl gap-4"
          (submit)="$event.preventDefault(); issue()"
        >
          @if (deliverable()) {
            <fieldset class="m-0 grid gap-2 border-0 p-0">
              <legend class="mb-2 text-sm font-medium">
                {{ t()('invoiceWhat') }}
              </legend>
              <hlm-radio-group class="grid gap-2" [formControl]="kind">
                @for (option of kinds; track option.value) {
                  <label hlmLabel class="flex items-start gap-2 font-normal">
                    <hlm-radio [value]="option.value">
                      <hlm-radio-indicator indicator />
                    </hlm-radio>
                    {{ t()(option.label) }}
                  </label>
                }
              </hlm-radio-group>
            </fieldset>
          }
          <p class="m-0" id="order-invoicing-help">
            {{ t()(inAdvance() ? 'invoiceProgressHelp' : 'invoiceCreateHelp') }}
          </p>
          @if (inAdvance()) {
            <div class="grid max-w-md grid-cols-2 items-end gap-3">
              <div class="grid gap-1.5">
                <label hlmLabel for="order-invoicing-percent">{{
                  t()('invoiceProgressPercent')
                }}</label>
                <input
                  hlmInput
                  id="order-invoicing-percent"
                  inputmode="decimal"
                  autocomplete="off"
                  maxlength="6"
                  [formControl]="percent"
                />
              </div>
              <div class="grid gap-1.5">
                <label hlmLabel for="order-invoicing-amount">{{
                  t()(
                    order().pricesIncludeVat
                      ? 'invoiceProgressAmountGross'
                      : 'invoiceProgressAmount'
                  )
                }}</label>
                <input
                  hlmInput
                  id="order-invoicing-amount"
                  inputmode="decimal"
                  autocomplete="off"
                  maxlength="20"
                  [formControl]="amount"
                />
              </div>
            </div>
          }
          <div class="grid items-start gap-4 sm:grid-cols-2">
            <div class="grid gap-1.5">
              <label hlmLabel for="order-invoicing-days">{{
                t()('invoicePaymentDaysInput')
              }}</label>
              <input
                hlmInput
                id="order-invoicing-days"
                inputmode="numeric"
                autocomplete="off"
                maxlength="3"
                aria-describedby="order-invoicing-days-hint"
                [formControl]="days"
              />
              <small
                id="order-invoicing-days-hint"
                class="text-muted-foreground"
                >{{ daysHint() }}</small
              >
            </div>
            <nabs-cash-discount-fields
              prefix="order-invoicing-discount"
              [group]="discount"
              [wrong]="typedDiscount() === undefined"
            />
          </div>
          @if (!inAdvance() && shipments().length + services().length > 1) {
            <!-- Sales bills everything not billed yet (core#855); choosing
                 is only for a partial invoice. -->
            <div hlmCollapsible class="grid gap-2">
              <button
                hlmCollapsibleTrigger
                type="button"
                class="fold-trigger w-fit cursor-pointer"
              >
                <svg lucideChevronRight aria-hidden="true"></svg>
                {{ t()('invoiceChooseNotes') }}
              </button>
              <hlm-collapsible-content>
                <fieldset class="mt-2 grid gap-2">
                  <legend class="sr-only">
                    {{ t()('invoiceChooseNotes') }}
                  </legend>
                  @for (shipment of shipments(); track shipment.id) {
                    <label hlmLabel class="font-normal">
                      <hlm-checkbox
                        [checked]="chosen().includes(shipment.id)"
                        [disabled]="busy()"
                        (checkedChange)="choose(shipment.id, $event)"
                      />
                      <span
                        ><strong>{{ shipment.note }}</strong> ·
                        {{
                          t()('invoiceShippedOn').replace(
                            '{date}',
                            format().instant(shipment.shippedAt)
                          )
                        }}</span
                      >
                    </label>
                  }
                  @for (service of services(); track service.id) {
                    <label hlmLabel class="font-normal">
                      <hlm-checkbox
                        [checked]="chosen().includes(service.id)"
                        [disabled]="busy()"
                        (checkedChange)="choose(service.id, $event)"
                      />
                      <span
                        ><strong>{{ service.name }}</strong> ·
                        {{
                          t()('invoicePerformedOn').replace(
                            '{date}',
                            format().instant(service.at)
                          )
                        }}</span
                      >
                    </label>
                  }
                </fieldset>
              </hlm-collapsible-content>
            </div>
          }
          @if (billedLines().length) {
            <div hlmCollapsible class="grid gap-2">
              <button
                hlmCollapsibleTrigger
                type="button"
                class="fold-trigger w-fit cursor-pointer"
              >
                <svg lucideChevronRight aria-hidden="true"></svg>
                {{ t()('invoiceVatChange') }}
              </button>
              <hlm-collapsible-content>
                <fieldset class="mt-2 grid gap-2">
                  <legend class="mb-1 text-sm text-muted-foreground">
                    {{ t()('invoiceVatChangeHelp') }}
                  </legend>
                  @for (line of billedLines(); track line.id) {
                    <div
                      class="grid items-center gap-1 sm:grid-cols-[minmax(0,1fr)_15rem] sm:gap-3"
                    >
                      <label
                        hlmLabel
                        class="font-normal"
                        [for]="'vat-' + line.id"
                        >{{ line.name }}
                        <span class="font-mono text-muted-foreground">{{
                          line.sku
                        }}</span></label
                      >
                      <hlm-native-select
                        [selectId]="'vat-' + line.id"
                        [formControl]="vat(line.id)"
                      >
                        <option hlmNativeSelectOption value="">
                          {{ t()('taxCaseAsArticle') }}
                        </option>
                        @for (rate of rates; track rate) {
                          <option hlmNativeSelectOption [value]="rate">
                            {{ format().percent(rate) }}
                          </option>
                        }
                        @for (kind of cases; track kind) {
                          <option hlmNativeSelectOption [value]="kind">
                            {{
                              t()('taxCaseFree').replace(
                                '{case}',
                                t()(caseLabels[kind])
                              )
                            }}
                          </option>
                        }
                      </hlm-native-select>
                    </div>
                  }
                </fieldset>
              </hlm-collapsible-content>
            </div>
          }
          <!-- Sales computes it as it will issue the invoice. -->
          <div id="order-invoicing-total" aria-live="polite">
            @let known = preview();
            @switch (known.kind) {
              @case ('ok') {
                @for (hint of hints(); track hint.key) {
                  <div hlmAlert role="note" class="mb-2">
                    <svg lucideGlobe aria-hidden="true"></svg>
                    <p hlmAlertTitle class="m-0">{{ hint.text }}</p>
                    <div hlmAlertDescription class="grid gap-2">
                      @if (hint.lines) {
                        <p class="m-0">{{ hint.lines }}</p>
                      }
                      <button
                        hlmBtn
                        size="sm"
                        variant="outline"
                        type="button"
                        class="w-fit"
                        [disabled]="busy()"
                        (click)="take(hint)"
                      >
                        <nabs-action-icon action="choose" />
                        {{ hint.action }}
                      </button>
                    </div>
                  </div>
                }
                <dl
                  class="m-0 grid max-w-sm grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 rounded-md border p-3 [&_dd]:text-end [&_dd]:tabular-nums"
                >
                  @if (known.value.deductions.length) {
                    <dt class="text-sm text-muted-foreground">
                      {{ t()('invoiceWork') }}
                    </dt>
                    <dd class="text-sm text-muted-foreground">
                      {{ format().money(workOf(known.value)) }}
                    </dd>
                    @for (own of known.value.deductions; track own.invoiceId) {
                      <dt class="text-sm text-muted-foreground">
                        {{ deductionText(own) }}
                      </dt>
                      <dd class="text-sm text-muted-foreground">
                        − {{ format().money(own.total) }}
                      </dd>
                    }
                  }
                  <dt class="font-semibold">
                    {{ t()('invoiceCustomerPays') }}
                  </dt>
                  <dd class="font-semibold">
                    {{ format().money(known.value.total) }}
                  </dd>
                  @for (
                    tax of known.value.taxes;
                    track tax.percent + tax.taxCase
                  ) {
                    <dt class="text-sm text-muted-foreground">
                      {{ taxLine(tax) }}
                    </dt>
                    <dd class="text-sm text-muted-foreground">
                      {{ format().money(tax.amount) }}
                    </dd>
                  }
                </dl>
                @if (known.value.cashDiscount; as discount) {
                  <p class="mt-2 mb-0">{{ discountText(discount) }}</p>
                }
                @if (known.value.progressLeft; as left) {
                  <div hlmAlert variant="destructive" role="note" class="mt-2">
                    <svg lucideTriangleAlert aria-hidden="true"></svg>
                    <p hlmAlertTitle class="m-0">
                      {{ t()('invoiceProgressLeft') }}
                    </p>
                    <div hlmAlertDescription class="grid gap-1">
                      <p class="m-0">
                        {{
                          t()('invoiceProgressLeftHelp').replace(
                            '{amount}',
                            format().money(left)
                          )
                        }}
                      </p>
                      <a
                        [routerLink]="orderFile()"
                        [queryParams]="scopeQuery()"
                        >{{ t()('invoiceProgressLeftOpen') }}</a
                      >
                    </div>
                  </div>
                }
                @if (incomplete()) {
                  <div hlmAlert variant="destructive" role="note" class="mt-2">
                    <svg lucideTriangleAlert aria-hidden="true"></svg>
                    <p hlmAlertTitle class="m-0">
                      {{ t()('invoiceSellerMissing') }}
                    </p>
                    <div hlmAlertDescription class="grid gap-1">
                      <ul class="m-0 ps-5">
                        @for (entry of known.value.sellerMissing; track entry) {
                          <li>{{ t()(sellerEntries[entry]) }}</li>
                        }
                        @if (customerVatIdMissing()) {
                          <li>{{ t()('eInvoiceCustomerVatId') }}</li>
                        }
                      </ul>
                      @if (known.value.sellerMissing.length) {
                        @if (canEditCompany()) {
                          <a [routerLink]="companyProfileRoute">{{
                            t()('eInvoiceCompleteCompany')
                          }}</a>
                        } @else {
                          <p class="m-0">{{ t()('invoiceSellerAdmin') }}</p>
                        }
                      }
                      @if (customerVatIdMissing()) {
                        <p class="m-0!">
                          {{ t()('invoiceCustomerVatIdHelp') }}
                        </p>
                        <nabs-record-link
                          kind="partner"
                          [ref]="order().customer?.id"
                          >{{
                            t()('eInvoiceCompleteCustomer')
                          }}</nabs-record-link
                        >
                      }
                    </div>
                  </div>
                } @else if (known.value.missing.length) {
                  <div class="mt-2 grid max-w-2xl gap-1">
                    <p class="m-0 font-medium">
                      {{ t()('eInvoiceIncomplete') }}
                    </p>
                    <ul class="m-0 ps-5">
                      @for (entry of known.value.missing; track entry) {
                        <li>{{ t()(entries[entry]) }}</li>
                      }
                    </ul>
                    @if (
                      canEditCompany() &&
                      known.value.missing.some(isCompanyEntry)
                    ) {
                      <a [routerLink]="companyProfileRoute">{{
                        t()('eInvoiceCompleteCompany')
                      }}</a>
                    }
                    @if (known.value.missing.some(isCustomerEntry)) {
                      <nabs-record-link
                        kind="partner"
                        [ref]="order().customer?.id"
                        >{{ t()('eInvoiceCompleteCustomer') }}</nabs-record-link
                      >
                    }
                  </div>
                }
              }
              @case ('loading') {
                <p class="m-0 text-muted-foreground">
                  {{ t()('invoicePreviewing') }}
                </p>
              }
              @case ('failed') {
                <p class="m-0">
                  {{ failure(known.refusal) }}
                </p>
              }
            }
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              hlmBtn
              type="submit"
              aria-describedby="order-invoicing-help order-invoicing-total"
              [disabled]="busy() || blocked()"
            >
              <nabs-action-icon action="confirm" />
              {{ t()('invoiceIssueConfirm') }}
            </button>
            <button
              hlmBtn
              variant="outline"
              type="button"
              [disabled]="busy()"
              (click)="hide()"
            >
              <nabs-action-icon action="cancel" />
              {{ t()('cancel') }}
            </button>
          </div>
        </form>
      }
      <nabs-feedback
        [tone]="message() === 'busy' ? 'neutral' : 'error'"
        [message]="notice()"
      />
    </section>
  `,
})
export class OrderInvoicing {
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly format = inject(Values).format;
  protected readonly rates = vatRates;
  protected readonly cases = taxFreeCases;
  protected readonly caseLabels = taxCaseLabels;
  readonly order = input.required<InvoicingOrder>();
  /** The person left the form without an invoice. */
  readonly closed = output();
  private readonly heading =
    viewChild<ElementRef<HTMLHeadingElement>>('heading');
  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  // Why the owner refused the last command; a new message clears it.
  private readonly refusal = linkedSignal<Message | null, Refusal | null>({
    source: this.message,
    computation: () => null,
  });
  protected readonly notice = computed(() => {
    const message = this.message();
    return message ? (this.reason(this.refusal()) ?? this.t()(message)) : '';
  });
  // Only delivery notes not on an invoice yet can be chosen (core#858).
  protected readonly shipments = computed(() => {
    const order = this.order();
    const billed = new Set(order.billedShipmentIds);
    return (order.fulfillment?.shipments ?? []).filter(
      (shipment) => !billed.has(shipment.id.toLowerCase()),
    );
  });
  // Services done and not on an invoice yet, by their order line.
  protected readonly services = computed(() => {
    const order = this.order();
    const billed = new Set(order.billedServiceIds);
    return (order.fulfillment?.services ?? []).flatMap((service) => {
      const line = order.lines.find((item) => item.id === service.lineId);
      return service.done && !billed.has(service.lineId.toLowerCase())
        ? [
            {
              id: service.lineId,
              name: line?.name ?? line?.sku ?? '',
              at: service.done.at,
            },
          ]
        : [];
    });
  });
  /** There is something delivered or done to bill. */
  protected readonly deliverable = computed(
    () => this.shipments().length + this.services().length > 0,
  );
  protected readonly kinds = [
    { value: 'delivered', label: 'invoiceWhatDelivered' },
    { value: 'progress', label: 'invoiceWhatProgress' },
  ] as const satisfies readonly { value: string; label: Message }[];
  protected readonly kind = new FormControl<'delivered' | 'progress'>(
    'delivered',
    { nonNullable: true },
  );
  private readonly chosenKind = toSignal(this.kind.valueChanges, {
    initialValue: this.kind.value,
  });
  /** A progress invoice: a part of the order before the delivery. */
  protected readonly inAdvance = computed(
    () => !this.deliverable() || this.chosenKind() === 'progress',
  );
  protected readonly percent = new FormControl('', { nonNullable: true });
  protected readonly amount = new FormControl('', { nonNullable: true });
  private readonly percentText = toSignal(this.percent.valueChanges, {
    initialValue: '',
  });
  private readonly amountText = toSignal(this.amount.valueChanges, {
    initialValue: '',
  });
  private readonly progress = computed((): IssueInput['progress'] | null => {
    const german = this.preferences.german();
    if (this.percentText().trim()) {
      const percent = typedDecimal(this.percentText(), german, 2);
      return percent && Number(percent) > 0 && Number(percent) <= 100
        ? { percent }
        : null;
    }
    const amount = paymentAmount(this.amountText(), german);
    return amount ? { amount } : null;
  });
  /** Order lines with something left to bill, for a progress invoice. */
  private readonly unbilled = computed(() => {
    const { lines, fulfillment, billedServiceIds } = this.order();
    const open = new Set([
      ...(fulfillment?.lines ?? [])
        .filter((line) => line.open !== '0')
        .map((line) => line.lineId),
      ...this.shipments().flatMap((own) => own.lines.map((l) => l.lineId)),
    ]);
    const goods = new Set(fulfillment?.lines.map((line) => line.lineId));
    return lines.filter(
      ({ id }) =>
        id &&
        (goods.has(id)
          ? open.has(id)
          : !billedServiceIds?.includes(id.toLowerCase())),
    );
  });
  protected deductionText(own: Deduction) {
    return deductionText(this.t(), this.format(), own);
  }
  protected workOf({ total, deductions }: InvoicePreview) {
    return sumOf(total, ...deductions.map((own) => own.total));
  }
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  protected readonly orderFile = computed(() => [
    salesOrdersRoute,
    this.order().id,
    salesOrderFileSegment,
  ]);
  // The chosen delivery notes and services, by shipment or line ID.
  protected readonly chosen = signal<string[]>([]);
  // The order lines on this invoice: what was chosen, else everything
  // delivered or done and not billed yet.
  protected readonly billedLines = computed(() => {
    if (this.inAdvance())
      return this.unbilled().flatMap(({ id, sku, name }) =>
        id ? [{ id, sku, name: name ?? sku }] : [],
      );
    const chosen = this.chosen();
    const taken = (id: string) => !chosen.length || chosen.includes(id);
    const ids = new Set([
      ...this.shipments()
        .filter((shipment) => taken(shipment.id))
        .flatMap((shipment) => shipment.lines.map((line) => line.lineId)),
      ...this.services()
        .map((service) => service.id)
        .filter(taken),
    ]);
    return this.order().lines.flatMap((line) =>
      line.id && ids.has(line.id)
        ? [{ id: line.id, sku: line.sku, name: line.name ?? line.sku }]
        : [],
    );
  });
  private readonly destroyed = inject(DestroyRef);
  private readonly rateChanges = signal(0);
  private readonly rateControls = new Map<string, FormControl<string>>();
  protected vat(lineId: string) {
    let control = this.rateControls.get(lineId);
    if (!control) {
      control = new FormControl<string>(asArticle, { nonNullable: true });
      control.valueChanges
        .pipe(takeUntilDestroyed(this.destroyed))
        .subscribe(() => this.rateChanges.update((count) => count + 1));
      this.rateControls.set(lineId, control);
    }
    return control;
  }
  protected readonly days = new FormControl('', { nonNullable: true });
  private readonly daysText = toSignal(this.days.valueChanges, {
    initialValue: '',
  });
  protected readonly daysHint = computed(() => {
    const days = this.order().customer?.paymentDays;
    return days === undefined
      ? this.t()('invoicePaymentDaysHint')
      : this.t()('invoicePaymentDaysKnown').replace('{days}', String(days));
  });
  protected readonly discount = cashDiscountGroup();
  private readonly discountChanges = toSignal(this.discount.valueChanges);
  /** Undefined while it cannot be one. */
  protected readonly typedDiscount = computed(() => {
    this.discountChanges();
    const days = this.daysText().trim();
    return typedCashDiscount(
      this.discount.getRawValue(),
      days ? Number(days) : (this.order().customer?.paymentDays ?? 365),
      this.preferences.german(),
    );
  });
  protected discountText(discount: InvoiceDiscount) {
    return cashDiscountText(this.t(), this.format(), discount);
  }
  /** What the person chose, or null while it cannot be sent. */
  private readonly choice = computed((): IssueInput | null => {
    const { revision } = this.order();
    const days = this.daysText().trim();
    const discount = this.typedDiscount();
    this.rateChanges();
    if (
      revision === undefined ||
      discount === undefined ||
      (days && (!/^\d{1,3}$/.test(days) || Number(days) > 365))
    )
      return null;
    const progress = this.inAdvance() ? this.progress() : undefined;
    if (progress === null) return null;
    const chosen = progress ? [] : this.chosen();
    return {
      revision,
      ...(progress ? { progress } : {}),
      shipmentIds: this.shipments()
        .map((shipment) => shipment.id)
        .filter((id) => chosen.includes(id)),
      serviceLineIds: this.services()
        .map((service) => service.id)
        .filter((id) => chosen.includes(id)),
      vatRates: this.billedLines().flatMap((line): IssueInput['vatRates'] => {
        const { value } = this.vat(line.id);
        if (value === asArticle) return [];
        return isCase(value)
          ? [{ lineId: line.id, percent: '0', taxCase: value }]
          : [{ lineId: line.id, percent: value, taxCase: 'domestic' }];
      }),
      ...(days ? { paymentDays: Number(days) } : {}),
      // Left out Sales takes the customer's.
      ...(sameCashDiscount(discount, this.order().customer?.cashDiscount)
        ? {}
        : { cashDiscount: discount }),
    };
  });
  protected readonly entries = {
    company_vat_id: 'eInvoiceCompanyVatId',
    company_address: 'eInvoiceCompanyAddress',
    customer_address: 'eInvoiceCustomerAddress',
    customer_vat_id: 'eInvoiceCustomerVatId',
  } as const satisfies Record<EInvoiceEntry, Message>;
  protected readonly sellerEntries = {
    company_profile: 'invoiceSellerProfile',
    company_tax_id: 'invoiceSellerTaxId',
    company_vat_id: 'invoiceSellerVatId',
  } as const satisfies Record<SellerEntry, Message>;
  protected readonly companyProfileRoute = companyProfileRoute;
  protected readonly isCustomerEntry = (entry: EInvoiceEntry) =>
    entry === 'customer_address' || entry === 'customer_vat_id';
  protected readonly isCompanyEntry = (entry: EInvoiceEntry) =>
    !this.isCustomerEntry(entry);
  protected readonly canEditCompany = computed(
    () => !!this.api.grant()?.permissions.includes(companyProfileWrite),
  );
  protected readonly preview = signal<
    | { kind: 'none' | 'loading' }
    | { kind: 'ok'; value: InvoicePreview }
    | { kind: 'failed'; refusal: Refusal | null }
  >({ kind: 'none' });
  /** Without VAT to a business abroad, but its VAT ID is missing. */
  protected readonly customerVatIdMissing = computed(() => {
    const preview = this.preview();
    return (
      preview.kind === 'ok' && preview.value.missing.includes('customer_vat_id')
    );
  });
  /** Sales would refuse this invoice. */
  protected readonly blocked = computed(() => {
    const preview = this.preview();
    return (
      this.incomplete() ||
      (preview.kind === 'ok' && preview.value.progressLeft !== null)
    );
  });
  /** Something the invoice must name is missing. */
  protected readonly incomplete = computed(() => {
    const preview = this.preview();
    return (
      this.customerVatIdMissing() ||
      (preview.kind === 'ok' && preview.value.sellerMissing.length > 0)
    );
  });
  protected taxLine(tax: InvoicePreview['taxes'][number]) {
    return taxText(this.t(), this.format(), tax, true);
  }
  /** What Sales finds unusual, one entry per suggestion with its lines. */
  protected readonly hints = computed(() => {
    const preview = this.preview();
    if (preview.kind !== 'ok') return [];
    const t = this.t();
    const names = new Map(
      this.billedLines().map((line) => [line.id.toLowerCase(), line]),
    );
    const found = new Map<
      string,
      { text: string; action: string; value: string; ids: string[] }
    >();
    for (const { lineId, usualPercent, suggested } of preview.value.hints) {
      const line = names.get(lineId);
      if (!line) continue;
      // A case that does not fit says more than the rate that follows from it.
      const [key, text, action, value] = suggested
        ? [
            suggested,
            isTaxFree(suggested)
              ? t('invoiceSuggestedCase').replace(
                  '{case}',
                  t(taxCaseLabels[suggested]),
                )
              : t('invoiceSuggestedDomestic'),
            t('invoiceSuggestedTake'),
            isTaxFree(suggested) ? suggested : asArticle,
          ]
        : [
            lineId,
            t('invoiceUnusualVat')
              .replace('{line}', line.name)
              .replace('{percent}', this.format().percent(usualPercent ?? '0')),
            t('invoiceUnusualTake'),
            asArticle,
          ];
      const entry = found.get(key) ?? { text, action, value, ids: [] };
      entry.ids.push(line.id);
      found.set(key, entry);
    }
    return [...found].map(([key, entry]) => ({
      key,
      ...entry,
      // Which lines, unless it is about the whole invoice.
      lines:
        key in taxCaseLabels && entry.ids.length < names.size
          ? t('invoiceSuggestedLines').replace(
              '{lines}',
              entry.ids
                .map((id) => names.get(id.toLowerCase())?.name)
                .join(', '),
            )
          : '',
    }));
  });
  protected take({ ids, value }: { ids: string[]; value: string }) {
    for (const id of ids) this.vat(id).setValue(value);
  }
  private command: { key: string; id: string } | null = null;
  private lifetime = new AbortController();

  constructor() {
    // Either a percentage or an amount.
    for (const [one, other] of [
      [this.percent, this.amount],
      [this.amount, this.percent],
    ])
      one.valueChanges
        .pipe(takeUntilDestroyed(this.destroyed))
        .subscribe((value) =>
          value.trim()
            ? other.disable({ emitEvent: false })
            : other.enable({ emitEvent: false }),
        );
    // A new order revision or scope starts a fresh choice.
    effect(() => {
      this.order();
      this.api.scopedContext();
      untracked(() => {
        this.lifetime.abort();
        this.lifetime = new AbortController();
        this.busy.set(false);
        this.message.set(null);
        // Without a choice Sales bills everything not billed yet.
        this.chosen.set([]);
        this.kind.setValue('delivered');
        this.percent.setValue('');
        this.amount.setValue('');
        this.discount.setValue(
          shownCashDiscount(
            this.order().customer?.cashDiscount,
            this.preferences.german(),
          ),
        );
      });
    });
    effect((onCleanup) => {
      const input = this.open() ? this.choice() : null;
      const { id } = this.order();
      this.api.scopedContext();
      if (!input) {
        this.preview.set({ kind: 'none' });
        return;
      }
      this.preview.set({ kind: 'loading' });
      const controller = new AbortController();
      const timer = setTimeout(async () => {
        const read = await previewInvoice(
          id,
          input,
          this.api.requestHeaders(),
          controller.signal,
        );
        if (controller.signal.aborted) return;
        this.preview.set(
          read.kind === 'ok'
            ? read
            : { kind: 'failed', refusal: read.refusal ?? null },
        );
      }, 200);
      onCleanup(() => {
        clearTimeout(timer);
        controller.abort();
      });
    });
    this.destroyed.onDestroy(() => this.lifetime.abort());
  }

  /** Opens the form and moves focus to it, e.g. from the order's action. */
  show() {
    this.open.set(true);
    afterNextRender(
      () => {
        const heading = this.heading()?.nativeElement;
        heading?.scrollIntoView({ block: 'start' });
        heading?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  /** The other reasons Sales has for this refusal are checked here before. */
  private reason(refusal: Refusal | null) {
    return this.inAdvance() && refusal?.code === 'sales-invoice-invalid'
      ? this.t()('invoiceProgressTooMuch')
      : refusalText(this.t(), refusal);
  }

  protected failure(refusal: Refusal | null) {
    return this.reason(refusal) ?? this.t()('invoicePreviewUnavailable');
  }

  protected hide() {
    this.open.set(false);
    this.closed.emit();
    this.message.set(null);
  }

  protected choose(id: string, checked: boolean) {
    this.chosen.update((list) =>
      checked
        ? [...list.filter((item) => item !== id), id]
        : list.filter((item) => item !== id),
    );
  }

  protected async issue() {
    const order = this.order();
    if (this.busy() || order.revision === undefined) return;
    const input = this.choice();
    if (this.blocked()) return;
    if (!input) {
      this.message.set(
        this.typedDiscount() === undefined
          ? 'cashDiscountInvalid'
          : this.inAdvance() && this.progress() === null
            ? 'invoiceProgressInvalid'
            : 'invoiceIssueInvalid',
      );
      return;
    }
    // The same reviewed choice reuses its command, so a lost answer replays.
    const key = JSON.stringify([order.id, input]);
    if (this.command?.key !== key)
      this.command = { key, id: crypto.randomUUID() };
    const signal = this.lifetime.signal;
    this.busy.set(true);
    this.message.set('busy');
    const result = await issueInvoice(
      order.id,
      this.command.id,
      input,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind !== 'ok') {
      if (result.kind !== 'unknown') this.command = null;
      this.message.set(failures[result.kind]);
      this.refusal.set(result.refusal ?? null);
      return;
    }
    this.command = null;
    this.message.set(null);
    void this.router.navigate([salesInvoicesRoute, result.value.id], {
      queryParams: recordScopeQuery(this.api.grant()),
    });
  }
}
