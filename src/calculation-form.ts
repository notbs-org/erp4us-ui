import type { CostInput, CostKind, Eur, Rate } from './calculation-api';

// What a person types in the calculation, turned into the exact text Sales
// expects. Nothing is computed here.

/** A typed number as canonical decimal text (`1.250,5` is `1250.5` in German,
 * `1,250.5` in English), or null. Not negative. */
export function typedDecimal(
  typed: string,
  german: boolean,
  decimals: number,
): string | null {
  const text = typed.trim().replace(/[\s\u00a0]/g, '');
  const grouped = german
    ? /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/
    : /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/;
  const plain = grouped.test(text)
    ? text.replaceAll(german ? '.' : ',', '')
    : text;
  const match = /^0*(\d{1,15})(?:[.,](\d+))?$/.exec(plain);
  if (!match) return null;
  const fraction = (match[2] ?? '').replace(/0+$/, '');
  if (fraction.length > decimals) return null;
  return fraction ? `${match[1]}.${fraction}` : match[1];
}

/** A typed amount as Sales' EUR money with its cents, or null. */
export function typedEur(typed: string, german: boolean): Eur | null {
  const text = typedDecimal(typed, german, 2);
  if (text === null) return null;
  const [whole, fraction = ''] = text.split('.');
  return { amount: `${whole}.${fraction.padEnd(2, '0')}`, currency: 'EUR' };
}

/** A decimal text of Sales the way a person types it: `87,5` in German. */
export const shownDecimal = (value: string | undefined, german: boolean) => {
  const text = (value ?? '').includes('.')
    ? (value ?? '').replace(/\.?0+$/, '')
    : (value ?? '');
  return german ? text.replace('.', ',') : text;
};

export interface TypedCost {
  kind: CostKind;
  sku: string;
  bom: string;
  title: string;
  quantity: string;
  unit: string;
  costRate: string;
  chargeRate: string;
  amount: string;
  note: string;
}

export type CostProblem = 'title' | 'quantity' | 'rate';

/** The cost line the form describes, or what is wrong with it. */
export function costFromForm(
  id: string,
  typed: TypedCost,
  german: boolean,
): CostInput | { problem: CostProblem } {
  const { kind } = typed;
  const title = typed.title.trim();
  const note = typed.note.trim();
  const sku = kind === 'other' ? '' : typed.sku;
  if (!title && !sku) return { problem: 'title' };
  const common = {
    id,
    kind,
    ...(title ? { title } : {}),
    ...(note ? { note } : {}),
  };
  if (kind === 'other') {
    if (!typed.amount.trim()) return common;
    const amount = typedEur(typed.amount, german);
    return amount ? { ...common, amount } : { problem: 'rate' };
  }
  const { unit } = typed;
  // Nobody knows the hours yet: the line stays as a reminder.
  if (
    !typed.quantity.trim() &&
    !typed.costRate.trim() &&
    !typed.chargeRate.trim()
  )
    return {
      ...common,
      ...(sku ? { sku } : {}),
      ...(sku && kind === 'material' && typed.bom
        ? { bom_revision: typed.bom }
        : {}),
    };
  const value = typedDecimal(typed.quantity, german, unit === 'H' ? 2 : 6);
  const whole = unit === 'LS' || typed.bom !== '';
  if (value === null || !Number(value) || (whole && value.includes('.')))
    return { problem: 'quantity' };
  const rate = (text: string): Rate | undefined | null => {
    if (!text.trim()) return undefined;
    const amount = typedDecimal(text, german, 6);
    return amount === null
      ? null
      : { amount, currency: 'EUR', per: { value: '1', unit } };
  };
  const cost_rate = rate(typed.costRate);
  const charge_rate = kind === 'labour' ? rate(typed.chargeRate) : undefined;
  if (cost_rate === null || charge_rate === null) return { problem: 'rate' };
  return {
    ...common,
    ...(sku ? { sku } : {}),
    ...(sku && kind === 'material' && typed.bom
      ? { bom_revision: typed.bom }
      : {}),
    quantity: { value, unit },
    ...(cost_rate ? { cost_rate } : {}),
    ...(charge_rate ? { charge_rate } : {}),
  };
}
