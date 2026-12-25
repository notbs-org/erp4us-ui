import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import { Preferences } from './preferences';
import { refusalText } from './refusal';
import {
  invoiceGrants,
  readInvoiceNumbers,
  startInvoiceNumbers,
} from './sales-invoice-api';
import { typedDecimal } from './typed-number';
import { Feedback } from './ui';

/** Lets a company that comes from another system continue its invoice
 * numbers. Sales takes it until the first invoice; then nothing shows. */
@Component({
  selector: 'nabs-company-invoice-numbers',
  imports: [
    ActionIcon,
    Feedback,
    HlmButtonImports,
    HlmCardImports,
    HlmInputImports,
    HlmLabelImports,
    ReactiveFormsModule,
  ],
  template: `
    @if (changeable()) {
      <section hlmCard aria-labelledby="invoice-numbers-title">
        <div hlmCardHeader>
          <h2 hlmCardTitle id="invoice-numbers-title">
            {{ t()('invoiceNumbersTitle') }}
          </h2>
        </div>
        <form
          hlmCardContent
          class="grid justify-items-start gap-3"
          novalidate
          (submit)="$event.preventDefault(); save()"
        >
          <p class="m-0 grid w-full gap-1.5">
            <label hlmLabel for="invoice-numbers-next">{{
              t()('invoiceNumbersNext')
            }}</label>
            <input
              hlmInput
              id="invoice-numbers-next"
              class="max-w-40"
              inputmode="numeric"
              autocomplete="off"
              maxlength="10"
              aria-describedby="invoice-numbers-hint invoice-numbers-called"
              [formControl]="next"
            />
            <small id="invoice-numbers-hint" class="text-muted-foreground">{{
              t()('invoiceNumbersHint')
            }}</small>
            <small id="invoice-numbers-called" aria-live="polite">{{
              called()
            }}</small>
          </p>
          <button hlmBtn variant="outline" type="submit" [disabled]="busy()">
            <nabs-action-icon action="save" />
            {{ t()('invoiceNumbersSave') }}
          </button>
          <nabs-feedback
            [tone]="saved() ? 'success' : 'error'"
            [message]="notice()"
          />
        </form>
      </section>
    }
  `,
})
export class CompanyInvoiceNumbers {
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly changeable = signal(false);
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly notice = signal('');
  protected readonly next = new FormControl('', { nonNullable: true });
  private readonly typed = toSignal(this.next.valueChanges, {
    initialValue: '',
  });
  /** The typed number, or null while Sales would not take it. */
  private readonly number = computed(() => {
    const value = Number(
      typedDecimal(this.typed(), this.preferences.german(), 0),
    );
    return value >= 1 && value <= 99_999_999 ? value : null;
  });
  protected readonly called = computed(() => {
    const number = this.number();
    return number === null
      ? ''
      : this.t()('invoiceNumbersCalled').replace(
          '{number}',
          `INV-${String(number).padStart(8, '0')}`,
        );
  });

  constructor() {
    effect((onCleanup) => {
      this.api.scopedContext();
      const held = this.api.grant()?.permissions ?? [];
      this.changeable.set(false);
      this.notice.set('');
      if (
        !held.includes(invoiceGrants.read) ||
        !held.includes(invoiceGrants.issue) ||
        !this.api.credentialStillCurrent()
      )
        return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void readInvoiceNumbers(
        this.api.requestHeaders(),
        controller.signal,
      ).then((read) => {
        if (controller.signal.aborted || read.kind !== 'ok') return;
        this.next.setValue(String(read.value.next));
        this.changeable.set(read.value.changeable);
      });
    });
  }

  protected async save() {
    const number = this.number();
    if (this.busy()) return;
    this.saved.set(false);
    if (number === null) {
      this.notice.set(this.t()('refusalSalesNumbersInvalid'));
      return;
    }
    this.notice.set('');
    this.busy.set(true);
    const result = await startInvoiceNumbers(
      number,
      this.api.requestHeaders(),
      AbortSignal.timeout(15_000),
    );
    this.busy.set(false);
    this.saved.set(result.kind === 'ok');
    this.notice.set(
      result.kind === 'ok'
        ? this.t()('invoiceNumbersSaved')
        : (refusalText(this.t(), result.refusal) ??
            this.t()('invoiceNumbersNotSaved')),
    );
  }
}
