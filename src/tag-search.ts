import { bomExplorerRoute, readBomDirectory } from './bom-explorer-api';
import { documentsRoute, listDocuments } from './documents-api';
import type { Message } from './messages';
import { listOrderPurchaseOrders } from './order-purchasing-api';
import { purchaseDirectoryRoute } from './purchase-directory-api';
import { salesOrdersRoute } from './sales-api';
import { readSalesDirectory } from './sales-directory-api';
import {
  listQuotations,
  quotationParty,
  salesQuotationsRoute,
} from './sales-quotation-api';

export interface TaggedHit {
  kind: Message;
  title: string;
  detail: string;
  route: unknown[];
  query: Record<string, string>;
}

const shown = 4;

/** Records of every kind the session may read that carry the tag. Articles
 * and partners come from their own searches; this reads the rest. Each owner
 * answers for its own records; an owner that cannot answer is left out. */
export async function readTaggedHits(
  tag: string,
  can: {
    quotations: boolean;
    orders: boolean;
    purchaseOrders: boolean;
    boms: boolean;
    documents: boolean;
  },
  scope: Record<string, string>,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<TaggedHit[]> {
  const [quotations, orders, purchases, boms, documents] = await Promise.all([
    can.quotations
      ? listQuotations(headers, signal, undefined, { tag }).catch(() => null)
      : null,
    can.orders
      ? readSalesDirectory(headers, signal, { field: 'tag', value: tag }).catch(
          () => null,
        )
      : null,
    can.purchaseOrders
      ? listOrderPurchaseOrders({ tag, limit: shown }, headers, signal).catch(
          () => null,
        )
      : null,
    can.boms
      ? readBomDirectory(
          { headers, signal, current: () => !signal.aborted },
          { q: `#${tag}`, status: 'all', asOf: '', sort: 'sku' },
          null,
          shown,
        ).catch(() => null)
      : null,
    can.documents
      ? listDocuments(
          { q: `#${tag}` },
          headers,
          signal,
          undefined,
          shown,
        ).catch(() => null)
      : null,
  ]);
  const hits: TaggedHit[] = [];
  if (quotations?.kind === 'ready')
    for (const item of quotations.items.slice(0, shown))
      hits.push({
        kind: 'tagKindQuotation',
        title:
          item.issuance?.number ??
          item.offer.customer?.code ??
          quotationParty(item.offer),
        detail: item.offer.customer?.name ?? '',
        route: [salesQuotationsRoute, item.id],
        query: scope,
      });
  if (orders?.kind === 'ready')
    for (const row of orders.page.items.slice(0, shown))
      hits.push({
        kind: 'tagKindOrder',
        title: row.order.orderNumber ?? row.order.customer.code,
        detail: row.order.customer.name,
        route: [salesOrdersRoute, row.order.orderNumber ?? row.order.id],
        query:
          orders.source === 'combined' || row.kind === 'partial-delivery'
            ? { ...scope, kind: row.kind }
            : scope,
      });
  if (purchases?.kind === 'ok')
    for (const order of purchases.value.items.slice(0, shown))
      hits.push({
        kind: 'tagKindPurchaseOrder',
        title: order.number ?? order.supplier.name,
        detail: order.supplier.name,
        route: [purchaseDirectoryRoute, order.number ?? order.id],
        query: scope,
      });
  if (boms && 'value' in boms)
    for (const item of boms.value.items.slice(0, shown))
      hits.push({
        kind: 'tagKindBom',
        title: item.identifier,
        detail: item.name,
        route: [bomExplorerRoute, item.sku, item.revision],
        query: scope,
      });
  if (documents?.ok)
    for (const item of documents.value.items.slice(0, shown))
      hits.push({
        kind: 'tagKindDocument',
        title: item.title,
        detail: item.current.file_name,
        route: [documentsRoute, item.document_id],
        query: scope,
      });
  return hits;
}
