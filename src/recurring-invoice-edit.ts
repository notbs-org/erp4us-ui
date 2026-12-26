import {
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { ArticleApi } from './article-api';
import { DateField } from './date-field';
import type { Message } from './messages';
import type { OwnerFailure, OwnerWrite } from './owner-client';
import { Preferences } from './preferences';
import { QuotationOfferForm } from './quotation-offer-form';
import { recordScopeQuery } from './record-links';
import { refusalText, type Refusal } from './refusal';
import type { QuotationOfferInput } from './sales-quotation-api';
import {
  canBillServices,
  changeRecurringInvoice,
  createRecurringInvoice,
  editableOffer,
  readRecurringInvoice,
  recurringIntervals,
  recurringInvoicesRoute,
  type RecurringInterval,
  type RecurringInvoice,
} from './service-invoice-api';
import { Feedback, PageHeading, type Crumb } from './ui';

const failures = {
  denied: 'recurringWriteDenied',
  missing: 'recurringMissing',
  conflict: 'recurringConflict',
  invalid: 'recurringInvalid',
  unknown: 'recurringUnknown',
} as const satisfies Record<OwnerFailure<OwnerWrite<unknown>>, Message>;
const field = (value = '') => new FormControl(value, { nonNullable: true });

/** Creates or changes what is billed every period. */
@Component({
  imports: [
    DateField,
    Feedback,
    HlmInputImports,
    HlmLabelImports,
    HlmNativeSelectImports,
    PageHeading,
    QuotationOfferForm,
    ReactiveFormsModule,
    RouterLink,
  ],
  template: `
    <nabs-page-heading
      [title]="t()(id ? 'recurringEdit' : 'recurringNew')"
      [description]="t()('recurringIntro')"
      [crumbs]="crumbs()"
    />
    @if (!canBill()) {
      <nabs-feedback
        [message]="
          t()(api.freshCredential() ? 'recurringWriteDenied' : 'invoiceSignIn')
        "
      />
      <a routerLink="/local-access">{{ t()('access') }}</a>
    } @else if (id && !saved()) {
      <nabs-feedback
        [tone]="notice() === 'busy' ? 'neutral' : 'error'"
        [message]="t()(notice())"
      />
    } @else {
      <nabs-quotation-offer-form
        headingId="recurring"
        [page]="true"
        [services]="true"
        [initial]="offer()"
        [title]="t()('recurringNew')"
        [submitLabel]="t()(id ? 'quotationSaveChanges' : 'recurringCreate')"
        [submitAction]="id ? 'save' : 'create'"
        [busy]="saving()"
        [status]="message()"
        [detail]="detail()"
        (submitted)="save($event)"
        (cancelled)="close()"
      >
        <div offerTerms class="grid min-w-0 gap-4" [formGroup]="form">
          <div class="grid gap-2">
            <label hlmLabel for="recurring-title">{{
              t()('recurringTitle')
            }}</label>
            <input
              hlmInput
              id="recurring-title"
              formControlName="title"
              maxlength="120"
              required
              autocomplete="off"
              aria-describedby="recurring-title-help"
            />
            <small
              class="text-sm text-muted-foreground"
              id="recurring-title-help"
              >{{ t()('recurringTitleHelp') }}</small
            >
          </div>
          <div class="grid gap-2">
            <label hlmLabel for="recurring-interval">{{
              t()('recurringInterval')
            }}</label>
            <hlm-native-select
              formControlName="interval"
              selectId="recurring-interval"
            >
              @for (interval of intervals; track interval) {
                <option hlmNativeSelectOption [value]="interval">
                  {{ t()(everyLabels[interval]) }}
                </option>
              }
            </hlm-native-select>
          </div>
          <div class="grid gap-2">
            <label hlmLabel for="recurring-start">{{
              t()('recurringStart')
            }}</label>
            <nabs-date-field
              inputId="recurring-start"
              formControlName="startsOn"
              [required]="true"
              aria-describedby="recurring-start-help"
            />
            <small
              class="text-sm text-muted-foreground"
              id="recurring-start-help"
              >{{
                t()(fixed() ? 'recurringFixed' : 'recurringStartHelp')
              }}</small
            >
          </div>
          <div class="grid gap-2">
            <label hlmLabel for="recurring-end">{{
              t()('recurringEnd')
            }}</label>
            <nabs-date-field
              inputId="recurring-end"
              formControlName="endsOn"
              aria-describedby="recurring-end-help"
            />
            <small
              class="text-sm text-muted-foreground"
              id="recurring-end-help"
              >{{ t()('recurringEndHelp') }}</small
            >
          </div>
        </div>
      </nabs-quotation-offer-form>
    }
  `,
})
export class RecurringInvoiceEdit {
  protected readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  readonly t = inject(Preferences).t;
  /** Absent for a new one. */
  protected readonly id =
    inject(ActivatedRoute).snapshot.paramMap.get('recurringId');
  protected readonly intervals = recurringIntervals;
  protected readonly everyLabels = {
    month: 'recurringEvery_month',
    quarter: 'recurringEvery_quarter',
    year: 'recurringEvery_year',
  } as const satisfies Record<RecurringInterval, Message>;
  protected readonly canBill = computed(
    () =>
      this.api.freshCredential() &&
      canBillServices(this.api.grant()?.permissions ?? []),
  );
  private readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  protected readonly crumbs = computed((): readonly Crumb[] => {
    const saved = this.saved();
    return [
      { label: 'recurringInvoices', route: recurringInvoicesRoute },
      ...(saved
        ? [
            {
              text: saved.title,
              route: [recurringInvoicesRoute, saved.id],
              queryParams: this.scopeQuery() ?? undefined,
            },
          ]
        : []),
    ];
  });
  private readonly editor = viewChild(QuotationOfferForm);
  protected readonly saved = signal<RecurringInvoice | null>(null);
  protected readonly offer = computed(() => {
    const saved = this.saved();
    return saved && editableOffer(saved);
  });
  /** Its first invoice settled when the periods begin. */
  protected readonly fixed = computed(
    () => (this.saved()?.billedPeriods ?? 0) > 0,
  );
  protected readonly notice = signal<Message>('busy');
  protected readonly form = new FormGroup({
    title: field(),
    interval: field('month') as FormControl<RecurringInterval>,
    startsOn: field(new Date().toLocaleDateString('sv')),
    endsOn: field(),
  });
  private readonly changes = toSignal(this.form.valueChanges);
  readonly saving = signal(false);
  protected readonly message = signal<Message | null>(null);
  private readonly refusal = signal<Refusal | null>(null);
  protected readonly detail = computed(() =>
    refusalText(this.t(), this.refusal()),
  );
  // The same entries reuse their ID, so a lost answer is recovered.
  private command?: { key: string; id: string };
  private done = false;
  private lifetime = new AbortController();

  constructor() {
    effect((onCleanup) => {
      this.api.scopedContext();
      const controller = new AbortController();
      this.lifetime = controller;
      this.saving.set(false);
      onCleanup(() => controller.abort());
      if (this.id && this.canBill() && this.api.credentialStillCurrent())
        void this.read(this.id, controller.signal);
    });
    effect(() => {
      this.changes();
      this.message.set(null);
    });
  }

  private async read(id: string, signal: AbortSignal) {
    this.saved.set(null);
    this.notice.set('busy');
    const read = await readRecurringInvoice(
      id,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    if (read.kind !== 'ok') {
      this.notice.set(
        read.kind === 'missing'
          ? 'recurringMissing'
          : read.kind === 'denied'
            ? 'recurringReadRequired'
            : 'recurringUnavailable',
      );
      return;
    }
    const { title, interval, startsOn, endsOn } = read.value;
    this.saved.set(read.value);
    this.form.reset({ title, interval, startsOn, endsOn: endsOn ?? '' });
    if (this.fixed()) {
      this.form.controls.interval.disable();
      this.form.controls.startsOn.disable();
    }
  }

  dirty() {
    return !this.done && ((this.editor()?.dirty() ?? false) || this.form.dirty);
  }

  protected close() {
    void this.router.navigate(
      [recurringInvoicesRoute, ...(this.id ? [this.id] : [])],
      { queryParams: this.scopeQuery() },
    );
  }

  protected async save(offer: QuotationOfferInput) {
    if (
      this.saving() ||
      this.form.invalid ||
      !this.canBill() ||
      !this.api.credentialStillCurrent()
    )
      return;
    const { title, interval, startsOn, endsOn } = this.form.getRawValue();
    this.refusal.set(null);
    if (endsOn && endsOn < startsOn) {
      this.message.set('recurringDates');
      return;
    }
    const terms = {
      title: title.trim(),
      interval,
      startsOn,
      endsOn: endsOn || null,
    };
    const key = JSON.stringify([terms, offer]);
    if (this.command?.key !== key)
      this.command = { key, id: crypto.randomUUID() };
    const { signal } = this.lifetime;
    const headers = this.api.requestHeaders();
    const saved = this.saved();
    this.saving.set(true);
    this.message.set('busy');
    const result = saved
      ? await changeRecurringInvoice(saved, terms, offer, headers, signal)
      : await createRecurringInvoice(
          this.command.id,
          terms,
          offer,
          headers,
          signal,
        );
    if (signal.aborted) return;
    this.saving.set(false);
    if (result.kind !== 'ok') {
      this.message.set(failures[result.kind]);
      this.refusal.set(result.refusal ?? null);
      return;
    }
    this.done = true;
    toast.success(
      this.t()('recurringSaved').replace('{title}', result.value.title),
    );
    void this.router.navigate([recurringInvoicesRoute, result.value.id], {
      queryParams: this.scopeQuery(),
    });
  }
}
