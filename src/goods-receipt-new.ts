import {
  Component,
  computed,
  effect,
  HostListener,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { ArticleApi } from './article-api';
import { readFailures } from './goods-receipt';
import { goodsReceiptGrants, goodsReceiptRoute } from './goods-receipt-route';
import type { Message } from './messages';
import {
  orderPurchasingGrants as grants,
  readOrderPurchaseOrder,
  readReceipts,
  receiveGoods,
  type OrderPurchaseOrder,
  type ReceiptLine,
} from './order-purchasing-api';
import { Preferences } from './preferences';
import { PurchaseDue } from './purchase-due';
import { RecordLink } from './record-link';
import { recordScopeQuery } from './record-links';
import { NewRecordActions } from './record-new-actions';
import { refusalText, type Refusal } from './refusal';
import { RequiredFields } from './required-fields';
import {
  fullestShelf,
  readAllShelves,
  shelfGrants,
  type Shelf,
} from './shelf-api';
import { Feedback, PageHeading, type Crumb } from './ui';
import { Values } from './values';

type Row = ReceiptLine & { name: string };
const rowForm = (pieces: string) =>
  new FormGroup({
    pieces: new FormControl(pieces, { nonNullable: true }),
    shelf: new FormControl('', { nonNullable: true }),
  });

/** Books what arrived for one purchase order: the open quantity of each line
 * is proposed, and the shelf where the article already lies. Inventory checks
 * it and splits it onto the waiting sales orders. */
@Component({
  imports: [
    RecordLink,
    Feedback,
    HlmCardImports,
    HlmInput,
    HlmLabel,
    HlmNativeSelectImports,
    NewRecordActions,
    PageHeading,
    PurchaseDue,
    ReactiveFormsModule,
    RequiredFields,
  ],
  template: `
    <nabs-page-heading
      [title]="t()('goodsReceiptBook')"
      [description]="t()('goodsReceiptBookHelp')"
      [crumbs]="crumbs()"
    />
    @if (loadMessage(); as notice) {
      <nabs-feedback
        [tone]="notice === 'busy' ? 'neutral' : 'error'"
        [message]="t()(notice)"
      />
    }
    @if (order(); as saved) {
      @if (!rows().length) {
        <nabs-feedback [message]="t()('receiptNewNothing')" />
      } @else {
        <form
          class="new-record"
          [formGroup]="form"
          novalidate
          [attr.aria-busy]="busy()"
          (ngSubmit)="save()"
        >
          <div class="main-column">
            <section hlmCard aria-labelledby="receipt-new-lines">
              <div hlmCardHeader>
                <h2 hlmCardTitle id="receipt-new-lines">
                  {{ t()('receiptNewArrived') }}
                </h2>
              </div>
              <div hlmCardContent class="stack">
                <div class="lines" formArrayName="lines">
                  <div class="line-head" aria-hidden="true">
                    <span>{{ t()('goodsReceiptArticle') }}</span>
                    <span>{{ t()('goodsReceiptOpen') }}</span>
                    <span>{{ t()('goodsReceiptThisReceipt') }}</span>
                    @if (shelves().length) {
                      <span>{{ t()('shelfInto') }}</span>
                    }
                  </div>
                  @for (row of rows(); track row.lineId; let i = $index) {
                    @let id = 'receipt-new-' + i;
                    <fieldset class="line" [formGroupName]="i">
                      <legend class="sr-only">{{ row.name }}</legend>
                      <div class="min-w-0">
                        <bdi class="block font-medium">{{ row.name }}</bdi>
                        <bdi class="font-mono text-xs text-muted-foreground"
                          ><nabs-record-link kind="article" [ref]="row.sku">{{
                            row.sku
                          }}</nabs-record-link></bdi
                        >
                      </div>
                      <div class="tabular-nums">
                        {{ format().quantity(row.open, 'EA') }}
                      </div>
                      <div class="field">
                        <label hlmLabel [for]="id + '-pieces'">{{
                          t()('goodsReceiptBookQuantity').replace(
                            '{line}',
                            row.name
                          )
                        }}</label>
                        <input
                          hlmInput
                          [id]="id + '-pieces'"
                          formControlName="pieces"
                          inputmode="numeric"
                          autocomplete="off"
                        />
                      </div>
                      @if (shelves().length) {
                        <div class="field">
                          <label hlmLabel [for]="id + '-shelf'">{{
                            t()('shelfLineInto').replace('{line}', row.name)
                          }}</label>
                          <hlm-native-select
                            class="block w-full min-w-0"
                            [selectId]="id + '-shelf'"
                            formControlName="shelf"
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
                        </div>
                      }
                    </fieldset>
                  }
                </div>
                @if (shelves().length) {
                  <small>{{ t()('receiptNewShelfHint') }}</small>
                } @else if (place(); as only) {
                  <small
                    >{{ t()('stockRunBin') }}: {{ only.name }} ·
                    {{ only.code }}</small
                  >
                }
              </div>
            </section>
          </div>
          <div class="side-column">
            <section hlmCard aria-labelledby="receipt-new-order">
              <div hlmCardHeader>
                <h2 hlmCardTitle id="receipt-new-order">
                  {{ t()('receiptNewAbout') }}
                </h2>
              </div>
              <div hlmCardContent>
                <dl
                  class="m-0 grid grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-4 gap-y-2 [&_dt]:text-muted-foreground"
                >
                  <dt>{{ t()('goodsReceiptOrder') }}</dt>
                  <dd>
                    <bdi>{{ saved.number }}</bdi>
                  </dd>
                  <dt>{{ t()('goodsReceiptSupplier') }}</dt>
                  <dd>
                    <nabs-record-link kind="partner" [ref]="saved.supplier.id"
                      ><bdi>{{ saved.supplier.name }}</bdi></nabs-record-link
                    >
                  </dd>
                  <dt>{{ t()('goodsReceiptExpected') }}</dt>
                  <dd><nabs-purchase-due [order]="saved" /></dd>
                </dl>
              </div>
            </section>
          </div>
          <nabs-new-actions
            class="action-bar"
            icon="receive"
            [label]="t()('goodsReceiptBookSave')"
            [busy]="busy()"
            [message]="notice()"
            [cancelRoute]="receiptRoute()"
            [cancelQuery]="scopeQuery()"
          />
        </form>
      }
    }
  `,
  styleUrl: './record-new.css',
  styles: `
    .lines {
      --line-columns: minmax(0, 1.4fr) 5rem 6rem minmax(0, 1fr);
    }
  `,
})
export class GoodsReceiptNew {
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, {
    requireSync: true,
  });
  private readonly reference = computed(() => this.params().get('id') ?? '');
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  protected readonly receiptRoute = computed(() => [
    goodsReceiptRoute,
    this.order()?.number ?? this.reference(),
  ]);
  protected readonly crumbs = computed<readonly Crumb[]>(() => {
    const queryParams = this.scopeQuery();
    const text = this.order()?.number;
    return [
      { label: 'goodsReceipts', route: goodsReceiptRoute, queryParams },
      ...(text ? [{ text, route: this.receiptRoute(), queryParams }] : []),
    ];
  });
  protected readonly order = signal<OrderPurchaseOrder | null>(null);
  protected readonly rows = signal<Row[]>([]);
  protected readonly shelves = signal<Shelf[]>([]);
  /** The only shelf: everything goes there. */
  protected readonly place = signal<Shelf | null>(null);
  protected readonly loadMessage = signal<Message | null>(null);
  readonly busy = signal(false);
  private readonly message = signal<Message | null>(null);
  private readonly refusal = signal<Refusal | null>(null);
  protected readonly notice = computed(() => {
    const message = this.message();
    return message
      ? (refusalText(this.t(), this.refusal()) ?? this.t()(message))
      : '';
  });
  protected readonly lines = new FormArray<ReturnType<typeof rowForm>>([]);
  protected readonly form = new FormGroup({ lines: this.lines });
  private lifetime = new AbortController();
  // Reused only to repeat the same receipt after a lost answer.
  private retry: { key: string; id: string } | null = null;

  constructor() {
    // What was wrong is being corrected; booking checks it again.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (!this.busy()) this.message.set(null);
    });
    effect((onCleanup) => {
      const reference = this.reference();
      this.api.scopedContext();
      const held = this.api.grant()?.permissions ?? [];
      const controller = new AbortController();
      this.lifetime = controller;
      onCleanup(() => controller.abort());
      untracked(() => {
        this.order.set(null);
        this.rows.set([]);
        this.shelves.set([]);
        this.place.set(null);
        this.lines.clear();
        this.busy.set(false);
        this.message.set(null);
        if (
          ![...goodsReceiptGrants, grants.receive].every((name) =>
            held.includes(name),
          )
        ) {
          this.loadMessage.set('goodsReceiptDenied');
          return;
        }
        this.loadMessage.set('busy');
        void this.load(reference, controller.signal);
      });
    });
  }

  dirty() {
    return this.form.dirty;
  }

  private async load(reference: string, signal: AbortSignal) {
    const headers = this.api.requestHeaders();
    const order = await readOrderPurchaseOrder(reference, headers, signal);
    if (signal.aborted) return;
    if (order.kind !== 'ok') {
      this.loadMessage.set(readFailures[order.kind]);
      return;
    }
    const receipts = await readReceipts(order.value.id, headers, signal);
    if (signal.aborted) return;
    if (receipts.kind !== 'ok') {
      this.loadMessage.set(
        receipts.kind === 'missing'
          ? 'goodsReceiptNotInInventory'
          : readFailures[receipts.kind],
      );
      return;
    }
    const names = new Map(
      order.value.lines.map((line) => [line.lineId, line.name]),
    );
    const open =
      order.value.state === 'issued' || order.value.state === 'partly_received'
        ? receipts.value.lines.filter((line) => line.open !== '0')
        : [];
    for (const line of open) this.lines.push(rowForm(line.open));
    this.rows.set(
      open.map((line) => ({
        ...line,
        name: names.get(line.lineId) ?? line.sku,
      })),
    );
    this.loadMessage.set(null);
    this.order.set(order.value);
    if (this.api.grant()?.permissions.includes(shelfGrants.shelves))
      await this.loadShelves(headers, signal);
  }

  // Propose the shelf where most of the article already lies.
  private async loadShelves(
    headers: Record<string, string>,
    signal: AbortSignal,
  ) {
    const read = await readAllShelves({ headers, signal });
    if (signal.aborted || read.kind !== 'ok') return;
    const shelves = read.value.flatMap((warehouse) => warehouse.shelves);
    // One shelf is no choice: everything goes there.
    if (shelves.length > 1) this.shelves.set(shelves);
    else this.place.set(shelves[0] ?? null);
    const only = this.place()?.id ?? '';
    this.rows().forEach((row, index) => {
      const shelf = fullestShelf(read.value, row.sku, row.revision) ?? only;
      this.lines.at(index).controls.shelf.setValue(shelf);
    });
  }

  protected async save() {
    const order = this.order();
    if (this.busy() || !order) return;
    const rows = this.rows();
    const chosen = this.lines
      .getRawValue()
      .map(({ pieces, shelf }, index) => ({
        row: rows[index],
        pieces: pieces.trim(),
        shelf: shelf || null,
      }))
      .filter(({ pieces }) => pieces !== '' && pieces !== '0');
    this.refusal.set(null);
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
    const key = JSON.stringify([order.id, lines]);
    if (this.retry?.key !== key) this.retry = { key, id: crypto.randomUUID() };
    const { signal } = this.lifetime;
    this.busy.set(true);
    this.message.set('busy');
    const result = await receiveGoods(
      order.id,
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
      this.message.set(null);
      this.form.markAsPristine();
      // Show the receipt just booked.
      void this.router.navigate([...this.receiptRoute(), result.value.id], {
        queryParams: this.scopeQuery(),
        replaceUrl: true,
      });
      return;
    }
    this.refusal.set(result.refusal ?? null);
    this.message.set(
      result.kind === 'denied'
        ? 'goodsReceiptDenied'
        : result.kind === 'conflict'
          ? 'orderPurchasingStale'
          : 'orderPurchasingReceiveTooMuch',
    );
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) event.preventDefault();
  }
}
