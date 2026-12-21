import { isArticleId } from './article-api';

export const purchaseDirectoryRoute = '/purchase-orders';

const purchaseOrderNumberPattern = /^PO-[0-9]{8,19}(?![\s\S])/;
export const isPurchaseOrderNumber = (value: string) =>
  purchaseOrderNumberPattern.test(value);

export const isPurchaseRecordId = (value: unknown): value is string =>
  typeof value === 'string' &&
  isArticleId(value) &&
  value !== '00000000-0000-0000-0000-000000000000';

/** A purchase order is opened by its number or its ID. */
export function purchaseOrderReference(reference: string) {
  if (purchaseOrderNumberPattern.test(reference)) return reference;
  if (isPurchaseRecordId(reference)) return reference.toLowerCase();
  return null;
}
