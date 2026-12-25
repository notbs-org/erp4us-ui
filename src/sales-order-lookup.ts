import type { LookupHit } from './lookup';
import { listPartners } from './partner-api';
import { readRecordHits, recordNumberQuery } from './record-number-search';
import { readSalesDirectory } from './sales-directory-api';

/** Confirmed orders by their number, its digits, or their customer. */
export async function findSalesOrders(
  text: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<LookupHit<string>[]> {
  const query = recordNumberQuery(
    /^[0-9]{1,8}$/.test(text) ? `SO-${text}` : text,
  );
  if (query) {
    const read = await readRecordHits(
      query,
      { 'sales-order': true },
      {},
      headers,
      signal,
    );
    return read.items.flatMap(({ kind, id, number, detail }) =>
      kind === 'sales-order' && id
        ? [{ key: id, label: number, detail, value: id.toLowerCase() }]
        : [],
    );
  }
  if (text.length < 2) return [];
  const customers = await listPartners(
    headers,
    signal,
    { role: 'customer', sort: 'name', text },
    null,
    3,
  );
  if (customers.kind !== 'ready') return [];
  const found = await Promise.all(
    customers.items.map(({ id }) =>
      readSalesDirectory(
        headers,
        signal,
        { field: 'customer_id', value: id },
        undefined,
        5,
      ),
    ),
  );
  return found.flatMap((read) =>
    read.kind === 'ready'
      ? read.page.items.flatMap(({ order }) =>
          order.orderNumber
            ? [
                {
                  key: order.id,
                  label: order.orderNumber,
                  detail: [order.customer.name, order.lines[0]?.name]
                    .filter(Boolean)
                    .join(' · '),
                  value: order.id,
                },
              ]
            : [],
        )
      : [],
  );
}
