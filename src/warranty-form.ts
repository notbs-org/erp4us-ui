import { Component, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import { DateField } from './date-field';
import {
  agreeWarranty,
  readWarrantyMonths,
  saveWarrantyMonths,
  type DeliveredUnit,
} from './delivered-unit-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';

/** How long the company's warranty runs or, for one product, the end that was
 * agreed instead. */
@Component({
  selector: 'nabs-warranty-form',
  imports: [
    ActionIcon,
    DateField,
    Feedback,
    HlmButton,
    HlmDialogImports,
    HlmInput,
    HlmLabel,
    ReactiveFormsModule,
  ],
  template: `
    <hlm-dialog>
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="sm:max-w-md"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>{{ t()('unitWarranty') }}</h2>
          <p hlmDialogDescription>
            {{
              t()(unit() ? 'unitWarrantyEditHint' : 'unitWarrantyMonthsHint')
            }}
          </p>
        </hlm-dialog-header>
        <form
          id="warranty-form"
          class="grid gap-3"
          (submit)="$event.preventDefault(); submit()"
        >
          <div class="grid gap-1.5">
            @if (unit()) {
              <label hlmLabel for="warranty-until">{{
                t()('unitWarrantyUntil')
              }}</label>
              <nabs-date-field inputId="warranty-until" [formControl]="until" />
            } @else {
              <label hlmLabel for="warranty-months">{{
                t()('unitWarrantyMonths')
              }}</label>
              <input
                hlmInput
                id="warranty-months"
                class="max-w-32"
                inputmode="numeric"
                autocomplete="off"
                maxlength="3"
                [formControl]="months"
              />
            }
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
          <button hlmBtn type="submit" form="warranty-form" [disabled]="busy()">
            <nabs-action-icon action="save" />
            {{ t()('unitWarrantySave') }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class WarrantyForm {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  private readonly dialog = viewChild.required(HlmDialog);
  /** With the product as Inventory keeps it now, when it was about one. */
  readonly saved = output<DeliveredUnit | null>();
  protected readonly unit = signal<DeliveredUnit | null>(null);
  protected readonly busy = signal(false);
  protected readonly notice = signal<Message | null>(null);
  protected readonly until = new FormControl('', { nonNullable: true });
  protected readonly months = new FormControl('', { nonNullable: true });
  private revision: number | null = null;

  constructor() {
    this.months.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.notice.set(null));
  }

  open(unit: DeliveredUnit | null) {
    this.unit.set(unit);
    this.notice.set(null);
    this.until.setValue(unit?.warranty?.agreed ? unit.warranty.until : '');
    this.revision = null;
    this.months.setValue('');
    this.dialog().open();
    if (!unit) void this.readMonths();
  }

  private call() {
    return {
      headers: this.api.requestHeaders(),
      signal: AbortSignal.timeout(15_000),
    };
  }

  private async readMonths() {
    this.busy.set(true);
    const read = await readWarrantyMonths(this.call());
    this.busy.set(false);
    if (read.kind !== 'ok') return this.notice.set('deliveredUnitsFailed');
    this.revision = read.value.revision;
    this.months.setValue(read.value.months?.toString() ?? '');
  }

  protected async submit() {
    const unit = this.unit();
    // The field says itself that the date cannot be read.
    if (this.busy() || (unit && this.until.invalid)) return;
    this.notice.set(null);
    const typed = this.months.value.trim();
    const months = typed ? Number(typed) : null;
    if (!unit) {
      if (
        months !== null &&
        !(/^\d+$/.test(typed) && months >= 1 && months <= 120)
      )
        return this.notice.set('unitWarrantyMonthsInvalid');
      if (this.revision === null)
        return this.notice.set('deliveredUnitsFailed');
    }
    this.busy.set(true);
    const result = unit
      ? await agreeWarranty(unit.id, this.until.value || null, this.call())
      : await saveWarrantyMonths(
          { revision: this.revision ?? 0, months },
          this.call(),
        );
    this.busy.set(false);
    if (result.kind !== 'ok')
      return this.notice.set(
        result.kind === 'denied'
          ? 'unitServiceDenied'
          : result.kind === 'conflict'
            ? 'unitWarrantyStale'
            : 'unitWarrantyFailed',
      );
    this.saved.emit('serial' in result.value ? result.value : null);
    this.dialog().close();
  }
}
