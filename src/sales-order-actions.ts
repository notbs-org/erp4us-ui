import { HlmLabel } from '@spartan-ng/helm/label';
import { DateField } from './date-field';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { ActionIcon } from './action-icon';
import { RequiredFields } from './required-fields';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import {
  FormArray,
  FormControl,
  FormGroup,
  FormRecord,
  ReactiveFormsModule,
} from '@angular/forms';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { refusalText, type Refusal } from './refusal';
import { Lookup, type LookupHit, type LookupSearch } from './lookup';
import { Preferences } from './preferences';
import {
  cancelSalesOrder,
  changeSalesOrder,
  salesOrderCancelGrant,
  salesOrderChangeGrant,
  type OrderChange,
  type OrderCommandResult,
  type OrderLineChange,
} from './sales-order-command-api';
import { isLineQuantity, maxSalesOrderLines, type LineUnit } from './sales-api';
import {
  canonicalPercent,
  canonicalUnitPrice,
  findSellableArticle,
  isQuotationSku,
  suggestArticles,
  type QuotationLineInput,
} from './sales-quotation-api';
import { Feedback } from './ui';
import { shownDecimal, typedDecimal } from './typed-number';

export type ActionOrder = {
  id: string;
  revision: number;
  status: 'draft' | 'confirmed';
  pricesIncludeVat: boolean;
  deliveryDate: string | null;
  lines: {
    id: string;
    sku: string;
    offeredVersion: string | null;
    name: string | null;
    pieces: string;
    // Hours or flat rates of a service line, else whole EA.
    unit: LineUnit;
  }[];
};

const quantityLabels: Record<LineUnit, Message> = {
  EA: 'planningPieces',
  H: 'serviceHours',
  LS: 'quotationSellFlat',
};

const failures = {
  denied: 'salesOrderCommandDenied',
  missing: 'salesOrderMissing',
  stale: 'salesOrderCommandStale',
  refused: 'salesOrderCommandRefused',
  invalid: 'salesOrderCommandInvalid',
  unavailable: 'salesOrderCommandUnknown',
} as const satisfies Record<
  Exclude<OrderCommandResult['kind'], 'saved'>,
  Message
>;
const piecesPattern = /^(?:[1-9]\d{0,2}|1000)$/;
const newLine = () =>
  new FormGroup({
    product: new FormControl('', { nonNullable: true }),
    // A service is sold by the hour or as a flat rate.
    unit: new FormControl<LineUnit>('EA', { nonNullable: true }),
    pieces: new FormControl('', { nonNullable: true }),
    price: new FormControl('', { nonNullable: true }),
    discount: new FormControl('', { nonNullable: true }),
  });
const maxReason = 500;
// Marks the field until its next input; returns whether it is right.
const checked = (control: FormControl<string>, right: boolean) => {
  control.setErrors(right ? null : { wrong: true });
  control.markAsTouched();
  return right;
};

