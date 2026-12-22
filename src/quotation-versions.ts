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
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import {
  calculationGrants,
  readCalculationChanges,
  type CalculationChanges,
} from './calculation-api';
import { FormattedText } from './formatted-text';
import { openPdfBlob } from './owner-pdf';
import { Preferences } from './preferences';
import { refusalText } from './refusal';
import {
  discardVersion,
  quotationGrants,
  readVersion,
  readVersionPdf,
  readVersions,
  startVersion,
  type ChangeKind,
  type Quotation,
  type QuotationVersion,
  type QuotationVersionDetail,
} from './sales-quotation-api';
import { Feedback, StatusLabel } from './ui';
import { statuses, Values } from './values';

const kinds = {
  added: 'versionAdded',
  removed: 'versionRemoved',
  changed: 'versionChanged',
} as const satisfies Record<ChangeKind, string>;

/** Whether the next version of a quotation could start now. */
export const versionStartable = (quotation: Quotation) =>
  !!quotation.issuance && !quotation.draft && quotation.status !== 'accepted';

/** The versions of a quotation: what each said, what it changed for the
 * customer and, for whoever may calculate, why. */
@Component({
  selector: 'nabs-quotation-versions',
  imports: [
    ActionIcon,
    Feedback,
    FormattedText,
    HlmButtonImports,
    HlmCardImports,
    HlmDialogImports,
    StatusLabel,
  ],
  template: `
    <div class="new-record">
      <div class="main-column">
        <section hlmCard aria-labelledby="quotation-versions">
          <div hlmCardHeader>
            <h2 hlmCardTitle id="quotation-versions">
              {{ t()('versionList') }}
            </h2>
          </div>
          <div hlmCardContent>
            @if (failed()) {
              <nabs-feedback
                tone="error"
                [message]="t()('versionUnavailable')"
              />
            }
            <ol class="m-0 grid list-none gap-0 p-0">
              @for (item of versions(); track item.version) {
                <li
                  class="grid gap-x-3 gap-y-1 border-b py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <span class="grid gap-1">
                    <span class="flex flex-wrap items-center gap-2">
                      <strong class="font-semibold">{{
                        named('calcVersion', item.version)
                      }}</strong>
                      <nabs-status-label
                        [tone]="tone(item)"
                        [icon]="icon(item)"
                        >{{ label(item) }}</nabs-status-label
                      >
                    </span>
                    @if (item.issuedAt; as issued) {
                      <span class="text-sm text-muted-foreground">
                        {{ format().instant(issued) }}
                        @if (item.issuedByName) {
                          · {{ item.issuedByName }}
                        }
                      </span>
                    }
                  </span>
                  <span class="font-semibold tabular-nums sm:text-end">{{
                    format().money(item.total)
                  }}</span>
                  <span class="flex flex-wrap gap-2 sm:col-span-2">
                    <button
                      hlmBtn
                      type="button"
                      size="sm"
                      variant="outline"
                      [attr.aria-pressed]="shown() === item.version"
                      [attr.aria-label]="named('versionShow', item.version)"
                      (click)="shown.set(item.version)"
                    >
                      <nabs-action-icon action="preview" />
                      {{ t()('versionOpen') }}
                    </button>
                    @if (item.issuedAt) {
                      <button
                        hlmBtn
                        type="button"
                        size="sm"
                        variant="ghost"
                        [disabled]="busy()"
                        [attr.aria-label]="named('versionPdf', item.version)"
                        (click)="openPdf(item.version)"
                      >
                        <nabs-action-icon action="file" />
                        PDF
                      </button>
                    }
                  </span>
                </li>
              }
            </ol>
          </div>
        </section>
        @if (detail(); as version) {
          <section hlmCard aria-labelledby="quotation-version-lines">
            <div hlmCardHeader>
              <h2 hlmCardTitle id="quotation-version-lines">
                {{ named('versionLines', version.version) }}
              </h2>
            </div>
            <div hlmCardContent>
              <ul class="m-0 grid list-none gap-0 p-0">
                @for (line of version.offer.lines; track line.id) {
                  <li
                    class="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b py-2"
                  >
                    <span class="min-w-0">
                      <span class="font-medium">{{ line.name }}</span>
                      <span class="block text-xs text-muted-foreground">{{
                        format().quantity(line.pieces, line.unit)
                      }}</span>
                      @if (line.text; as text) {
                        <nabs-formatted-text
                          class="mt-1 text-sm text-muted-foreground"
                          [text]="text"
                        />
                      }
                    </span>
                    <span class="tabular-nums">{{
                      format().money(line.net)
                    }}</span>
                  </li>
                }
              </ul>
              <p class="mt-3 mb-0 text-end font-semibold tabular-nums">
                {{
                  format().priceLabel(
                    'versionTotal',
                    version.offer.pricesIncludeVat
                  )
                }}
                {{ format().money(version.offer.total) }}
              </p>
            </div>
          </section>
        }
      </div>
      <aside class="side-column">
        @if (detail(); as version) {
          @if (version.changes; as changes) {
            <section hlmCard aria-labelledby="quotation-version-changes">
              <div hlmCardHeader>
                <h2 hlmCardTitle id="quotation-version-changes">
                  {{ named('versionChanges', version.version - 1) }}
                </h2>
              </div>
              <div hlmCardContent class="grid gap-2 text-sm">
                @for (change of changes.lines; track $index) {
                  <div class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
                    <span class="min-w-0">
                      {{ (change.after ?? change.before)?.name }}
                      <span class="block text-xs text-muted-foreground">{{
                        kindOf(change.kind, change.textChanged)
                      }}</span>
                    </span>
                    <span class="text-end tabular-nums">
                      @if (
                        change.before && change.before.net !== change.after?.net
                      ) {
                        <s class="block text-muted-foreground">{{
                          format().money(change.before.net)
                        }}</s>
                      }
                      @if (change.after) {
                        {{ format().money(change.after.net) }}
                      }
                    </span>
                  </div>
                } @empty {
                  <p class="m-0 text-muted-foreground">
                    {{ t()('versionNoChanges') }}
                  </p>
                }
                <div
                  class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-t pt-2 font-semibold"
                >
                  <span>{{
                    format().priceLabel(
                      'versionTotal',
                      version.offer.pricesIncludeVat
                    )
                  }}</span>
                  <span class="text-end tabular-nums">
                    {{ format().money(changes.totalBefore) }} →
                    {{ format().money(changes.totalAfter) }}
                  </span>
                </div>
              </div>
            </section>
          }
        }
        @if (causes(); as reasons) {
          <section hlmCard aria-labelledby="quotation-version-causes">
            <div hlmCardHeader>
              <h2 hlmCardTitle id="quotation-version-causes">
                {{ t()('versionCauses') }}
              </h2>
              <p hlmCardDescription>{{ t()('calcInternalNote') }}</p>
            </div>
            <div hlmCardContent class="grid gap-2 text-sm">
              @for (cost of reasons.costs; track cost.id) {
                <div class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
                  <span class="min-w-0">
                    {{ cost.name }}
                    <span class="block text-xs text-muted-foreground"
                      >{{ cost.package ?? t()('versionProject') }} ·
                      {{ kindOf(cost.kind, false) }}</span
                    >
                  </span>
                  <span class="text-end tabular-nums">
                    {{ sideOf(cost.before) }} → {{ sideOf(cost.after) }}
                  </span>
                </div>
              } @empty {
                <p class="m-0 text-muted-foreground">
                  {{ t()('versionCausesNone') }}
                </p>
              }
              @if (reasons.settings; as settings) {
                @for (row of settingRows(settings); track row.label) {
                  <div class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
                    <span>{{ row.label }}</span>
                    <span class="text-end tabular-nums"
                      >{{ row.before }} → {{ row.after }}</span
                    >
                  </div>
                }
              }
              @if (reasons.before.margin && reasons.after.margin) {
                <div
                  class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-t pt-2 font-semibold"
                >
                  <span>{{ t()('calcMargin') }}</span>
                  <span class="text-end tabular-nums">
                    {{ format().money(reasons.before.margin) }} →
                    {{ format().money(reasons.after.margin) }}
                  </span>
                </div>
              }
            </div>
          </section>
        }
      </aside>
      <div class="action-bar">
        @if (mayStart()) {
          <button hlmBtn type="button" [disabled]="busy()" (click)="start()">
            <nabs-action-icon action="create" />
            {{ t()('versionStart') }}
          </button>
        }
        @if (mayDiscard()) {
          <button
            hlmBtn
            type="button"
            variant="outline"
            aria-haspopup="dialog"
            [disabled]="busy()"
            (click)="dialog.open()"
          >
            <nabs-action-icon action="delete" />
            {{ t()('versionDiscard') }}
          </button>
        }
        <nabs-feedback
          [tone]="notice() ? 'error' : 'neutral'"
          [message]="notice() ?? hint()"
        />
      </div>
    </div>
    <hlm-dialog #dialog>
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="sm:max-w-md"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>
            {{ named('versionDiscardConfirm', quotation().version + 1) }}
          </h2>
          <p hlmDialogDescription>
            {{ named('versionDiscardHelp', quotation().version) }}
          </p>
        </hlm-dialog-header>
        <hlm-dialog-footer>
          <button hlmBtn type="button" variant="outline" (click)="ctx.close()">
            <nabs-action-icon action="cancel" />
            {{ t()('cancel') }}
          </button>
          <button
            hlmBtn
            type="button"
            variant="destructive"
            [disabled]="busy()"
            (click)="ctx.close(); discard()"
          >
            <nabs-action-icon action="delete" />
            {{ t()('versionDiscard') }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
  styleUrl: './record-new.css',
})
export class QuotationVersions {
  readonly quotation = input.required<Quotation>();
  /** A version was started or discarded. */
  readonly changed = output<Quotation>();

  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  protected readonly versions = signal<QuotationVersion[]>([]);
  protected readonly failed = signal(false);
  protected readonly shown = signal(0);
  protected readonly detail = signal<QuotationVersionDetail | null>(null);
  protected readonly causes = signal<CalculationChanges | null>(null);
  protected readonly busy = signal(false);
  protected readonly notice = signal<string | null>(null);
  private readonly lifetime = new AbortController();
  private readonly has = (grant: string) =>
    this.api.grant()?.permissions.includes(grant) ?? false;
  protected readonly mayStart = computed(
    () => this.has(quotationGrants.draft) && versionStartable(this.quotation()),
  );
  protected readonly mayDiscard = computed(
    () => this.has(quotationGrants.draft) && !!this.quotation().draft,
  );
  protected readonly hint = computed(() => {
    const { draft, version } = this.quotation();
    if (draft)
      return this.t()('versionDraftNote')
        .replace('{next}', `${draft.version}`)
        .replace('{version}', `${version}`);
    return this.mayStart() ? this.named('versionStartHelp', version) : '';
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
    effect((onCleanup) => {
      const { id, version, draft } = this.quotation();
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      untracked(() => {
        this.shown.set(draft?.version ?? version);
        void readVersions(
          id,
          this.api.requestHeaders(),
          controller.signal,
        ).then((read) => {
          if (controller.signal.aborted) return;
          this.failed.set(read.kind !== 'ok');
          this.versions.set(read.kind === 'ok' ? read.value : []);
        });
      });
    });
    effect((onCleanup) => {
      const { id } = this.quotation();
      const version = this.shown();
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      if (version) untracked(() => void this.open(id, version, controller));
    });
  }

  private async open(id: string, version: number, { signal }: AbortController) {
    const headers = this.api.requestHeaders();
    const [read, reasons] = await Promise.all([
      readVersion(id, version, headers, signal),
      version > 1 && this.has(calculationGrants.read)
        ? readCalculationChanges(id, version, headers, signal)
        : null,
    ]);
    if (signal.aborted) return;
    this.detail.set(read.kind === 'ok' ? read.value : null);
    this.causes.set(reasons?.kind === 'ok' ? reasons.value : null);
  }

  protected named(
    key:
      | 'calcVersion'
      | 'versionShow'
      | 'versionPdf'
      | 'versionLines'
      | 'versionChanges'
      | 'versionDiscardConfirm'
      | 'versionDiscardHelp'
      | 'versionStartHelp',
    version: number,
  ) {
    return this.t()(key).replaceAll('{version}', `${version}`);
  }

  protected label({ status }: QuotationVersion) {
    return this.t()(
      status === 'replaced'
        ? 'versionReplaced'
        : statuses.quotation[status].label,
    );
  }
  protected tone({ status }: QuotationVersion) {
    return status === 'replaced' ? 'neutral' : statuses.quotation[status].tone;
  }
  protected icon({ status }: QuotationVersion) {
    return status === 'replaced' ? 'expired' : statuses.quotation[status].icon;
  }
  protected kindOf(kind: ChangeKind, textChanged: boolean) {
    return this.t()(
      kind === 'changed' && textChanged ? 'versionTextChanged' : kinds[kind],
    );
  }

  protected sideOf(side: CalculationChanges['costs'][number]['before']) {
    if (!side) return '–';
    const { quantity, value } = side;
    if (quantity?.unit === 'H')
      return this.format().quantity(quantity.value, 'H');
    return value ? this.format().money(value) : '–';
  }

  protected settingRows({
    before,
    after,
  }: NonNullable<CalculationChanges['settings']>) {
    const format = this.format();
    return [
      {
        label: this.t()('calcMarkup'),
        before: format.percent(before.material_markup_percent),
        after: format.percent(after.material_markup_percent),
      },
      {
        label: this.t()('calcReserve'),
        before: format.percent(before.reserve_percent),
        after: format.percent(after.reserve_percent),
      },
      {
        label: this.t()('calcRounding'),
        before: format.money(before.rounding_step.amount),
        after: format.money(after.rounding_step.amount),
      },
      {
        label: this.t()('calcAllocation'),
        before: this.t()(
          before.allocation === 'hours' ? 'calcByHours' : 'calcByValue',
        ),
        after: this.t()(
          after.allocation === 'hours' ? 'calcByHours' : 'calcByValue',
        ),
      },
    ].filter((row) => row.before !== row.after);
  }

  private async run(step: typeof startVersion) {
    this.busy.set(true);
    this.notice.set(null);
    const result = await step(
      this.quotation(),
      this.api.requestHeaders(),
      this.lifetime.signal,
    );
    this.busy.set(false);
    if (this.lifetime.signal.aborted) return;
    if (result.kind === 'saved') this.changed.emit(result.quotation);
    else
      this.notice.set(
        refusalText(this.t(), result.refusal) ?? this.t()('quotationStale'),
      );
  }

  protected start() {
    void this.run(startVersion);
  }
  protected discard() {
    void this.run(discardVersion);
  }

  protected async openPdf(version: number) {
    this.busy.set(true);
    const read = await readVersionPdf(
      this.quotation().id,
      version,
      this.api.requestHeaders(),
      this.lifetime.signal,
    );
    this.busy.set(false);
    if (this.lifetime.signal.aborted) return;
    if (read.kind === 'ready') openPdfBlob(read.pdf);
    else this.notice.set(this.t()('quotationPdfUnavailable'));
  }
}
