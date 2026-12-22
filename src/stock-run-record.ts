import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmButton } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { blank, RequiredFields } from './required-fields';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ArticleApi } from './article-api';
import { bomExplorerRoute, readBomDetail } from './bom-explorer-api';
import type { RevisionPin } from './bom-pin';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';
import { StockRunActualsView } from './stock-run-actuals';
import {
  eligibleStockRunBom,
  sameStockRunActuals,
  shortfallPattern,
  stockRunCompletion,
  stockRunsRoute,
  type StockRunActuals,
  type StockRunCompletion,
} from './stock-run-api';
import { Feedback, PageHeading } from './ui';
import { warehousePieces, type WarehouseResult } from './warehouse-api';
import {
  WarehouseBinPicker,
  type WarehouseBinChoice,
} from './warehouse-bin-picker';
import { UnitPipe } from './unit-pipe';

interface Review {
  id: string;
  actuals: StockRunActuals;
  label: string;
}

@Component({
  selector: 'nabs-stock-run-record',
  imports: [
    HlmLabel,
    HlmInput,
    HlmButton,
    UnitPipe,
    RequiredFields,
    ActionIcon,
    PageHeading,
    Feedback,
    StockRunActualsView,
    WarehouseBinPicker,
    RouterLink,
    ReactiveFormsModule,
  ],
  templateUrl: './stock-run-record.html',
  styleUrl: './stock-run.css',
})
export class StockRunRecord {
  readonly pin = input.required<RevisionPin>();
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly lifetime = new AbortController();
  private readonly context = this.api.scopedContext();
  protected readonly t = inject(Preferences).t;
  protected readonly headers = computed(() => this.api.requestHeaders());
  protected readonly scope = computed(() => recordScopeQuery(this.api.grant()));
  protected readonly runs = stockRunsRoute;
  protected readonly bomRoute = bomExplorerRoute;
  protected readonly crumbs = computed(() => [
    {
      label: 'stockRuns' as const,
      route: this.runs,
      queryParams: this.scope(),
    },
  ]);
  protected readonly basis = resource({
    params: () => ({ pin: this.pin(), headers: this.headers() }),
    loader: async ({ params, abortSignal }) => {
      const result = await readBomDetail(
        {
          headers: params.headers,
          signal: abortSignal,
          current: () => this.current(),
        },
        params.pin,
      );
      return result;
    },
  });
  protected readonly bom = computed(() => {
    const result = this.basis.value();
    return result && 'value' in result && eligibleStockRunBom(result.value)
      ? result.value
      : null;
  });
  protected readonly planned = this.quantity(warehousePieces);
  protected readonly good = this.quantity(warehousePieces);
  protected readonly measured = computed(
    () => this.bom()?.lines.map(() => this.quantity(warehousePieces)) ?? [],
  );
  protected readonly bin = signal<WarehouseBinChoice | null>(null);
  protected readonly review = signal<Review | null>(null);
  protected readonly busy = signal(false);
  protected readonly notice = signal<Message | null>(null);
  protected readonly locked = signal(false);
  protected readonly uncertain = signal(false);
  protected readonly different = signal(false);
  private readonly reviewTitle =
    viewChild<ElementRef<HTMLElement>>('reviewTitle');
  private readonly plannedField =
    viewChild<ElementRef<HTMLElement>>('plannedField');
  private readonly plannedValue = toSignal(this.planned.valueChanges, {
    initialValue: '',
  });
  private readonly goodValue = toSignal(this.good.valueChanges, {
    initialValue: '',
  });
  /** Planned minus good, derived instead of entered. */
  protected readonly shortfall = computed(() => {
    const planned = this.plannedValue();
    const good = this.goodValue();
    if (!warehousePieces.test(planned) || !warehousePieces.test(good))
      return null;
    const difference = String(Number(planned) - Number(good));
    return shortfallPattern.test(difference) ? difference : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  private quantity(pattern: RegExp) {
    return new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(pattern)],
    });
  }

  protected expected(pieces: number) {
    const count = this.plannedValue();
    return warehousePieces.test(count) ? pieces * Number(count) : null;
  }

  protected prepare() {
    const bom = this.bom();
    const chosen = this.bin();
    const measured = this.measured();
    if (!bom || this.review() || !this.current()) return;
    // Empty required fields are marked and counted by the form.
    if (
      [this.planned, this.good, ...measured].some((input) => blank(input.value))
    ) {
      this.notice.set(null);
      return;
    }
    if (
      !chosen ||
      this.planned.invalid ||
      this.good.invalid ||
      this.shortfall() === null ||
      measured.some((input) => input.invalid) ||
      bom.lines.some(
        ({ pieces }, index) =>
          pieces * Number(this.planned.value) !== Number(measured[index].value),
      )
    ) {
      this.notice.set('stockRunInvalidActuals');
      return;
    }
    this.notice.set(null);
    this.review.set({
      id: crypto.randomUUID(),
      label: chosen.label,
      actuals: {
        ...chosen.bin,
        sku: bom.sku,
        revision: bom.revision,
        bom_version: bom.version,
        unit: 'EA',
        planned_output: this.planned.value,
        good_output: this.good.value,
        unexplained_shortfall: this.shortfall() ?? '0',
        inputs: bom.lines.map((line, index) => ({
          sku: line.sku,
          revision: line.revision ?? null,
          quantity: measured[index].value,
        })),
      },
    });
    afterNextRender(() => this.reviewTitle()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected edit() {
    if (this.busy() || this.locked()) return;
    this.review.set(null);
    this.notice.set(null);
    afterNextRender(() => this.plannedField()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected async submit(write: boolean) {
    const review = this.review();
    if (
      !review ||
      this.busy() ||
      this.different() ||
      !this.current() ||
      (write && this.locked() && !this.uncertain())
    )
      return;

    this.busy.set(true);
    const result = await stockRunCompletion(
      review.id,
      this.headers(),
      this.lifetime.signal,
      write ? review.actuals : undefined,
    );
    if (!this.current()) return;
    this.busy.set(false);

    if (result.kind === 'ok') {
      if (
        result.value.recorded_by !== this.api.actorId() ||
        !sameStockRunActuals(review.actuals, result.value)
      ) {
        this.different.set(true);
        this.locked.set(true);
        this.notice.set('stockRunOtherActuals');
        return;
      }
      await this.router.navigate([this.runs, review.id], {
        queryParams: this.scope(),
      });
      return;
    }
    this.reportFailure(result, write);
  }

  private reportFailure(
    result: Exclude<WarehouseResult<StockRunCompletion>, { kind: 'ok' }>,
    write: boolean,
  ) {
    if (write && (result.kind === 'failed' || result.kind === 'unavailable')) {
      this.uncertain.set(true);
      this.locked.set(true);
    }
    if (write && result.kind === 'conflict') this.locked.set(true);
    this.notice.set(
      result.kind === 'denied'
        ? 'stockRunDenied'
        : result.kind === 'missing'
          ? 'stockRunNoCompletion'
          : result.kind === 'conflict'
            ? 'stockRunRecordConflict'
            : write && result.kind === 'invalid'
              ? 'stockRunRejected'
              : 'stockRunReadFailed',
    );
  }

  private current() {
    return (
      !this.lifetime.signal.aborted &&
      this.context === this.api.scopedContext() &&
      this.api.credentialStillCurrent()
    );
  }
}
