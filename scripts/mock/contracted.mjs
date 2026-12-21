// Fills what Sales always states on an order (sales-v1 Snapshot) where a
// scenario leaves it out, so the sandbox answers as the service publishes.

const at = '2026-12-01T08:00:00Z';
const site = {
  street: 'Werkstrasse 4',
  postal_code: '70173',
  city: 'Stuttgart',
  country: 'DE',
};

/** An exact decimal without trailing zeros, as Sales writes amounts. */
export function exact(amount) {
  if (typeof amount !== 'string' || !amount.includes('.')) return amount;
  const trimmed = amount.replace(/0+$/, '').replace(/\.$/, '');
  return trimmed === '-0' ? '0' : trimmed;
}

const line = (item) =>
  item.unit_price
    ? {
        ...item,
        unit_price: {
          ...item.unit_price,
          amount: exact(item.unit_price.amount),
        },
      }
    : item;

export function contractedOrder(order) {
  const lines = (order.lines ?? (order.line ? [order.line] : [])).map(line);
  const confirmed = order.status === 'confirmed';
  return {
    created_at: at,
    ...(confirmed
      ? {
          confirmed_at: at,
          confirmation_event_id: '00000000-0000-4000-8000-000000099001',
        }
      : {}),
    ...order,
    customer: {
      revision: 1,
      profile: { address: site, delivery_address: site, currency: 'EUR' },
      ...order.customer,
    },
    ...(lines.length ? { lines } : {}),
    ...(order.line ? { line: line(order.line) } : {}),
    subtotal: order.subtotal ?? order.total,
  };
}
