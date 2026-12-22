import { customer } from './novamotion.mjs';

const id = (number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;

/** An order with partial-delivery terms, as Sales still returns it. */
export const partialOrder = {
  id: id(27201),
  order_number: 'SO-00000272',
  customer,
  currency: 'EUR',
  // Exact values on the wire since core#648.
  total: { amount: '26760.00', currency: 'EUR' },
  status: 'confirmed',
  revision: 2,
  shipment_terms: 'partial-delivery',
  lines: [
    {
      id: id(27202),
      sku: 'NM-1000',
      name: 'Modular handling system',
      product_revision: 'A',
      quantity: { value: '10', unit: 'EA' },
      unit_price: {
        amount: '2490',
        currency: 'EUR',
        per: { value: '1', unit: 'EA' },
      },
      net: { amount: '24900.00', currency: 'EUR' },
    },
    {
      id: id(27203),
      sku: 'NM-2000',
      name: 'Servo drive assembly',
      product_revision: 'A',
      quantity: { value: '3', unit: 'EA' },
      unit_price: {
        amount: '620',
        currency: 'EUR',
        per: { value: '1', unit: 'EA' },
      },
      net: { amount: '1860.00', currency: 'EUR' },
    },
  ],
};
