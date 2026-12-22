import { HlmButton } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { observedTime } from './administration-format';
import { ArticleApi } from './article-api';
import type { MeasuredCompletion } from './measured-definition-api';
import {
  postingReadGrant,
  postingWriteGrant,
  postMeasuredRun,
  readExactBalance,
  readPosting,
  type BalanceResult,
  type MeasuredPosting,
  type PostingResult,
} from './measured-posting-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { RecordList, RecordCell } from './record-list';
import { Feedback } from './ui';

const failures = {
  'not-posted': 'measuredPostingNone',
  conflict: 'measuredPostingConflict',
  denied: 'measuredPostingDenied',
  invalid: 'measuredPostingUnverified',
  unverified: 'measuredPostingUnverified',
  unknown: 'measuredPostingUnknown',
} as const satisfies Record<Exclude<PostingResult['kind'], 'ok'>, Message>;

// Posts a recorded measured run to Inventory on explicit request and shows
// the committed posting and the exact KG balances it affects.
@Component({
  selector: 'nabs-measured-posting',
  imports: [HlmButton, ActionIcon, Feedback, RecordList, RecordCell],
  template: `
    @if (canRead()) {
      <section class="posting" aria-labelledby="measured-posting-title">
        <h3 id="measured-posting-title">{{ t()('measuredPosting') }}</h3>
        @if (posting(); as posted) {
          <p role="status">
            {{ t()('measuredPostingDone') }}
            <time [attr.datetime]="posted.postedAt">{{
              time(posted.postedAt)
            }}</time>
          </p>

          <nabs-record-list
            key="movementId"
            [caption]="t()('measuredPostingMovements')"
            [rows]="posted.movements"
          >
            <ng-template
              [nabsCellOf]="posted.movements"
              [sortValue]="(movement) => movement.sku"
              nabsCell="measuredMaterial"
              [label]="t()('measuredMaterial')"
              let-movement
            >
              {{ movement.sku }}
            </ng-template>
            <ng-template
              [nabsCellOf]="posted.movements"
              [sortValue]="(movement) => +debits().has(movement.sku)"
              nabsCell="measuredDirection"
              [label]="t()('measuredDirection')"
              let-movement
            >
              {{
                t()(
                  debits().has(movement.sku)
                    ? 'measuredDebit'
                    : 'measuredCredit'
                )
              }}
            </ng-template>
            <ng-template
              [nabsCellOf]="posted.movements"
              [sortValue]="(movement) => +movement.quantity"
              nabsCell="measuredRunQuantity"
              [label]="t()('measuredRunQuantity')"
              let-movement
              numeric
            >
              {{ movement.quantity }}
            </ng-template>
          </nabs-record-list>
        } @else if (canPost() && message() === 'measuredPostingNone') {
          <p id="measured-posting-meaning">
            {{ t()('measuredPostingMeaning') }}
          </p>
          <button
            hlmBtn
            type="button"
            aria-describedby="measured-posting-meaning"
            [disabled]="busy()"
            (click)="post()"
          >
            <nabs-action-icon action="save" />
            {{ t()('measuredPostingPost') }}
          </button>
        }
        <nabs-feedback
          [tone]="tone()"
          [message]="message() ? t()(message()!) : ''"
        />
        @if (!posting() && message() === 'measuredPostingUnknown') {
          <button
            hlmBtn
            variant="outline"
            type="button"
            [disabled]="busy()"
            (click)="refresh()"
          >
            <nabs-action-icon action="retry" />
            {{ t()('measuredPostingRefresh') }}
          </button>
        }
        @if (balances().length) {
          <nabs-record-list
            key="sku"
            [caption]="t()('measuredBalances')"
            [rows]="balances()"
          >
            <ng-template
              [nabsCellOf]="balances()"
              [sortValue]="(row) => row.sku"
              nabsCell="measuredMaterial"
              [label]="t()('measuredMaterial')"
              let-row
            >
              {{ row.sku }}
            </ng-template>
            <ng-template
              [nabsCellOf]="balances()"
              [sortValue]="
                (row) =>
                  row.result.kind === 'ok' ? +row.result.value.onHand : null
              "
              nabsCell="measuredOnHand"
              [label]="t()('measuredOnHand')"
              let-row
              numeric
            >
              @if (row.result.kind === 'ok') {
                {{ row.result.value.onHand }} kg
              } @else {
                <span class="whitespace-normal">{{
                  t()(
                    row.result.kind === 'absent'
                      ? 'measuredBalanceAbsent'
                      : 'measuredBalanceUnavailable'
                  )
                }}</span>
              }
            </ng-template>
            <ng-template
              [nabsCellOf]="balances()"
              [sortValue]="
                (row) =>
                  row.result.kind === 'ok' ? +row.result.value.available : null
              "
              nabsCell="measuredAvailable"
              [label]="t()('measuredAvailable')"
              let-row
              numeric
            >
              @if (row.result.kind === 'ok') {
                {{ row.result.value.available }} kg
              }
            </ng-template>
          </nabs-record-list>
        }
      </section>
    }
  `,
  styles: `
    .posting {
      display: grid;
      gap: var(--space-2);
      justify-items: start;
      margin-block-start: var(--space-3);
    }
  `,
})
export class MeasuredPostingPanel {
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  readonly completion = input.required<MeasuredCompletion>();
  private readonly permissions = computed(
    () => this.api.grant()?.permissions ?? [],
  );
  protected readonly canRead = computed(() =>
    this.permissions().includes(postingReadGrant),
  );
  protected readonly canPost = computed(
    () => this.canRead() && this.permissions().includes(postingWriteGrant),
  );
  protected readonly posting = signal<MeasuredPosting | null>(null);
  protected readonly message = signal<Message | null>(null);
  protected readonly balances = signal<
    { sku: string; result: BalanceResult }[]
  >([]);
  protected readonly busy = computed(
    () =>
      this.message() === 'measuredPostingLoading' ||
      this.message() === 'measuredPostingPosting',
  );
  protected readonly debits = computed(
    () =>
      new Set(
        this.completion()
          .materials.filter(({ pin }) => pin.role === 'input')
          .map(({ pin }) => pin.sku),
      ),
  );
  protected readonly tone = computed(() => {
    const message = this.message();
    return !message ||
      message === 'measuredPostingNone' ||
      message === 'measuredPostingLoading' ||
      message === 'measuredPostingPosting'
      ? ('neutral' as const)
      : ('error' as const);
  });
  private lifetime = new AbortController();

