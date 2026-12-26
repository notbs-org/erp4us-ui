import type { Message } from './messages';
import type {
  Deduction,
  InvoiceDiscount,
  InvoiceTotals,
  ServicePeriod,
} from './sales-invoice-api';
import { isTaxFree, taxCaseLabels } from './tax-case';

/** A tax row of an invoice in words: the rate, or why there is no VAT. */
export function taxText(
  t: (key: Message) => string,
  format: { percent(value: string): string; money(amount: string): string },
  tax: InvoiceTotals['taxes'][number],
  within: boolean,
) {
  return isTaxFree(tax.taxCase)
    ? t('taxCaseFreeOn')
        .replace('{case}', t(taxCaseLabels[tax.taxCase]))
        .replace('{amount}', format.money(tax.taxable))
    : t(within ? 'invoiceVatWithin' : 'invoiceVatAt')
        .replace('{percent}', format.percent(tax.percent))
        .replace('{amount}', format.money(tax.taxable));
}

/** `2 % Skonto bis 05.01.2027: 23,80 EUR`. */
export function cashDiscountText(
  t: (key: Message) => string,
  format: {
    percent(value: string): string;
    money(amount: string): string;
    date(value: string): string;
  },
  { percent, until, amount }: InvoiceDiscount,
) {
  return t('cashDiscountUntil')
    .replace('{percent}', format.percent(percent))
    .replace('{date}', format.date(until))
    .replace('{amount}', format.money(amount));
}

/** `abzüglich Abschlagsrechnung INV-00000007 vom 05.01.2027`. */
export const deductionText = (
  t: (key: Message) => string,
  format: { date(value: string): string },
  { number, issuedAt }: Pick<Deduction, 'number' | 'issuedAt'>,
) =>
  t('invoiceDeduction')
    .replace('{number}', number)
    .replace('{date}', format.date(issuedAt.slice(0, 10)));

/** `01.01.2027 bis 31.12.2027`. */
export function periodText(
  t: (key: Message) => string,
  format: { date(value: string): string },
  { from, to }: ServicePeriod,
) {
  return t('invoicePeriodDays')
    .replace('{from}', format.date(from))
    .replace('{to}', format.date(to));
}
