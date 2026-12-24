import { assemblyGrants } from './assembly-order-api';
import { mailGrants } from './mail-api';
import type { Message } from './messages';
import { invoiceGrants } from './sales-invoice-api';
import { quotationGrants } from './sales-quotation-api';

const owners: Record<string, Message> = {
  sales: 'salesModule',
  'sales-invoice': 'salesInvoiceList',
  'sales-quotation': 'salesQuotationList',
  procurement: 'purchaseDirectory',
  inventory: 'warehouseWorkspace',
  manufacturing: 'manufacturing',
  documents: 'documentsDirectory',
  'master-data': 'masterData',
};

const needed: Record<string, string> = {
  'sales-invoice': invoiceGrants.read,
  'sales-quotation': quotationGrants.read,
  documents: mailGrants.read,
  manufacturing: assemblyGrants.read,
};

/** Names the owners a file or board could not read, or nothing. What a person
 * has no right to read is not missing for them. */
export function incompleteNotice(
  t: (key: Message) => string,
  parts: readonly string[],
  permissions: readonly string[] = [],
): string {
  const missing = parts.filter(
    (part) => !needed[part] || permissions.includes(needed[part]),
  );
  return missing.length
    ? t('recordIncomplete').replace(
        '{parts}',
        missing
          .map((part) => (owners[part] ? t(owners[part]) : part))
          .join(', '),
      )
    : '';
}
