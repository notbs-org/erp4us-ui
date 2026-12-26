import type { Message } from './messages';
import type { InvoiceDiscount, InvoiceTotals } from './sales-invoice-api';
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
