import { LucideChevronRight } from '@lucide/angular';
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
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RequiredFields } from './required-fields';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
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
  issueInvoice,
  previewInvoice,
  salesInvoicesRoute,
  type Invoice,
  type EInvoiceEntry,
  type InvoicePreview,
  type IssueInput,
} from './sales-invoice-api';
import type { Fulfillment } from './order-shipping-api';
import { Feedback } from './ui';
import { Values } from './values';

export type InvoicingOrder = {
  id: string;
  revision?: number;
  customer?: { paymentDays?: number };
  lines: readonly { id?: string; sku: string; name: string | null }[];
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
// The common German rates; Sales takes one rate per delivered line.
const vatRates = ['19', '7', '0'] as const;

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
    HlmCollapsibleImports,
    RequiredFields,
    ActionIcon,
    Feedback,
    HlmButtonImports,
    HlmCheckbox,
    HlmInputImports,
    HlmLabelImports,
    HlmNativeSelectImports,
    ReactiveFormsModule,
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
        {{ t()('stageInvoice') }}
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
          <p class="m-0" id="order-invoicing-help">
            {{ t()('invoiceCreateHelp') }}
          </p>
          <div class="grid max-w-xs gap-1">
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
          @if (shipments().length + services().length > 1) {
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
                @if (billedLines().length) {
                  <fieldset class="mt-2 grid gap-2">
                    <legend class="mb-1 font-medium">
                      {{ t()('invoiceVatRates') }}
                    </legend>
                    @for (line of billedLines(); track line.id) {
                      <div
                        class="grid items-center gap-1 sm:grid-cols-[minmax(0,1fr)_8rem] sm:gap-3"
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
                          @for (rate of rates; track rate) {
                            <option hlmNativeSelectOption [value]="rate">
                              {{ format().percent(rate) }}
                            </option>
                          }
                        </hlm-native-select>
                      </div>
                    }
                  </fieldset>
                }
              </hlm-collapsible-content>
            </div>
          }
          <!-- Sales computes it as it will issue the invoice. -->
          <div id="order-invoicing-total" aria-live="polite">
            @let known = preview();
            @switch (known.kind) {
              @case ('ok') {
                <dl
                  class="m-0 grid max-w-sm grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 rounded-md border p-3 [&_dd]:text-end [&_dd]:tabular-nums"
                >
                  <dt class="font-semibold">
                    {{ t()('invoiceCustomerPays') }}
                  </dt>
                  <dd class="font-semibold">
                    {{ format().money(known.value.total) }}
                  </dd>
                  @for (tax of known.value.taxes; track tax.percent) {
                    <dt class="text-sm text-muted-foreground">
                      {{
                        t()('invoiceVatWithin')
                          .replace('{percent}', format().percent(tax.percent))
                          .replace('{amount}', format().money(tax.taxable))
                      }}
                    </dt>
                    <dd class="text-sm text-muted-foreground">
                      {{ format().money(tax.amount) }}
                    </dd>
                  }
                </dl>
                @if (known.value.missing.length) {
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
              [disabled]="busy()"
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
  readonly order = input.required<InvoicingOrder>();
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
    return message
      ? (refusalText(this.t(), this.refusal()) ?? this.t()(message))
      : '';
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
  // The chosen delivery notes and services, by shipment or line ID.
  protected readonly chosen = signal<string[]>([]);
  // One VAT rate per order line delivered with a chosen note or done.
  protected readonly billedLines = computed(() => {
    const chosen = this.chosen();
    const ids = new Set(
      this.shipments()
        .filter((shipment) => chosen.includes(shipment.id))
        .flatMap((shipment) => shipment.lines.map((line) => line.lineId))
        .concat(
          this.services()
            .map((service) => service.id)
            .filter((id) => chosen.includes(id)),
        ),
    );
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
      control = new FormControl<string>(vatRates[0], { nonNullable: true });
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
  /** What the person chose, or null while it cannot be sent. */
  private readonly choice = computed((): IssueInput | null => {
    const { revision } = this.order();
    const days = this.daysText().trim();
    this.rateChanges();
    if (
      revision === undefined ||
      (days && (!/^\d{1,3}$/.test(days) || Number(days) > 365))
    )
      return null;
    const chosen = this.chosen();
    return {
      revision,
      shipmentIds: this.shipments()
        .map((shipment) => shipment.id)
        .filter((id) => chosen.includes(id)),
      serviceLineIds: this.services()
        .map((service) => service.id)
        .filter((id) => chosen.includes(id)),
      vatRates: this.billedLines().map((line) => ({
        lineId: line.id,
        percent: this.vat(line.id).value,
      })),
      ...(days ? { paymentDays: Number(days) } : {}),
    };
  });
  protected readonly entries = {
    company_vat_id: 'eInvoiceCompanyVatId',
    company_address: 'eInvoiceCompanyAddress',
    customer_address: 'eInvoiceCustomerAddress',
  } as const satisfies Record<EInvoiceEntry, Message>;
  protected readonly companyProfileRoute = companyProfileRoute;
  protected readonly isCompanyEntry = (entry: EInvoiceEntry) =>
    entry !== 'customer_address';
  protected readonly canEditCompany = computed(
    () => !!this.api.grant()?.permissions.includes(companyProfileWrite),
  );
  protected readonly preview = signal<
    | { kind: 'none' | 'loading' }
    | { kind: 'ok'; value: InvoicePreview }
    | { kind: 'failed'; refusal: Refusal | null }
  >({ kind: 'none' });
  private command: { key: string; id: string } | null = null;
  private lifetime = new AbortController();

  constructor() {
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

  protected failure(refusal: Refusal | null) {
    return (
      refusalText(this.t(), refusal) ?? this.t()('invoicePreviewUnavailable')
    );
  }

  protected hide() {
    this.open.set(false);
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
    if (!input) {
      this.message.set('invoiceIssueInvalid');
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
