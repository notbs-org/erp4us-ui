import { typedDecimal } from './typed-number';

/** Skonto: percent off for paying within so many days. */
export type CashDiscount = { percent: string; days: number };

export function decodeCashDiscount(value: unknown): CashDiscount | null {
  if (value === null || typeof value !== 'object') return null;
  const { percent, days } = value as Record<string, unknown>;
  return typeof percent === 'string' &&
    /^\d{1,2}(?:\.\d{1,2})?$/.test(percent) &&
    typeof days === 'number' &&
    Number.isInteger(days)
    ? { percent, days }
    : null;
}

export const sameCashDiscount = (
  a: CashDiscount | null | undefined,
  b: CashDiscount | null | undefined,
) => a?.percent === b?.percent && a?.days === b?.days;

/** What a person typed: a discount, null for none, or undefined when it cannot
 * be one, e.g. because it runs longer than the payment term. */
export function typedCashDiscount(
  typed: { percent: string; days: string },
  paymentDays: number,
  german: boolean,
): CashDiscount | null | undefined {
  const days = typed.days.trim();
  if (!typed.percent.trim() && !days) return null;
  const percent = typedDecimal(typed.percent, german, 2);
  return percent &&
    Number(percent) > 0 &&
    Number(percent) < 100 &&
    /^[1-9]\d{0,2}$/.test(days) &&
    Number(days) <= paymentDays
    ? { percent, days: Number(days) }
    : undefined;
}
