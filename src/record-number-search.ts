import {
  assemblyOrdersRoute,
  isAssemblyNumber,
  listAssemblyOrders,
} from './assembly-order-api';
import type { Message } from './messages';
import {
  isPurchaseOrderNumber,
  purchaseDirectoryRoute,
} from './purchase-directory-api';
import { isOrderNumber, salesOrdersRoute } from './sales-api';
import {
  listOrderPurchaseOrders,
  readOrderPurchaseOrder,
} from './order-purchasing-api';
import {
  findDeliveryNoteOrder,
  isDeliveryNoteNumber,
  readSalesDirectory,
} from './sales-directory-api';
import {
  findInvoice,
  isInvoiceNumber,
  salesInvoicesRoute,
} from './sales-invoice-api';
import {
  isQuotationNumber,
  listQuotations,
  salesQuotationsRoute,
  quotationParty,
} from './sales-quotation-api';

type NumberKind =
  | 'quotation'
  | 'sales-order'
  | 'purchase-order'
  | 'delivery-note'
  | 'sales-invoice'
  | 'assembly-order';
/** Hits by business number, and delivered units by exact serial number. */
export type RecordNumberKind = NumberKind | 'delivered-unit';

export interface RecordNumberQuery {
  kind: NumberKind;
  // What was typed, normalized: `SQ-0000` matches every number it starts.
  prefix: string;
  // The one number the digits name once padded, such as SQ-00000012.
  exact: string | null;
}

export interface RecordHit {
  kind: RecordNumberKind;
  number: string;
  /** The record's ID, for links that store a record and not its number. */
  id?: string;
  detail: string;
  route: unknown[];
  query: Record<string, string>;
  fragment?: string;
}

const kinds = {
  SQ: { kind: 'quotation', valid: isQuotationNumber },
  SO: { kind: 'sales-order', valid: isOrderNumber },
  PO: { kind: 'purchase-order', valid: isPurchaseOrderNumber },
  // A delivery note opens the order it was shipped for.
  DN: { kind: 'delivery-note', valid: isDeliveryNoteNumber },
  INV: { kind: 'sales-invoice', valid: isInvoiceNumber },
  AO: { kind: 'assembly-order', valid: isAssemblyNumber },
} as const;

export const recordNumberTitles: Record<RecordNumberKind, Message> = {
  quotation: 'salesQuotations',
  'sales-order': 'salesOrders',
  'purchase-order': 'purchaseDirectory',
  'delivery-note': 'searchDeliveryNotes',
  'sales-invoice': 'salesInvoiceList',
  'assembly-order': 'assemblyOrders',
  'delivered-unit': 'deliveredUnits',
};

// Business numbers typed into the Workspace search: SQ-, SO-, PO-, DN-, INV- or
// AO- with none or some digits (a bare "so" stays a word). Digits with a non-zero one are padded to the owners'
// eight places, so `so-7` names SO-00000007.
export function recordNumberQuery(text: string): RecordNumberQuery | null {
  const match = /^(SQ|SO|PO|DN|INV|AO)(?=[-0-9])-?([0-9]{0,19})$/iu.exec(
    text.trim(),
  );
  if (!match) return null;
  const code = match[1].toUpperCase() as keyof typeof kinds;
  const { kind, valid } = kinds[code];
  const digits = match[2];
  const padded = `${code}-${digits.padStart(8, '0')}`;
  return {
    kind,
    prefix: `${code}-${digits}`,
    exact: /[1-9]/u.test(digits) && valid(padded) ? padded : null,
  };
}

const shown = 4;

