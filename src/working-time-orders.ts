import { listPartners } from './partner-api';
import {
  readSalesDirectory,
  type SalesDirectoryRow,
} from './sales-directory-api';
import type { WorkSubject } from './working-time-api';

const most = 5;

/** The orders under way of customers whose name or code has the text: people
 * know for whom they work, not the number. */
export async function ordersOfCustomers(
  text: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  date: (day: string) => string,
): Promise<WorkSubject[]> {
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
      readSalesDirectory(headers, signal, { field: 'customer_id', value: id }),
    ),
  );
  return confirmed(
    found.flatMap((orders) =>
      orders.kind === 'ready' ? orders.page.items : [],
    ),
    date,
  );
}

/** Orders under way, for somebody who recorded nothing yet. */
export async function ordersUnderWay(
  headers: Record<string, string>,
  signal: AbortSignal,
  date: (day: string) => string,
) {
  const found = await readSalesDirectory(headers, signal, null);
  return found.kind === 'ready' ? confirmed(found.page.items, date) : [];
}

function confirmed(
  rows: readonly SalesDirectoryRow[],
  date: (day: string) => string,
): WorkSubject[] {
  return rows
    .flatMap(({ order }) =>
      order.status === 'confirmed' && order.orderNumber
        ? [
            {
              kind: 'sales_order' as const,
              id: order.id,
              number: order.orderNumber,
              label: [
                order.customer.name,
                order.lines[0]?.name,
                order.deliveryDate && date(order.deliveryDate),
              ]
                .filter(Boolean)
                .join(' · '),
            },
          ]
        : [],
    )
    .slice(0, most);
}
