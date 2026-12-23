// How long an article really took to arrive (core
// `GET /v1/procurement/delivery-times`). Synthetic only: the received orders of
// the simulation carry no receipt date, so each took a fixed number of days.
export const deliveryTimesPath = '/v1/procurement/delivery-times';
const took = [12, 9, 16];

export function deliveryTimes(purchaseOrders, query) {
  const sku = query.get('sku');
  const deliveries = purchaseOrders
    .filter(
      (entry) =>
        entry.state === 'received' &&
        entry.lines.some((line) => line.sku === sku),
    )
    .map((entry, index) => {
      const days = took[index % took.length];
      const issued = entry.issued_at.slice(0, 10);
      return {
        purchase_order_id: entry.purchase_order_id,
        purchase_order_number: entry.purchase_order_number,
        supplier: entry.supplier,
        issued_on: issued,
        received_on: new Date(Date.parse(issued) + days * 864e5)
          .toISOString()
          .slice(0, 10),
        days,
      };
    })
    .sort((a, b) => b.received_on.localeCompare(a.received_on));
  const days = deliveries
    .map((delivery) => delivery.days)
    .sort((a, b) => a - b);
  const middle = Math.floor(days.length / 2);
  return {
    status: 200,
    json: {
      sku,
      usual_days: !days.length
        ? null
        : days.length % 2
          ? days[middle]
          : Math.ceil((days[middle - 1] + days[middle]) / 2),
      shortest_days: days.at(0) ?? null,
      longest_days: days.at(-1) ?? null,
      deliveries,
    },
  };
}
