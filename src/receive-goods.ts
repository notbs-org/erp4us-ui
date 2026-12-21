import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import {
  orderPurchasingGrants as grants,
  receiveGoods,
  type ReceiptLine,
} from './order-purchasing-api';
import { Preferences } from './preferences';
import { refusalText, type Refusal } from './refusal';
import { RequiredFields } from './required-fields';
import {
  fullestShelf,
  readAllShelves,
  shelfGrants,
  type Shelf,
} from './shelf-api';
import { Feedback } from './ui';

type Row = ReceiptLine & {
  name: string;
  pieces: FormControl<string>;
  shelf: FormControl<string>;
  /** The proposed shelf; cancel goes back to it. */
  proposedShelf: string;
};

/**
 * Book what arrived for one purchase order: the open quantity of each line
 * is proposed, and the shelf where the article already lies. One click books
 * it; Inventory checks it and splits it onto the waiting sales orders.
 */
@Component({
  selector: 'nabs-receive-goods',
  imports: [
    ActionIcon,
    Feedback,
    HlmButtonImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmTableImports,
    ReactiveFormsModule,
    RequiredFields,
  ],
  template: `
    @if (allowed() && rows().length) {
      @if (!open()) {
        <button hlmBtn type="button" (click)="open.set(true)">
          <nabs-action-icon action="receive" />{{ t()('goodsReceiptBook') }}
        </button>
      } @else {
        <form
          class="grid gap-3"
          (submit)="$event.preventDefault(); save()"
          aria-labelledby="receive-goods-heading"
        >
          <h3 id="receive-goods-heading" class="m-0 text-base font-semibold">
            {{ t()('goodsReceiptBook') }}
          </h3>
          <p class="m-0 text-muted-foreground">
            {{ t()('goodsReceiptBookHelp') }}
          </p>
          <table hlmTable class="w-auto">
            <thead hlmTHead>
              <tr hlmTr>
                <th hlmTh scope="col">{{ t()('goodsReceiptArticle') }}</th>
                <th hlmTh scope="col" class="text-right">
                  {{ t()('goodsReceiptOpen') }}
                </th>
                <th hlmTh scope="col">{{ t()('goodsReceiptThisReceipt') }}</th>
                @if (shelves().length) {
                  <th hlmTh scope="col">{{ t()('shelfInto') }}</th>
                }
              </tr>
            </thead>
            <tbody hlmTBody>
              @for (row of rows(); track row.lineId) {
                <tr hlmTr>
                  <td hlmTd>
                    <bdi class="block font-medium">{{ row.name }}</bdi>
                    <bdi class="font-mono text-xs text-muted-foreground">{{
                      row.sku
                    }}</bdi>
                  </td>
                  <td hlmTd class="text-right tabular-nums">
                    {{ format(row.open) }}
                  </td>
                  <td hlmTd>
                    <input
                      hlmInput
                      class="w-24"
                      inputmode="numeric"
                      autocomplete="off"
                      [attr.aria-label]="
                        t()('goodsReceiptBookQuantity').replace(
                          '{line}',
                          row.name
                        )
                      "
                      [formControl]="row.pieces"
                    />
                  </td>
                  @if (shelves().length) {
                    <td hlmTd>
                      <label
                        class="sr-only"
                        [for]="'receive-goods-shelf-' + row.lineId"
                        >{{
                          t()('shelfLineInto').replace('{line}', row.name)
                        }}</label
                      >
                      <hlm-native-select
                        class="min-w-0 max-w-full"
                        [selectId]="'receive-goods-shelf-' + row.lineId"
                        [formControl]="row.shelf"
                      >
                        <option hlmNativeSelectOption value="">
                          {{ t()('shelfUnnamed') }}
                        </option>
                        @for (shelf of shelves(); track shelf.id) {
                          <option hlmNativeSelectOption [value]="shelf.id">
                            {{ shelf.code }} · {{ shelf.name }}
                          </option>
                        }
                      </hlm-native-select>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
          <div class="flex flex-wrap gap-2">
            <button hlmBtn type="submit" [disabled]="busy()">
              <nabs-action-icon action="receive" />{{
                t()('goodsReceiptBookSave')
              }}
            </button>
            <button
              hlmBtn
              variant="outline"
              type="button"
              [disabled]="busy()"
              (click)="cancel()"
            >
              <nabs-action-icon action="cancel" />{{ t()('cancel') }}
            </button>
          </div>
        </form>
      }
      @if (message(); as notice) {
        <nabs-feedback tone="error" [message]="refusal() ?? t()(notice)" />
      }
    }
  `,
})
export class ReceiveGoods {
  readonly orderId = input.required<string>();
  /** Inventory's expected lines; only open ones are offered. */
  readonly lines = input.required<ReceiptLine[]>();
  /** Article names from the purchase order, by line. */
  readonly names = input<ReadonlyMap<string, string>>(new Map());
  readonly received = output<string>();
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  private readonly locale = inject(Preferences).locale;
  protected readonly allowed = computed(() =>
    (this.api.grant()?.permissions ?? []).includes(grants.receive),
  );
  private readonly canSeeShelves = computed(() =>
    (this.api.grant()?.permissions ?? []).includes(shelfGrants.shelves),
  );
  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly shelves = signal<Shelf[]>([]);
  protected readonly rows = signal<Row[]>([]);
  protected readonly message = signal<Message | null>(null);
  private readonly refused = signal<Refusal | null>(null);
  protected readonly refusal = computed(() =>
    refusalText(this.t(), this.refused()),
  );
  private lifetime = new AbortController();
  // Reused only to repeat the same receipt after a lost answer.
  private retry: { key: string; id: string } | null = null;

