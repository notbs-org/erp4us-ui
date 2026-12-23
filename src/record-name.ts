import { readOrderPurchaseOrder } from './order-purchasing-api';
import { readPartner } from './partner-api';
import { readSalesOrder } from './sales-api';
import { readQuotation } from './sales-quotation-api';

/** What people call a record that is known only by its ID: the number of an
 * order, the code and name of a partner. Null when the record has none yet
 * or cannot be read. */
export async function readRecordName(
  kind: string,
  id: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<string | null> {
  switch (kind) {
    case 'sales-order': {
      const read = await readSalesOrder(id, headers, signal);
      return read.kind === 'found' ? (read.order.orderNumber ?? null) : null;
    }
    case 'sales-quotation': {
      const read = await readQuotation(id, headers, signal);
      return read.kind === 'found'
        ? (read.quotation.issuance?.number ?? null)
        : null;
    }
    case 'order-purchase-order': {
      const read = await readOrderPurchaseOrder(id, headers, signal);
      return read.kind === 'ok' ? read.value.number : null;
    }
    case 'partner': {
      const read = await readPartner(headers, signal, id);
      return read.kind === 'ready'
        ? `${read.partner.code} · ${read.partner.name}`
        : null;
    }
    default:
      return null;
  }
}