  constructor() {
    effect(() => {
      this.completion();
      this.api.scopedContext();
      const allowed = this.canRead();
      untracked(() => {
        this.lifetime.abort();
        this.lifetime = new AbortController();
        this.posting.set(null);
        this.balances.set([]);
        this.message.set(null);
        if (allowed) void this.refresh();
      });
    });
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  protected time(value: string) {
    return observedTime(this.preferences.locale(), Date.parse(value)).label;
  }

  protected async refresh() {
    const signal = this.lifetime.signal;
    this.message.set('measuredPostingLoading');
    const result = await readPosting(
      this.completion(),
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.apply(result);
    await this.readBalances(signal);
  }

  protected async post() {
    if (this.busy() || !this.canPost()) return;
    const signal = this.lifetime.signal;
    this.message.set('measuredPostingPosting');
    const result = await postMeasuredRun(
      this.completion(),
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.apply(result);
    if (result.kind === 'ok') await this.readBalances(signal);
  }

  private apply(result: PostingResult) {
    if (result.kind === 'ok') {
      this.posting.set(result.value);
      this.message.set(null);
    } else {
      this.posting.set(null);
      this.message.set(failures[result.kind]);
    }
  }

  private async readBalances(signal: AbortSignal) {
    const completion = this.completion();
    const headers = this.api.requestHeaders();
    const rows = await Promise.all(
      completion.materials.map(async ({ pin }) => ({
        sku: pin.sku,
        result: await readExactBalance(
          completion.warehouseId,
          pin,
          headers,
          signal,
        ),
      })),
    );
    if (!signal.aborted) this.balances.set(rows);
  }
}
