import { sameTag } from './tag-values';
import { readBoundedJson } from './bounded-json';
import {
  decodePartialOrder,
  readPartialOrder,
  type PartialOrder,
} from './partial-order-api';
import {
  decodeSalesRow,
  isDirectoryId,
  isOrderNumber,
  listLegacySalesOrders,
  listSalesOrders,
  matchesSalesFilter,
  requestSales,
  salesDirectoryPageSize,
  SalesHttpError,
  type SalesFilter,
  type SalesOrder,
  salesMoney,
} from './sales-api';

// The combined directory says which orders are late and lists them first
// (core#858); older sources leave `late` to the browser.
export type SalesDirectoryRow =
  | { kind: 'legacy'; order: SalesOrder; late?: boolean }
  | { kind: 'partial-delivery'; order: PartialOrder; total?: string };

type DirectorySource = 'combined' | 'legacy-directory' | 'legacy-list';
export type SalesDirectoryCursor = { source: DirectorySource; after: string };
export type SalesDirectoryPage = {
  items: SalesDirectoryRow[];
  next: SalesDirectoryCursor | null;
};
type DirectoryResult =
  | { kind: 'ready'; page: SalesDirectoryPage; source: DirectorySource }
  | { kind: 'unsupported' | 'denied' | 'unavailable' | 'ambiguous' };

const combinedPath = '/v1/sales/order-directory/combined';

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function decodeRow(
  value: unknown,
  filter: SalesFilter | null,
): SalesDirectoryRow | null {
  if (!object(value)) return null;
  const { kind, order_number: number, order: snapshot, late } = value;
  if (
    (number !== null && !isOrderNumber(number)) ||
    (late !== undefined && typeof late !== 'boolean') ||
    !object(snapshot) ||
    !isDirectoryId(snapshot.id) ||
    snapshot.id !== snapshot.id.toLowerCase()
  )
    return null;
  if (kind === 'legacy') {
    const order = decodeSalesRow(snapshot, number);
    return order && matchesSalesFilter(order, filter)
      ? { kind, order, ...(late === undefined ? {} : { late }) }
      : null;
  }
  if (kind !== 'partial-delivery') return null;
  const order = decodePartialOrder(snapshot, snapshot.id);
  const { currency } = snapshot;
  const total = salesMoney(snapshot.total);
  if (
    !order ||
    !order.customer.id ||
    order.orderNumber !== number ||
    currency !== 'EUR' ||
    total === null
  )
    return null;
  if (filter) {
    const values = {
      order_number: order.orderNumber,
      order_id: order.id,
      customer_id: order.customer.id.toLowerCase(),
      customer_code: order.customer.code,
    };
    const matches =
      filter.field === 'sku'
        ? order.lines.some((line) => line.sku === filter.value)
        : filter.field === 'tag'
          ? order.tags.some((tag) => sameTag(tag, filter.value))
          : values[filter.field] === filter.value;
    if (!matches) return null;
  }
  return { kind, order, total };
}

export const isDeliveryNoteNumber = (value: string) =>
  /^DN-(?!0{8}$)\d{8,19}$/.test(value);

