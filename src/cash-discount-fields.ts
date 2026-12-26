import { Component, inject, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import type { CashDiscount } from './cash-discount';
import { Preferences } from './preferences';
import { shownDecimal } from './typed-number';

export const cashDiscountGroup = () =>
  new FormGroup({
    percent: new FormControl('', { nonNullable: true }),
    days: new FormControl('', { nonNullable: true }),
  });

export const shownCashDiscount = (
  value: CashDiscount | null | undefined,
  german: boolean,
) => ({
  percent: shownDecimal(value?.percent, german),
  days: value ? String(value.days) : '',
});

/** Percent and days of the cash discount, beside the payment days. */
@Component({
  selector: 'nabs-cash-discount-fields',
  imports: [HlmInput, HlmLabel, ReactiveFormsModule],
  host: { class: 'grid min-w-0 gap-1' },
  template: `
    <div class="grid grid-cols-2 items-end gap-3" [formGroup]="group()">
      <div class="grid gap-1.5">
        <label hlmLabel [for]="prefix() + '-percent'">{{
          t()('cashDiscountPercent')
        }}</label>
        <input
          hlmInput
          formControlName="percent"
          inputmode="decimal"
          autocomplete="off"
          maxlength="6"
          [id]="prefix() + '-percent'"
          [attr.aria-invalid]="wrong() || null"
          [attr.aria-describedby]="prefix() + '-hint'"
        />
      </div>
      <div class="grid gap-1.5">
        <label hlmLabel [for]="prefix() + '-days'">{{
          t()('cashDiscountDays')
        }}</label>
        <input
          hlmInput
          formControlName="days"
          inputmode="numeric"
          autocomplete="off"
          maxlength="3"
          [id]="prefix() + '-days'"
          [attr.aria-invalid]="wrong() || null"
          [attr.aria-describedby]="prefix() + '-hint'"
        />
      </div>
    </div>
    <small
      [id]="prefix() + '-hint'"
      [class]="wrong() ? 'text-destructive' : 'text-muted-foreground'"
      >{{ t()(wrong() ? 'cashDiscountInvalid' : 'cashDiscountHint') }}</small
    >
  `,
})
export class CashDiscountFields {
  protected readonly t = inject(Preferences).t;
  readonly group = input.required<ReturnType<typeof cashDiscountGroup>>();
  /** Begins the element IDs. */
  readonly prefix = input.required<string>();
  readonly wrong = input(false);
}