// Change (delivery date, quantities, removed lines) or cancel a draft or
// confirmed order. Sales decides whether the order may still change; the
// page reads the order again after every saved command.
@Component({
  selector: 'nabs-sales-order-actions',
  imports: [
    HlmLabel,
    DateField,
    HlmCheckbox,
    RequiredFields,
    ActionIcon,
    HlmTextareaImports,
    HlmInputImports,
    HlmButtonImports,
    Feedback,
    Lookup,
    ReactiveFormsModule,
  ],
  template: `
    @if (mode() === 'change') {
      <form
        id="sales-order-change"
        class="command"
        aria-labelledby="sales-order-change-title"
        (submit)="$event.preventDefault(); saveChange()"
      >
        <h3 id="sales-order-change-title">{{ t()('salesOrderChange') }}</h3>
        <p id="sales-order-change-help">{{ t()('salesOrderChangeHelp') }}</p>
        <label hlmLabel class="block">
          {{ t()('salesDeliveryDate') }}
          <nabs-date-field
            class="mt-1"
            [formControl]="deliveryDate"
            [min]="today()"
          />
        </label>
        <fieldset>
          <legend>{{ t()('salesOrderLines') }}</legend>
          @for (line of order().lines; track line.id; let i = $index) {
            @let version = line.offeredVersion ? ' ' + line.offeredVersion : '';
            <div class="line">
              <label hlmLabel class="block">
                {{ line.name ?? line.sku }}
                <span class="font-mono text-muted-foreground">{{
                  line.sku + version
                }}</span>
                <input
                  class="mt-1"
                  hlmInput
                  [attr.inputmode]="line.unit === 'H' ? 'decimal' : 'numeric'"
                  autocomplete="off"
                  maxlength="7"
                  [formControl]="quantities.controls[line.id]"
                  [attr.aria-label]="
                    t()(quantityLabels[line.unit]) +
                    ' · ' +
                    (line.name ?? line.sku) +
                    version
                  "
                />
              </label>
              @if (order().lines.length > 1) {
                <label hlmLabel class="remove leading-normal">
                  <hlm-checkbox [formControl]="removed.controls[line.id]" />
                  {{ t()('salesOrderRemoveLine') }}
                </label>
              }
            </div>
          }
          @for (added of added.controls; track added; let i = $index) {
            @let id = 'sales-order-new-line-' + i;
            <fieldset class="new-line" [formGroup]="added">
              <legend>{{ t()('salesOrderNewLine') }} {{ i + 1 }}</legend>
              <label
                hlmLabel
                class="mt-3 mb-1 first:mt-0"
                [for]="id + '-product'"
                >{{ t()('planningProduct') }}</label
              >
              <nabs-lookup
                [inputId]="id + '-product'"
                [placeholder]="t()('calcArticleSearch')"
                [search]="articles"
                [empty]="t()('calcArticleNone')"
                [disabled]="busy()"
                (valueChange)="choose(added, $event)"
              />
              <label
                hlmLabel
                class="mt-3 mb-1 first:mt-0"
                [for]="id + '-pieces'"
                >{{ t()(quantityLabels[added.controls.unit.value]) }}</label
              >
              <input
                hlmInput
                [id]="id + '-pieces'"
                formControlName="pieces"
                inputmode="decimal"
                autocomplete="off"
              />
              <label
                hlmLabel
                class="mt-3 mb-1 first:mt-0"
                [for]="id + '-price'"
                >{{
                  t()(
                    order().pricesIncludeVat
                      ? 'quotationUnitPriceInputGross'
                      : 'quotationUnitPriceInput'
                  )
                }}</label
              >
              <input
                hlmInput
                [id]="id + '-price'"
                formControlName="price"
                inputmode="decimal"
                autocomplete="off"
                aria-describedby="sales-order-new-line-help"
              />
              <label
                hlmLabel
                class="mt-3 mb-1 first:mt-0"
                [for]="id + '-discount'"
                >{{ t()('quotationLineDiscountInput') }}</label
              >
              <input
                hlmInput
                [id]="id + '-discount'"
                formControlName="discount"
                inputmode="decimal"
                autocomplete="off"
              />
              <button
                hlmBtn
                variant="outline"
                type="button"
                [disabled]="busy()"
                (click)="removeNew(i)"
                [attr.aria-label]="
                  t()('quotationRemoveLine') +
                  ' · ' +
                  t()('salesOrderNewLine') +
                  ' ' +
                  (i + 1)
                "
              >
                <nabs-action-icon action="remove" />
                {{ t()('quotationRemoveLine') }}
              </button>
            </fieldset>
          }
          @if (canAddLines()) {
            <small id="sales-order-new-line-help">{{
              t()('salesOrderNewLineHelp')
            }}</small>
            <button
              hlmBtn
              variant="outline"
              type="button"
              [disabled]="
                busy() || order().lines.length + added.length >= maxLines
              "
              (click)="addNew()"
            >
              <nabs-action-icon action="create" />
              {{ t()('quotationAddLine') }}
            </button>
          }
        </fieldset>
        <div class="flex flex-wrap gap-2">
          <button
            hlmBtn
            type="submit"
            aria-describedby="sales-order-change-help"
            [disabled]="busy()"
          >
            <nabs-action-icon action="save" />
            {{ t()('salesOrderSaveChange') }}
          </button>
          <button
            hlmBtn
            variant="outline"
            type="button"
            [disabled]="busy()"
            (click)="leaveChange()"
          >
            <nabs-action-icon action="cancel" />
            {{ t()('cancel') }}
          </button>
        </div>
      </form>
    }
    @if (mode() === 'cancel') {
      <form
        id="sales-order-cancel"
        class="command"
        aria-labelledby="sales-order-cancel-title"
        (submit)="$event.preventDefault(); cancel()"
      >
        <h3 id="sales-order-cancel-title">{{ t()('salesOrderCancel') }}</h3>
        <p id="sales-order-cancel-help">{{ t()('salesOrderCancelHelp') }}</p>
        <label hlmLabel class="block">
          {{ t()('salesCancellationReason') }}
          <textarea
            class="mt-1"
            hlmTextarea
            rows="3"
            [maxlength]="maxReason"
            [formControl]="reason"
          ></textarea>
        </label>
        <div class="flex flex-wrap gap-2">
          <button
            hlmBtn
            variant="destructive"
            type="submit"
            aria-describedby="sales-order-cancel-help"
            [disabled]="busy()"
          >
            <nabs-action-icon action="stop" />
            {{ t()('salesOrderConfirmCancel') }}
          </button>
          <button
            hlmBtn
            variant="outline"
            type="button"
            [disabled]="busy()"
            (click)="open('cancel')"
          >
            <nabs-action-icon action="back" /> {{ t()('salesKeepOrder') }}
          </button>
        </div>
      </form>
    }
    <nabs-feedback
      [tone]="message() === 'busy' ? 'neutral' : 'error'"
      [message]="notice()"
    />
    @if (message() === 'salesOrderCommandStale') {
      <button hlmBtn variant="outline" type="button" (click)="saved.emit()">
        <nabs-action-icon action="retry" />
        {{ t()('salesRetryOrder') }}
      </button>
    }
  `,
  styles: `
    .command {
      display: grid;
      gap: var(--space-2);
      justify-items: start;
      margin-block-start: var(--space-3);
    }
    .command label {
      display: grid;
      gap: var(--space-1);
    }
    fieldset {
      display: grid;
      gap: var(--space-2);
      border: 1px solid var(--edge);
      border-radius: var(--radius-sm);
      padding: var(--space-2) var(--space-3);
    }
    .line {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: var(--space-3);
    }
    .line .remove {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }
    textarea {
      inline-size: min(100%, 40rem);
    }
  `,
})
export class SalesOrderActions {
  protected readonly quantityLabels = quantityLabels;
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  private readonly german = inject(Preferences).german;
  readonly order = input.required<ActionOrder>();
  /** A command was saved, or the order is stale: read it again. */
  readonly saved = output();
  protected readonly maxReason = maxReason;
  protected readonly maxLines = maxSalesOrderLines;
  protected readonly canAddLines = this.api.canSearchArticles;
  protected readonly added = new FormArray<ReturnType<typeof newLine>>([]);
  private readonly permissions = computed(
    () => this.api.grant()?.permissions ?? [],
  );
  readonly canChange = computed(() =>
    this.permissions().includes(salesOrderChangeGrant),
  );
  readonly canCancel = computed(() =>
    this.permissions().includes(salesOrderCancelGrant),
  );
  readonly mode = signal<'change' | 'cancel' | null>(null);
  protected readonly message = signal<Message | null>(null);
  // Why Sales refused the last command; a new message clears it.
  private readonly refusal = linkedSignal<Message | null, Refusal | null>({
    source: this.message,
    computation: () => null,
  });
  // The lines the message is about; a new message clears them.
  private readonly wrongLines = linkedSignal<Message | null, string>({
    source: this.message,
    computation: () => '',
  });
  protected readonly notice = computed(() => {
    const message = this.message();
    return message
      ? this.wrongLines() +
          (refusalText(this.t(), this.refusal()) ?? this.t()(message))
      : '';
  });
  readonly busy = computed(() => this.message() === 'busy');
  protected readonly deliveryDate = new FormControl('', { nonNullable: true });
  protected readonly quantities = new FormRecord<FormControl<string>>({});
  protected readonly removed = new FormRecord<FormControl<boolean>>({});
  protected readonly reason = new FormControl('', { nonNullable: true });
  // The local calendar date; Sales checks "not in the past" itself.
  protected readonly today = signal(
    new Date().toLocaleDateString('sv-SE'),
  ).asReadonly();
  private lifetime = new AbortController();
  // Reused for a retry of the same command at the same revision.
  private retry: { key: string; id: string } | null = null;

