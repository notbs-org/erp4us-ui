import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import type { OwnerFailure, OwnerWrite } from './owner-client';
import { Preferences } from './preferences';
import { refusalText, type Refusal } from './refusal';
import { RequiredFields } from './required-fields';
import { isLineQuantity } from './sales-api';
import {
  creditInvoice,
  exceeds,
  paymentAmount,
  previewCredit,
  readInvoiceCredits,
  type CreditableLine,
  type CreditInput,
  type CreditLineInput,
  type Invoice,
  type InvoiceCredit,
  type InvoiceTotals,
} from './sales-invoice-api';
import { taxText } from './tax-text';
import { typedDecimal } from './typed-number';
import { Feedback } from './ui';
import { Values } from './values';

type Entry = { quantity: string; amount: string };
type Notice = { key: Message; refusal?: Refusal | null };
const nothing: Entry = { quantity: '', amount: '' };
const failures = {
  denied: 'invoiceCreditDenied',
  missing: 'invoiceMissing',
  conflict: 'refusalSalesCreditConflict',
  invalid: 'refusalSalesCreditInvalid',
  unknown: 'invoiceCreditUnknown',
} as const satisfies Record<OwnerFailure<OwnerWrite<unknown>>, Message>;

/** Credits a part of an issued invoice: per line a quantity or an amount.
 * Sales says what is left of each line and what the credit note comes to. */
