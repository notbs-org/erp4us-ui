import type { Message } from './messages';

const owners: Record<string, Message> = {
  sales: 'salesModule',
  'sales-invoice': 'salesInvoiceList',
  procurement: 'purchaseDirectory',
  inventory: 'warehouseWorkspace',
  manufacturing: 'manufacturing',
  documents: 'documentsDirectory',
  'master-data': 'masterData',
};

/** Names the owners a file or board could not read, or nothing. Invoices a
 * person has no right to read are not missing for them. */
export function incompleteNotice(
  t: (key: Message) => string,
  parts: readonly string[],
  canReadInvoices: boolean,
): string {
  const missing = parts.filter(
    (part) => part !== 'sales-invoice' || canReadInvoices,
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