  constructor() {
    effect(() => {
      const lines = this.lines();
      const names = this.names();
      const shelves = this.canSeeShelves();
      this.api.scopedContext();
      untracked(() => {
        this.lifetime.abort();
        this.lifetime = new AbortController();
        this.message.set(null);
        this.refused.set(null);
        this.rows.set(
          lines
            .filter((line) => line.open !== '0')
            .map((line) => ({
              ...line,
              name: names.get(line.lineId) ?? line.sku,
              pieces: new FormControl(line.open, { nonNullable: true }),
              shelf: new FormControl('', { nonNullable: true }),
              proposedShelf: '',
            })),
        );
        if (shelves) void this.loadShelves();
      });
    });
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  // Propose the shelf where most of the article already lies.
  private async loadShelves() {
    const signal = this.lifetime.signal;
    const read = await readAllShelves({
      headers: this.api.requestHeaders(),
      signal,
    });
    if (signal.aborted || read.kind !== 'ok') return;
    this.shelves.set(read.value.flatMap((warehouse) => warehouse.shelves));
    for (const row of this.rows()) {
      row.proposedShelf = fullestShelf(read.value, row.sku, row.revision) ?? '';
      row.shelf.setValue(row.proposedShelf);
    }
  }

  /** Discard what was typed: reopening shows the proposal again. */
  protected cancel() {
    for (const row of this.rows()) {
      row.pieces.setValue(row.open);
      row.shelf.setValue(row.proposedShelf);
    }
    this.message.set(null);
    this.refused.set(null);
    this.open.set(false);
  }

  protected format(pieces: string) {
    return `${new Intl.NumberFormat(this.locale()).format(+pieces)} EA`;
  }

  protected async save() {
    if (this.busy()) return;
    const chosen = this.rows()
      .map((row) => ({
        row,
        pieces: row.pieces.value.trim(),
        shelf: row.shelf.value || null,
      }))
      .filter(({ pieces }) => pieces !== '' && pieces !== '0');
    if (
      !chosen.length ||
      chosen.some(
        ({ row, pieces }) =>
          !/^[1-9]\d{0,6}$/.test(pieces) || +pieces > +row.open,
      )
    ) {
      this.message.set('orderPurchasingReceiveInvalid');
      return;
    }
    const lines = chosen.map(({ row, pieces, shelf }) => ({
      lineId: row.lineId,
      pieces,
      shelf,
    }));
    const key = JSON.stringify([this.orderId(), lines]);
    if (this.retry?.key !== key) this.retry = { key, id: crypto.randomUUID() };
    const signal = this.lifetime.signal;
    this.busy.set(true);
    this.message.set(null);
    this.refused.set(null);
    const result = await receiveGoods(
      this.orderId(),
      this.retry.id,
      lines,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'unknown') {
      this.message.set('orderPurchasingReceiveUnknown');
      return;
    }
    this.retry = null;
    if (result.kind === 'ok') {
      this.open.set(false);
      this.received.emit(result.value.id);
      return;
    }
    this.refused.set(result.refusal ?? null);
    this.message.set(
      result.kind === 'denied'
        ? 'goodsReceiptDenied'
        : result.kind === 'conflict'
          ? 'orderPurchasingStale'
          : 'orderPurchasingReceiveTooMuch',
    );
  }
}