  constructor() {
    effect(() => {
      const order = this.order();
      this.api.scopedContext();
      untracked(() => {
        this.lifetime.abort();
        this.lifetime = new AbortController();
        this.retry = null;
        this.mode.set(null);
        this.message.set(null);
        this.reset(order);
      });
    });
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  private reset(order: ActionOrder) {
    this.deliveryDate.setValue(order.deliveryDate ?? '');
    for (const name of Object.keys(this.quantities.controls)) {
      this.quantities.removeControl(name);
      this.removed.removeControl(name);
    }
    for (const line of order.lines) {
      this.quantities.addControl(
        line.id,
        new FormControl(shownDecimal(line.pieces, this.german()), {
          nonNullable: true,
        }),
      );
      this.removed.addControl(
        line.id,
        new FormControl(false, { nonNullable: true }),
      );
    }
    this.reason.setValue('');
    this.added.clear();
  }

  protected addNew() {
    if (this.order().lines.length + this.added.length >= maxSalesOrderLines)
      return;
    this.added.push(newLine());
  }

  protected readonly articles: LookupSearch<string> = async (text, signal) => {
    const found = await suggestArticles(
      text,
      this.api.requestHeaders(),
      signal,
    );
    return found.kind === 'found'
      ? found.articles.map(({ sku, name }) => ({
          key: sku,
          label: sku,
          detail: name,
          value: sku,
        }))
      : {
          note: this.t()(
            found.kind === 'denied'
              ? 'quotationArticleDenied'
              : 'quotationArticleUnavailable',
          ),
        };
  };

  protected async choose(
    line: ReturnType<typeof newLine>,
    hit: LookupHit<string> | null,
  ) {
    line.controls.product.setValue(hit?.value ?? '');
    line.controls.unit.setValue('EA');
    if (!hit) return;
    const read = await findSellableArticle(
      hit.value,
      this.api.requestHeaders(),
      this.lifetime.signal,
    );
    if (read.kind !== 'found' || line.controls.product.value !== hit.value)
      return;
    line.controls.unit.setValue(
      read.article.price?.unit ?? (read.article.service ? 'H' : 'EA'),
    );
  }

  protected removeNew(index: number) {
    this.added.removeAt(index);
  }

  private newLines(): QuotationLineInput[] | null {
    const lines: QuotationLineInput[] = [];
    let right = true;
    for (const { controls } of this.added.controls) {
      const sku = controls.product.value;
      const unit = controls.unit.value;
      const pieces =
        typedDecimal(
          controls.pieces.value,
          this.german(),
          unit === 'H' ? 2 : 0,
        ) ?? '';
      const priceText = controls.price.value.trim();
      const discountText = controls.discount.value.trim();
      const price = priceText
        ? canonicalUnitPrice(priceText, this.german())
        : null;
      const discount = discountText
        ? canonicalPercent(discountText, this.german())
        : null;
      const fields = [
        isQuotationSku(sku),
        checked(controls.pieces, isLineQuantity(pieces, unit)),
        checked(controls.price, !priceText || price !== null),
        checked(controls.discount, !discountText || discount !== null),
      ];
      if (fields.includes(false)) right = false;
      lines.push({
        sku,
        quantity: { value: pieces, unit },
        ...(price !== null
          ? {
              unit_price: {
                amount: price,
                currency: 'EUR' as const,
                per: { value: '1' as const, unit },
              },
            }
          : {}),
        ...(discount !== null ? { discount_percent: discount } : {}),
      });
    }
    return right ? lines : null;
  }

  open(mode: 'change' | 'cancel') {
    this.mode.update((current) => (current === mode ? null : mode));
    this.message.set(null);
  }

  protected leaveChange() {
    this.reset(this.order());
    this.open('change');
    document
      .querySelector<HTMLElement>('[aria-controls="sales-order-change"]')
      ?.focus();
  }

  private commandId(key: string) {
    if (this.retry?.key !== key) this.retry = { key, id: crypto.randomUUID() };
    return this.retry.id;
  }

  protected async saveChange() {
    // The field says itself what it cannot read.
    if (this.busy() || this.deliveryDate.invalid) return;
    const order = this.order();
    const date = this.deliveryDate.value;
    const removed = this.removed.getRawValue();
    const quantities = this.quantities.getRawValue();
    const kept = order.lines
      .filter((line) => !removed[line.id])
      .map((line) => ({
        id: line.id,
        name: line.name ?? line.sku,
        pieces:
          typedDecimal(
            quantities[line.id] ?? '',
            this.german(),
            line.unit === 'H' ? 2 : 0,
          ) ?? '',
        unit: line.unit,
      }));
    const added = this.newLines();
    if (!added) {
      this.message.set('salesOrderNewLineInvalid');
      return;
    }
    const linesChanged =
      added.length > 0 ||
      kept.length !== order.lines.length ||
      kept.some(
        (line) =>
          line.pieces !==
          order.lines.find((saved) => saved.id === line.id)?.pieces,
      );
    // Sales takes the whole line set, so every kept line must be in range
    // once lines are sent; a date-only change leaves the lines untouched.
    const count = kept.length + added.length;
    const wrong = kept.filter(
      (line) =>
        !checked(
          this.quantities.controls[line.id],
          !linesChanged ||
            (line.unit === 'EA'
              ? piecesPattern.test(line.pieces)
              : isLineQuantity(line.pieces, line.unit)),
        ),
    );
    if (
      wrong.length ||
      (linesChanged && (count === 0 || count > maxSalesOrderLines)) ||
      (date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(date))
    ) {
      this.message.set('salesOrderChangeInvalid');
      this.wrongLines.set(
        wrong.length ? wrong.map(({ name }) => name).join(', ') + ': ' : '',
      );
      return;
    }
    const change: OrderChange = {
      ...(date && date !== order.deliveryDate ? { deliveryDate: date } : {}),
      ...(linesChanged
        ? { lines: [...kept, ...added] as OrderLineChange[] }
        : {}),
    };
    if (!change.deliveryDate && !change.lines) {
      this.message.set('salesOrderChangeNothing');
      return;
    }
    const id = this.commandId(
      JSON.stringify(['change', order.id, order.revision, change]),
    );
    await this.send(() =>
      changeSalesOrder(
        order,
        id,
        change,
        this.api.requestHeaders(),
        this.lifetime.signal,
      ),
    );
  }

  protected async cancel() {
    if (this.busy()) return;
    const order = this.order();
    const reason = this.reason.value.trim();
    if (!reason || reason.length > maxReason) {
      this.message.set('salesOrderCancelReasonRequired');
      return;
    }
    const id = this.commandId(
      JSON.stringify(['cancel', order.id, order.revision, reason]),
    );
    await this.send(() =>
      cancelSalesOrder(
        order,
        id,
        reason,
        this.api.requestHeaders(),
        this.lifetime.signal,
      ),
    );
  }

  private async send(command: () => Promise<OrderCommandResult>) {
    const signal = this.lifetime.signal;
    this.message.set('busy');
    const result = await command();
    if (signal.aborted) return;
    if (result.kind === 'saved') {
      this.retry = null;
      this.message.set(null);
      this.mode.set(null);
      this.saved.emit();
      return;
    }
    // A stale or refused command is final for this revision.
    if (result.kind !== 'unavailable') this.retry = null;
    this.message.set(failures[result.kind]);
    this.refusal.set(result.refusal ?? null);
  }
}