// Sales quotations filter by number prefix. Orders list numbers only exactly,
// so a prefix narrows their first page and the padded number is read exactly.
// Delivery notes, invoices and assembly orders are only found exactly.
// Hits never claim a complete search.
export async function readRecordHits(
  query: RecordNumberQuery,
  can: Partial<Record<NumberKind, boolean>>,
  scope: Record<string, string>,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<{ items: RecordHit[]; more: boolean }> {
  if (!can[query.kind]) return { items: [], more: false };
  const matches = (number: string | null | undefined): number is string =>
    !!number && (number === query.exact || number.startsWith(query.prefix));
  const hits: RecordHit[] = [];
  const add = (hit: RecordHit) => {
    if (!hits.some((known) => known.number === hit.number)) hits.push(hit);
  };
  let unread = false;
  if (query.kind === 'quotation') {
    const reads = await Promise.all([
      query.exact
        ? listQuotations(headers, signal, undefined, {
            quotation_number: query.exact,
          })
        : null,
      listQuotations(headers, signal, undefined, {
        number_prefix: query.prefix,
      }),
    ]);
    unread = reads[1].kind === 'ready' && reads[1].next !== null;
    for (const page of reads)
      if (page?.kind === 'ready')
        for (const item of page.items) {
          const number = item.issuance?.number;
          if (matches(number))
            add({
              kind: query.kind,
              number,
              id: item.id,
              detail: quotationParty(item.offer),
              route: [salesQuotationsRoute, number ?? item.id],
              query: scope,
            });
        }
  } else if (query.kind === 'delivery-note') {
    const order = query.exact
      ? await findDeliveryNoteOrder(query.exact, headers, signal)
      : null;
    if (order && query.exact)
      add({
        kind: query.kind,
        number: query.exact,
        id: order.id,
        detail: [order.number, order.customer].filter(Boolean).join(' · '),
        route: [salesOrdersRoute, order.number ?? order.id],
        query: scope,
      });
  } else if (query.kind === 'sales-invoice') {
    const read = query.exact
      ? await findInvoice(query.exact, headers, signal)
      : null;
    if (read?.kind === 'ok')
      add({
        kind: query.kind,
        number: read.value.number,
        id: read.value.id,
        detail: read.value.customer.name,
        route: [salesInvoicesRoute, read.value.id],
        query: scope,
      });
  } else if (query.kind === 'assembly-order') {
    const read = query.exact
      ? await listAssemblyOrders(headers, signal, { number: query.exact })
      : null;
    for (const order of read?.kind === 'ok' ? read.value.items : [])
      add({
        kind: query.kind,
        number: order.number,
        id: order.id,
        detail: order.articleName ?? order.sku,
        route: [assemblyOrdersRoute, order.id],
        query: scope,
      });
  } else if (query.kind === 'sales-order') {
    const reads = await Promise.all([
      query.exact
        ? readSalesDirectory(headers, signal, {
            field: 'order_number',
            value: query.exact,
          })
        : null,
      readSalesDirectory(headers, signal, null),
    ]);
    for (const read of reads)
      if (read?.kind === 'ready')
        for (const row of read.page.items) {
          const number = row.order.orderNumber;
          if (matches(number))
            add({
              kind: query.kind,
              number,
              id: row.order.id,
              detail: row.order.customer.name,
              route: [salesOrdersRoute, number],
              query:
                read.source === 'combined'
                  ? { ...scope, kind: row.kind }
                  : scope,
            });
        }
  } else {
    // Orders raised for Sales orders and stock: the exact number, then the
    // first page.
    const [exact, raised] = await Promise.all([
      query.exact ? readOrderPurchaseOrder(query.exact, headers, signal) : null,
      listOrderPurchaseOrders({ limit: 50 }, headers, signal),
    ]);
    for (const order of [
      ...(exact?.kind === 'ok' ? [exact.value] : []),
      ...(raised.kind === 'ok' ? raised.value.items : []),
    ])
      if (matches(order.number))
        add({
          kind: query.kind,
          number: order.number,
          id: order.id,
          detail: order.supplier.name,
          route: [purchaseDirectoryRoute, order.number],
          query: scope,
        });
  }
  hits.sort(
    (a, b) =>
      Number(b.number === query.exact) - Number(a.number === query.exact) ||
      a.number.localeCompare(b.number),
  );
  return {
    items: hits.slice(0, shown),
    more: unread || hits.length > shown,
  };
}
