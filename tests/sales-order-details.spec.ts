import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openFixtureWorkspace, scope } from './support/fixture';

// Details of an order corrected after shipping. Synthetic data only.
const money = (amount: string) => ({ amount, currency: 'EUR' });
const ea = (value: string) => ({ value, unit: 'EA' });
const id = (tail: string) => `00000000-0000-4000-8000-000000000${tail}`;
const address = {
  street: 'Example Road 1',
  postal_code: '12345',
  city: 'Example City',
  country: 'DE',
};
const line = (tail: string, sku: string, name: string) => ({
  id: id(tail),
  sku,
  product_revision: 'A',
  name,
  quantity: ea('2'),
  unit_price: { ...money('100.00'), per: ea('1') },
  net: money('200.00'),
});
const order = {
  id: id('111'),
  status: 'confirmed',
  revision: 2,
  customer: {
    id: id('201'),
    revision: 1,
    code: 'CUS-ATLAS',
    name: 'Atlas Handling Technologies GmbH',
    profile: {
      currency: 'EUR',
      payment_days: 30,
      address,
      delivery_address: address,
    },
  },
  currency: 'EUR',
  lines: [
    line('311', 'NM-1000', 'Drive module'),
    line('312', 'NM-2000', 'Sensor kit'),
  ],
  subtotal: money('400.00'),
  total: money('400.00'),
  billed_shipment_ids: [id('411')],
  fulfillment: {
    status: 'shipped',
    lines: ['311', '312'].map((tail) => ({
      line_id: id(tail),
      ordered: ea('2'),
      shipped: ea('2'),
      open: ea('0'),
    })),
    shipments: [
      ['411', 'DN-00000041', '311', 'NM-1000'],
      ['412', 'DN-00000042', '312', 'NM-2000'],
    ].map(([shipment, note, lineId, sku]) => ({
      shipment_id: id(shipment),
      delivery_note_number: note,
      shipped_at: '2026-12-10T10:00:00Z',
      lines: [
        {
          line_id: id(lineId),
          sku,
          product_revision: 'A',
          quantity: ea('2'),
          shipped_total: ea('2'),
        },
      ],
    })),
  },
};

test('fixture: a shipped order gets its order number, building site and an unbilled price', async ({
  page,
  baseURL,
}) => {
  let current: object = order;
  const posted: { path: string; body: Record<string, unknown> }[] = [];
  let lost = true;
  await openFixtureWorkspace(
    page,
    baseURL,
    ['sales.order.read', 'sales.order.change'],
    (route, url) => {
      if (url.pathname === '/v1/sales/order-directory')
        return route.fulfill({
          json: {
            items: [{ order_number: 'SO-00000111', order: current }],
            next_after: null,
          },
        });
      if (route.request().method() !== 'POST') return undefined;
      const body = route.request().postDataJSON() as Record<string, unknown>;
      posted.push({ path: url.pathname, body });
      if (lost) {
        lost = false;
        return route.fulfill({ status: 503 });
      }
      current = {
        ...order,
        revision: 3,
        customer_reference: 'PO-77',
        customer: {
          ...order.customer,
          delivery_name: 'Site North',
          profile: {
            ...order.customer.profile,
            delivery_address: { ...address, street: 'Quarry Lane 5' },
          },
        },
      };
      return route.fulfill({ json: current });
    },
  );
  await page.evaluate((path) => {
    history.pushState(null, '', path);
    dispatchEvent(new PopStateEvent('popstate'));
  }, `/sales/orders/${order.id}?tenant=${scope.tenant_id}&organization=${scope.organization_id}`);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('button', { name: 'Edit details' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit details' });
  const save = dialog.getByRole('button', { name: 'Save details' });
  await expect(dialog.getByLabel('Street')).toHaveValue('Example Road 1');
  await save.click();
  await expect(dialog).toContainText('Nothing changed yet.');

  // The billed line waits for its invoice to be cancelled.
  const billed = dialog.getByRole('group', { name: 'Drive module' });
  await expect(billed.getByLabel('EUR')).toBeDisabled();
  await expect(dialog).toContainText('once you cancel that invoice');
  const open = dialog.getByRole('group', { name: 'Sensor kit' });
  await open.getByLabel('Discount').fill('101');
  await save.click();
  await expect(dialog).toContainText('Check the marked prices.');
  expect(posted).toEqual([]);
  expect(
    (await new AxeBuilder({ page }).include('hlm-dialog-content').analyze())
      .violations,
  ).toEqual([]);

  await dialog.getByLabel('Customer’s order number').fill('PO-77');
  await dialog.getByLabel('Name (optional)').fill('Site North');
  await dialog.getByLabel('Street').fill('Quarry Lane 5');
  await open.getByLabel('EUR').fill('95.50');
  await open.getByLabel('Discount').fill('12.50');
  await save.click();
  await expect(dialog).toContainText('The answer was lost.');
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(main).toContainText('PO-77');
  await expect(main).toContainText('Site North');
  await expect(main).toContainText('Quarry Lane 5, 12345 Example City');
  expect(posted[0]).toEqual({
    path: `/v1/sales/orders/${order.id}/details`,
    body: {
      command_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      expected_revision: 2,
      customer_reference: 'PO-77',
      delivery_address: {
        ...address,
        name: 'Site North',
        street: 'Quarry Lane 5',
      },
      prices: [
        {
          id: id('312'),
          unit_price: { ...money('95.5'), per: ea('1') },
          discount_percent: '12.5',
        },
      ],
    },
  });
  expect(posted[1]).toEqual(posted[0]);
});
