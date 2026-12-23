import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import {
  setUnitMaintenance,
  type UnitMaintenance as Maintenance,
} from './delivered-unit-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback, StatusLabel } from './ui';
import { Values } from './values';

/** How often a delivered product wants maintenance and when the next one is
 * due. Inventory counts from the last recorded maintenance, so recording the
 * work moves the date. */
@Component({
  selector: 'nabs-unit-maintenance',
  imports: [
    ActionIcon,
    Feedback,
    HlmButton,
    HlmDialogImports,
    HlmInput,
    HlmLabel,
    ReactiveFormsModule,
    StatusLabel,
  ],
  template: `
    <section
      class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground"
      aria-labelledby="unit-maintenance"
    >
      <h2 id="unit-maintenance" class="mt-0 mb-2 text-base font-semibold">
        {{ t()('unitMaintenance') }}
      </h2>
      @if (value(); as set) {
        <p class="m-0 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span class="font-semibold">{{
            t()('unitMaintenanceNext').replace(
              '{date}',
              format().date(set.dueOn)
            )
          }}</span>
          @if (due()) {
            <nabs-status-label tone="warning" icon="attention">{{
              t()('unitMaintenanceDue')
            }}</nabs-status-label>
          }
        </p>
        <p class="mt-1 mb-0 text-sm text-muted-foreground">
          {{ every() }}
        </p>
      } @else {
        <p class="m-0 text-sm text-muted-foreground">
          {{ t()('unitMaintenanceNone') }}
        </p>
      }
      @if (canChange()) {
        <button
          hlmBtn
          type="button"
          variant="outline"
          size="sm"
          class="mt-3"
          (click)="open()"
        >
          <nabs-action-icon action="edit" />
          {{ t()('unitMaintenanceSet') }}
        </button>
      }
    </section>
    <hlm-dialog>
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="sm:max-w-md"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>{{ t()('unitMaintenanceSet') }}</h2>
          <p hlmDialogDescription>{{ label() }}</p>
        </hlm-dialog-header>
        <form
          id="unit-maintenance-form"
          class="grid gap-3"
          (submit)="$event.preventDefault(); save()"
        >
          <div class="grid gap-1.5">
            <label hlmLabel for="unit-maintenance-months">{{
              t()('unitMaintenanceMonths')
            }}</label>
            <input
              hlmInput
              id="unit-maintenance-months"
              type="number"
              min="1"
              max="120"
              step="1"
              aria-describedby="unit-maintenance-hint"
              [formControl]="months"
            />
            <p
              id="unit-maintenance-hint"
              class="m-0 text-sm text-muted-foreground"
            >
              {{ t()('unitMaintenanceHint') }}
            </p>
          </div>
          <nabs-feedback
            tone="error"
            [message]="notice() ? t()(notice()!) : ''"
          />
        </form>
        <hlm-dialog-footer>
          <button
            hlmBtn
            type="button"
            variant="outline"
            [disabled]="busy()"
            (click)="ctx.close()"
          >
            <nabs-action-icon action="cancel" />
            {{ t()('cancel') }}
          </button>
          <button
            hlmBtn
            type="submit"
            form="unit-maintenance-form"
            [disabled]="busy()"
          >
            <nabs-action-icon action="save" />
            {{ t()('serviceCaseSave') }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class UnitMaintenance {
  readonly unitId = input.required<string>();
  readonly label = input.required<string>();
  /** null: no regular maintenance. */
  readonly value = input.required<Maintenance | null>();
  readonly canChange = input(false);
  readonly changed = output<Maintenance | null>();
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  private readonly dialog = viewChild.required(HlmDialog);
  protected readonly busy = signal(false);
  protected readonly notice = signal<Message | null>(null);
  protected readonly months = new FormControl<number | null>(null, [
    Validators.min(1),
    Validators.max(120),
    Validators.pattern(/^\d+$/),
  ]);
  protected readonly due = computed(
    () => (this.value()?.dueOn ?? '9') <= new Date().toISOString().slice(0, 10),
  );
  protected readonly every = computed(() => {
    const months = this.value()?.everyMonths;
    return months === 1
      ? this.t()('unitMaintenanceMonthly')
      : this.t()('unitMaintenanceEvery').replace('{months}', String(months));
  });

  protected open() {
    this.notice.set(null);
    this.months.setValue(this.value()?.everyMonths ?? null);
    this.dialog().open();
  }

  protected async save() {
    if (this.busy()) return;
    if (this.months.invalid) return this.notice.set('unitMaintenanceInvalid');
    this.notice.set(null);
    this.busy.set(true);
    const result = await setUnitMaintenance(this.unitId(), this.months.value, {
      headers: this.api.requestHeaders(),
      signal: AbortSignal.timeout(15_000),
    });
    this.busy.set(false);
    if (result.kind !== 'ok')
      return this.notice.set(
        result.kind === 'denied'
          ? 'unitServiceDenied'
          : result.kind === 'missing'
            ? 'unitNotFound'
            : result.kind === 'invalid'
              ? 'unitMaintenanceInvalid'
              : 'unitMaintenanceFailed',
      );
    this.changed.emit(result.value.maintenance);
    this.dialog().close();
  }
}