/** The order a delivery note was shipped for (sales 4.25). */
export async function findDeliveryNoteOrder(
  note: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<{ id: string; number: string | null; customer: string } | null> {
  try {
    const query = new URLSearchParams({ delivery_note_number: note });
    const response = await requestSales(
      `/v1/sales/order-directory?${query}`,
      headers,
      signal,
    );
    if (!response.ok) return null;
    const body = await readBoundedJson(response, 64 * 1024);
    const entry =
      object(body) && Array.isArray(body.items) ? body.items[0] : null;
    if (!object(entry) || !object(entry.order)) return null;
    const { id, customer } = entry.order;
    return isDirectoryId(id) &&
      object(customer) &&
      typeof customer.name === 'string'
      ? {
          id: id.toLowerCase(),
          number: isOrderNumber(entry.order_number) ? entry.order_number : null,
          customer: customer.name,
        }
      : null;
  } catch {
    return null;
  }
}

async function readCombinedDirectory(
  headers: Record<string, string>,
  signal: AbortSignal,
  filter: SalesFilter | null,
  after?: string,
  limit = salesDirectoryPageSize,
): Promise<DirectoryResult> {
  const source = 'combined';
  const query = new URLSearchParams({ limit: String(limit) });
  if (filter) query.set(filter.field, filter.value);
  if (after) query.set('after', after);
  try {
    const response = await requestSales(
      `${combinedPath}?${query}`,
      headers,
      signal,
    );
    if (response.status === 401 || response.status === 403)
      return { kind: 'denied' };
    if (response.status === 404 || response.status === 405)
      return { kind: 'unsupported' };
    const exactNumber = filter?.field === 'order_number';
    if (exactNumber && response.status === 409) {
      const body = await readBoundedJson(response, 1024);
      return object(body) && body.code === 'ambiguous_order_number'
        ? { kind: 'ambiguous' }
        : { kind: 'unavailable' };
    }
    if (!response.ok) return { kind: 'unavailable' };
    const body = await readBoundedJson(response, 512 * 1024);
    if (
      !object(body) ||
      !Array.isArray(body.items) ||
      body.items.length > limit ||
      (exactNumber && (body.items.length > 1 || body.next_after !== null))
    )
      return { kind: 'unavailable' };
    const items: SalesDirectoryRow[] = [];
    const identities = new Set<string>();
    for (const raw of body.items) {
      const row = decodeRow(raw, filter);
      if (!row) return { kind: 'unavailable' };
      const identity = `${row.order.id}:${row.kind}`;
      if (identities.has(identity)) return { kind: 'unavailable' };
      identities.add(identity);
      items.push(row);
    }
    const cursor = body.next_after;
    if (
      cursor !== null &&
      (typeof cursor !== 'string' ||
        !cursor.length ||
        cursor.length > 128 ||
        cursor === after ||
        !items.length)
    )
      return { kind: 'unavailable' };
    const next = cursor === null ? null : ({ source, after: cursor } as const);
    return { kind: 'ready', source, page: { items, next } };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function readSalesDirectory(
  headers: Record<string, string>,
  signal: AbortSignal,
  filter: SalesFilter | null,
  cursor?: SalesDirectoryCursor,
  limit = salesDirectoryPageSize,
): Promise<DirectoryResult> {
  if (!cursor || cursor.source === 'combined') {
    const result = await readCombinedDirectory(
      headers,
      signal,
      filter,
      cursor?.after,
      limit,
    );
    // Never switch owners/representations partway through pagination or on a failed read.
    if (result.kind !== 'unsupported' || cursor || signal.aborted)
      return result;
  }
  if (cursor?.source !== 'legacy-list') {
    const result = await listSalesOrders(
      headers,
      signal,
      filter,
      cursor?.after,
      limit,
    );
    if (result.kind === 'ready') {
      if (
        filter?.field === 'order_id' &&
        !result.page.items.length &&
        !cursor &&
        !signal.aborted
      ) {
        const partial = await readPartialOrder(filter.value, headers, signal);
        if (partial.kind === 'ok')
          return {
            kind: 'ready',
            source: 'legacy-directory',
            page: {
              items: [{ kind: 'partial-delivery', order: partial.value }],
              next: null,
            },
          };
        if (partial.kind !== 'missing')
          return { kind: partial.kind === 'denied' ? 'denied' : 'unavailable' };
      }
      return legacyPage('legacy-directory', result.page);
    }
    if (result.kind !== 'unsupported' || filter || cursor || signal.aborted)
      return result;
  }
  try {
    return legacyPage(
      'legacy-list',
      await listLegacySalesOrders(headers, signal, cursor?.after),
    );
  } catch (error) {
    return {
      kind:
        error instanceof SalesHttpError &&
        (error.status === 401 || error.status === 403)
          ? 'denied'
          : 'unavailable',
    };
  }
}

function legacyPage(
  source: 'legacy-directory' | 'legacy-list',
  page: Awaited<ReturnType<typeof listLegacySalesOrders>>,
): DirectoryResult {
  return {
    kind: 'ready',
    source,
    page: {
      items: page.items.map((order) => ({ kind: 'legacy', order })),
      next: page.next_after ? { source, after: page.next_after } : null,
    },
  };
}