@Component({
  selector: 'nabs-invoice-credit-dialog',
  imports: [
    ActionIcon,
    Feedback,
    HlmButton,
    HlmDialogImports,
    HlmInput,
    HlmLabel,
    ReactiveFormsModule,
    RequiredFields,
  ],
  template: `
    <hlm-dialog (closed)="lines.set(null)">
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>{{ t()('invoiceCreditStart') }}</h2>
          <p hlmDialogDescription>{{ t()('invoiceCreditHelp') }}</p>
        </hlm-dialog-header>
        <form
          id="invoice-credit-form"
          class="grid gap-4"
          (submit)="$event.preventDefault(); submit()"
        >
          @if (open(); as rows) {
            @if (rows.length) {
              <fieldset
                class="m-0 grid gap-3 border-0 p-0"
                aria-describedby="invoice-credit-lines-help"
              >
                <legend class="text-sm font-medium">
                  {{ t()('invoiceCreditLines') }}
                </legend>
                <p
                  class="m-0 text-sm text-muted-foreground"
                  id="invoice-credit-lines-help"
                >
                  {{ t()('invoiceCreditLinesHelp') }}
                </p>
                @for (line of rows; track line.lineId) {
                  @let entry = entryOf(line.lineId);
                  @let id = 'invoice-credit-' + line.lineId;
                  @let wrong = parsed().wrong.has(line.lineId);
                  <div
                    class="grid gap-2 border-t pt-3"
                    role="group"
                    [attr.aria-labelledby]="id"
                    [attr.aria-describedby]="id + '-left'"
                  >
                    <p class="m-0 [overflow-wrap:anywhere]" [id]="id">
                      {{ line.name }}
                    </p>
                    <div class="grid grid-cols-2 items-end gap-3">
                      @if (countable(line); as whole) {
                        <div class="grid gap-1.5">
                          <label hlmLabel [for]="id + '-quantity'">{{
                            t()('invoiceCreditQuantity')
                          }}</label>
                          <input
                            hlmInput
                            #quantity
                            inputmode="decimal"
                            autocomplete="off"
                            maxlength="8"
                            [id]="id + '-quantity'"
                            [attr.aria-invalid]="wrong || null"
                            [disabled]="busy() || !!entry.amount.trim()"
                            [value]="entry.quantity"
                            (input)="
                              enter(line.lineId, { quantity: quantity.value })
                            "
                          />
                        </div>
                      }
                      <div class="grid gap-1.5">
                        <label hlmLabel [for]="id + '-amount'">{{
                          t()(
                            invoice().pricesIncludeVat
                              ? 'invoiceCreditAmountGross'
                              : 'invoiceCreditAmount'
                          )
                        }}</label>
                        <input
                          hlmInput
                          #amount
                          inputmode="decimal"
                          autocomplete="off"
                          maxlength="20"
                          [id]="id + '-amount'"
                          [attr.aria-invalid]="wrong || null"
                          [disabled]="busy() || !!entry.quantity.trim()"
                          [value]="entry.amount"
                          (input)="enter(line.lineId, { amount: amount.value })"
                        />
                      </div>
                    </div>
                    <small
                      [id]="id + '-left'"
                      [class]="
                        wrong ? 'text-destructive' : 'text-muted-foreground'
                      "
                      >{{ leftText(line, wrong) }}</small
                    >
                  </div>
                }
              </fieldset>
              <div class="grid gap-1.5">
                <label hlmLabel for="invoice-credit-reason">{{
                  t()('invoiceCancelReason')
                }}</label>
                <input
                  hlmInput
                  id="invoice-credit-reason"
                  autocomplete="off"
                  maxlength="140"
                  aria-describedby="invoice-credit-reason-hint"
                  required
                  [formControl]="reason"
                />
                <small
                  id="invoice-credit-reason-hint"
                  class="text-muted-foreground"
                  >{{ t()('invoiceCreditReasonHint') }}</small
                >
              </div>
              <div id="invoice-credit-total" aria-live="polite">
                @if (preview(); as total) {
                  <dl
                    class="m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 rounded-md border p-3 [&_dd]:text-end [&_dd]:tabular-nums"
                  >
                    <dt class="font-semibold">
                      {{ t()('invoiceCreditTotal') }}
                    </dt>
                    <dd class="font-semibold">
                      {{ format().money(total.total) }}
                    </dd>
                    @for (tax of total.taxes; track tax.percent + tax.taxCase) {
                      <dt class="text-sm text-muted-foreground">
                        {{ taxLine(tax) }}
                      </dt>
                      <dd class="text-sm text-muted-foreground">
                        {{ format().money(tax.amount) }}
                      </dd>
                    }
                  </dl>
                }
              </div>
            } @else {
              <p class="m-0">{{ t()('invoiceCreditNoneLeft') }}</p>
            }
          }
          <nabs-feedback
            [tone]="notice()?.key === 'busy' ? 'neutral' : 'error'"
            [message]="noticeText()"
          />
        </form>
        <hlm-dialog-footer>
          <button
            hlmBtn
            variant="outline"
            type="button"
            [disabled]="busy()"
            (click)="ctx.close()"
          >
            <nabs-action-icon action="cancel" />
            {{ t()('cancel') }}
          </button>
          @if (open()?.length) {
            <button
              hlmBtn
              type="submit"
              form="invoice-credit-form"
              aria-describedby="invoice-credit-total"
              [disabled]="busy()"
            >
              <nabs-action-icon action="confirm" />
              {{ t()('invoiceCreditConfirm') }}
            </button>
          }
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class InvoiceCreditDialog {
  readonly invoice = input.required<Invoice>();
  readonly credited = output<InvoiceCredit>();
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly format = inject(Values).format;
  private readonly dialog = viewChild.required(HlmDialog);
  /** What Sales says is left; null while it is read or the dialog closed. */
  protected readonly lines = signal<CreditableLine[] | null>(null);
  protected readonly open = computed(
    () => this.lines()?.filter(({ amount }) => amount !== '0.00') ?? null,
  );
  private readonly entries = signal<Readonly<Record<string, Entry>>>({});
  protected readonly reason = new FormControl('', { nonNullable: true });
  protected readonly busy = signal(false);
  protected readonly notice = signal<Notice | null>(null);
  protected readonly noticeText = computed(() => {
    const notice = this.notice();
    return notice
      ? (refusalText(this.t(), notice.refusal) ?? this.t()(notice.key))
      : '';
  });
  protected readonly preview = signal<InvoiceTotals | null>(null);
  /** What the person entered, and the lines where it cannot be. */
  protected readonly parsed = computed(() => {
    const german = this.preferences.german();
    const lines: CreditLineInput[] = [];
    const wrong = new Set<string>();
    for (const line of this.open() ?? []) {
      const { lineId } = line;
      const entry = this.entryOf(lineId);
      const whole = this.countable(line);
      if (whole && entry.quantity.trim()) {
        const quantity = typedDecimal(
          entry.quantity,
          german,
          whole.unit === 'H' ? 2 : 0,
        );
        if (
          quantity &&
          isLineQuantity(quantity, whole.unit) &&
          Number(quantity) <= Number(whole.value)
        )
          lines.push({ lineId, quantity, unit: whole.unit });
        else wrong.add(lineId);
      } else if (entry.amount.trim()) {
        const amount = paymentAmount(entry.amount, german);
        if (amount && !exceeds(amount, line.amount))
          lines.push({ lineId, amount });
        else wrong.add(lineId);
      }
    }
    return { lines, wrong };
  });
  private lifetime = new AbortController();
  private command: { key: string; id: string } | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
    effect((onCleanup) => {
      const { lines, wrong } = this.parsed();
      const { id } = this.invoice();
      this.preview.set(null);
      if (!lines.length || wrong.size) return;
      const controller = new AbortController();
      const timer = setTimeout(async () => {
        // The reason may follow; the amounts do not depend on it.
        const read = await previewCredit(
          id,
          { reason: '-', lines },
          this.api.requestHeaders(),
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (read.kind === 'ok') this.preview.set(read.value);
        else this.fail(read);
      }, 250);
      onCleanup(() => {
        clearTimeout(timer);
        controller.abort();
      });
    });
  }

  private fail(result: Exclude<OwnerWrite<unknown>, { kind: 'ok' }>) {
    this.notice.set({ key: failures[result.kind], refusal: result.refusal });
  }

  async start() {
    this.lifetime.abort();
    this.lifetime = new AbortController();
    const { signal } = this.lifetime;
    this.entries.set({});
    this.reason.setValue('');
    this.lines.set(null);
    this.busy.set(false);
    this.command = null;
    this.notice.set({ key: 'busy' });
    this.dialog().open();
    const read = await readInvoiceCredits(
      this.invoice().id,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.notice.set(
      read.kind === 'ok'
        ? null
        : {
            key:
              read.kind === 'denied'
                ? 'invoiceReadRequired'
                : 'invoiceCreditUnavailable',
          },
    );
    if (read.kind === 'ok') this.lines.set(read.value.creditable);
  }

  protected entryOf(lineId: string) {
    return this.entries()[lineId] ?? nothing;
  }

  protected enter(lineId: string, entry: Partial<Entry>) {
    this.notice.set(null);
    this.entries.update((all) => ({
      ...all,
      [lineId]: { ...(all[lineId] ?? nothing), ...entry },
    }));
  }

  /** Of one flat rate only an amount makes sense. */
  protected countable({ quantity }: CreditableLine) {
    return quantity?.unit === 'LS' && quantity.value === '1' ? null : quantity;
  }

  protected leftText(line: CreditableLine, wrong: boolean) {
    const format = this.format();
    const whole = this.countable(line);
    const left = format.money(line.amount);
    const typed = this.entryOf(line.lineId).quantity.trim();
    const quantity = whole && format.quantity(whole.value, whole.unit);
    return wrong
      ? this.t()('invoiceCreditTooMuch').replace(
          '{left}',
          typed && quantity ? quantity : left,
        )
      : this.t()('invoiceCreditLeft').replace(
          '{left}',
          quantity ? `${quantity} · ${left}` : left,
        );
  }

  protected taxLine(tax: InvoiceTotals['taxes'][number]) {
    return taxText(this.t(), this.format(), tax, true);
  }

  protected async submit() {
    const { lines, wrong } = this.parsed();
    if (this.busy() || wrong.size) return;
    if (!lines.length) {
      this.notice.set({ key: 'invoiceCreditNothing' });
      return;
    }
    const reason = this.reason.value.trim();
    // An empty reason is marked and counted by the form.
    if (!reason) return;
    const input: CreditInput = { reason, lines };
    // The same credit note reuses its command; a lost answer replays.
    const key = JSON.stringify([this.invoice().id, input]);
    if (this.command?.key !== key)
      this.command = { key, id: crypto.randomUUID() };
    const { signal } = this.lifetime;
    this.busy.set(true);
    this.notice.set({ key: 'busy' });
    const result = await creditInvoice(
      this.invoice().id,
      this.command.id,
      input,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind !== 'ok') {
      if (result.kind !== 'unknown') this.command = null;
      this.fail(result);
      return;
    }
    this.command = null;
    this.notice.set(null);
    this.dialog().close();
    this.credited.emit(result.value);
  }
}
