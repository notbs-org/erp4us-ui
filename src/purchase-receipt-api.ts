interface ReceiptItem {
  sku: string;
  revision: string | null;
  unit: 'EA';
}

export interface ReceiptSourceLine extends ReceiptItem {
  purchase_order_id: string;
  purchase_line_id: string;
  ordered_pieces: string;
}

export const receiptRead = 'inventory.purchase-receipt.read';
export const receiptSourceRead =
  'procurement.purchase-order.receipt-source.read';

const object = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const matches = (v: unknown, pattern: RegExp): v is string =>
  typeof v === 'string' && pattern.test(v);
export const receiptId = (v: unknown): v is string =>
  matches(v, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?![\s\S])/) &&
  v !== '00000000-0000-0000-0000-000000000000';
export const receiptPieces = (v: unknown): v is string =>
  matches(v, /^(?:[1-9][0-9]{0,5}|1000000)(?![\s\S])/);
export const receiptLineKey = (line: ReceiptSourceLine) =>
  `${line.purchase_order_id}/${line.purchase_line_id}`;

function decodeReceiptItem(row: unknown): ReceiptItem | null {
  if (!object(row)) return null;
  const { sku, revision, unit } = row;
  if (
    !matches(sku, /^[A-Z0-9-]{1,64}(?![\s\S])/) ||
    (revision !== null &&
      !matches(revision, /^[A-Za-z0-9._-]{1,32}(?![\s\S])/)) ||
    unit !== 'EA'
  )
    return null;
  return { sku, revision, unit };
}

export function decodeReceiptSourceLine(
  row: unknown,
): ReceiptSourceLine | null {
  if (!object(row)) return null;
  const item = decodeReceiptItem(row);
  const { purchase_order_id, purchase_line_id, ordered_pieces } = row;
  if (
    !item ||
    !receiptId(purchase_order_id) ||
    !receiptId(purchase_line_id) ||
    !receiptPieces(ordered_pieces)
  )
    return null;
  return {
    purchase_order_id,
    purchase_line_id,
    ...item,
    ordered_pieces,
  };
}
