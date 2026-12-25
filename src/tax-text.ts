import type { Message } from './messages';
import type { InvoiceTotals } from './sales-invoice-api';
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
