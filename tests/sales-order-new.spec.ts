import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import { openFixtureWorkspace, scope } from './support/fixture';

const customer = {
  id: '00000000-0000-4000-8000-000000000201',
  code: 'CUS-ATLAS',
  name: 'Atlas Handling Technologies GmbH',
  roles: ['customer'],
  profile: { currency: 'EUR' },
};
const articles = [
  {
    sku: 'BOOK-1',
    name: 'Synthetic novel',
    kind: 'goods',
    price: ['22', 'EA'],
  },
  { sku: 'SRV-1', name: 'On-site help', kind: 'service', price: ['95', 'H'] },
];
const lineIds = [
  '00000000-0000-4000-8000-000000000302',
  '00000000-0000-4000-8000-000000000303',
];

type Offer = {
  customer_id: string;
  lines: { sku: string; quantity: { value: string; unit: string } }[];
};
type Body = { id: string; offer: Offer };

function snapshot({ id, offer }: Body, confirmed: boolean) {
  return {
    id,
    status: confirmed ? 'confirmed' : 'draft',
    revision: confirmed ? 2 : 1,
    ...(confirmed ? { order_number: 'SO-00000300' } : {}),
    customer: { id: customer.id, code: customer.code, name: customer.name },
    currency: 'EUR',
    total: { amount: '281.50', currency: 'EUR' },
    lines: offer.lines.map(({ sku, quantity }, index) => ({
      id: lineIds[index],
      sku,
      name: articles.find((item) => item.sku === sku)?.name,
      quantity,
      unit_price: {
        amount: '1',
        currency: 'EUR',
        per: { value: '1', unit: quantity.unit },
      },
      net: { amount: '1.00', currency: 'EUR' },
    })),
  };
}

async function openNewOrder(
  page: Page,
  baseURL: string | undefined,
  permissions: string[],
  sales: (route: Route, url: URL) => Promise<void> | undefined,
) {
  // What the predefined Sales role holds; it reads no production plans.
  await openFixtureWorkspace(
    page,
    baseURL,
    [
      'sales.order.read',
      'sales.order.draft.create',
      'master-data.partner.read',
      'master-data.article.read',
      ...permissions,
    ],
    (route, url) => {
      const post = route.request().method() === 'POST';
      if (post && url.pathname.startsWith('/v1/sales/orders'))
        return sales(route, url);
      if (post && url.pathname === '/v1/articles:search') {
        const { query } = route.request().postDataJSON() as { query: string };
        return route.fulfill({
          json: {
            matches: articles
              .filter(({ sku }) => sku.startsWith(query))
              .map(({ sku, name }) => ({ sku, name })),
          },
        });
      }
      if (post) return undefined;
      switch (url.pathname) {
        case '/v1/sales/orders':
          return route.fulfill({ json: { items: [], next_after: null } });
        case '/v1/partners':
          return route.fulfill({
            json: { items: [{ ...customer, ...scope }], next_after: null },
          });
        case '/v1/articles:find-by-sku': {
          const item = articles.find(
            ({ sku }) => sku === url.searchParams.get('sku'),
          );
          return item
            ? route.fulfill({
                json: {
                  ...scope,
                  id: lineIds[0],
                  revision: 1,
                  sku: item.sku,
                  name: item.name,
                  commercial: {
                    kind: item.kind,
                    sales_price: {
                      amount: item.price[0],
                      currency: 'EUR',
                      per: { value: '1', unit: item.price[1] },
                    },
                  },
                },
              })
            : route.fulfill({ status: 404 });
        }
        // As on every installation: there is no planning catalog.
        case '/v1/manufacturing/products':
          return route.fulfill({ status: 404 });
        default:
          return undefined;
      }
    },
  );
  await page.getByRole('link', { name: 'Sales', exact: true }).click();
  await page.getByRole('link', { name: 'New order' }).click();
  const form = page.getByRole('main');
  await form
    .getByRole('combobox', { name: 'Customer name or code' })
    .fill('Atlas');
  await page.getByRole('option', { name: /CUS-ATLAS/ }).click();
  return form;
}

type Form = ReturnType<Page['getByRole']>;

async function fillLines(form: Form) {
  const page = form.page();
  const first = form.getByRole('group', { name: 'Line 1' });
  await first.getByRole('combobox').first().fill('BOOK');
  await page.getByRole('option', { name: /BOOK-1/ }).click();
  await first.getByLabel('Pieces').fill('2');
  await form.getByRole('button', { name: 'Add line', exact: true }).click();
  const second = form.getByRole('group', { name: 'Line 2' });
  await second.getByRole('combobox').first().fill('SRV');
  await page.getByRole('option', { name: /SRV-1/ }).click();
  await second.getByLabel('Hours', { exact: true }).fill('2.5');
}

test('fixture: a sales person orders an article and a service, confirms and starts over', async ({
  page,
  baseURL,
}) => {
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  const replies = [503, 422];
  const form = await openNewOrder(
    page,
    baseURL,
    ['sales.order.confirm'],
    (route, url) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      writes.push({ path: url.pathname, body });
      const status = replies.shift();
      if (status) return route.fulfill({ status });
      const saved = writes[0]?.body as unknown as Body;
      return url.pathname.endsWith('/confirmation')
        ? route.fulfill({ json: snapshot(saved, true) })
        : route.fulfill({ status: 201, json: snapshot(saved, false) });
    },
  );
  const save = form.getByRole('button', { name: 'Save draft' });
  await fillLines(form);
  await form.getByLabel('Document discount in % (optional)').fill('10');
  // An unreachable or refusing owner keeps the command for an exact retry.
  await save.click();
  await expect(form).toContainText('could not be confirmed');
  await save.click();
  await expect(form).toContainText('Choose an eligible customer and article');
  await save.click();
  await expect(
    form.getByRole('heading', { name: 'Order saved as a draft' }),
  ).toBeFocused();
  expect(writes[1]).toEqual(writes[0]);
  expect(writes[2]).toEqual(writes[0]);
  expect(writes[0]).toEqual({
    path: '/v1/sales/orders',
    body: {
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      offer: {
        customer_id: customer.id,
        lines: [
          { sku: 'BOOK-1', quantity: { value: '2', unit: 'EA' } },
          { sku: 'SRV-1', quantity: { value: '2.5', unit: 'H' } },
        ],
        discount_percent: '10',
      },
    },
  });
  await expect(form).toContainText('EUR 281.50');
  await expect(form.getByRole('listitem')).toHaveText([
    /2.*BOOK-1 ·\s+Synthetic novel/,
    /2\.5.*SRV-1 ·\s+On-site help/,
  ]);
  await form.getByRole('button', { name: 'Confirm order' }).click();
  await expect(form).toContainText('Order confirmed: SO-00000300');
  expect(writes[3]).toEqual({
    path: `/v1/sales/orders/${String(writes[0]?.body['id'])}/confirmation`,
    body: {
      command_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      expected_revision: 1,
    },
  });
  await expect(form.getByRole('button', { name: 'Confirm order' })).toHaveCount(
    0,
  );
  await form.getByRole('button', { name: 'Another order' }).click();
  await expect(
    form.getByRole('combobox', { name: 'Customer name or code' }),
  ).toHaveValue('');
  await expect(form.getByRole('group', { name: /^Line/ })).toHaveCount(1);
});

test('fixture: the new order page stays readable and accessible on a phone', async ({
  page,
  baseURL,
}) => {
  const form = await openNewOrder(page, baseURL, [], () => undefined);
  await page.setViewportSize({ width: 390, height: 844 });
  await fillLines(form);
  await expect(form).toContainText('Printed below the order number');
  await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 390);
  expect(
    (await new AxeBuilder({ page }).include('main').analyze()).violations,
  ).toEqual([]);
  // Leaving a started order asks first.
  page.once('dialog', (dialog) => void dialog.dismiss());
  await form.getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/sales\/orders\/new/);
});

test('fixture: without the confirmation grant a saved draft stays unconfirmed', async ({
  page,
  baseURL,
}) => {
  const form = await openNewOrder(page, baseURL, [], (route) =>
    route.fulfill({
      status: 201,
      json: snapshot(route.request().postDataJSON() as Body, false),
    }),
  );
  await fillLines(form);
  await form.getByRole('button', { name: 'Save draft' }).click();
  await expect(form).toContainText('Order saved as a draft');
  await expect(form.getByRole('button', { name: 'Confirm order' })).toHaveCount(
    0,
  );
  await expect(form).toContainText(
    'Confirming requires the Sales order confirmation permission.',
  );
});

test('fixture: recorded service work becomes an order with its parts and hours', async ({
  page,
  baseURL,
}) => {
  const id = (n: number) =>
    `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const unit = {
    instance_id: id(9001),
    serial_number: 'PS-7',
    sku: 'NM-PACKER',
    customer_id: customer.id,
    sales_order_id: id(9300),
    shipment_id: id(9301),
    shipped_at: '2026-12-04T10:30:00Z',
  };
  const part = (serial: string) => ({
    article_id: id(9101),
    version_id: id(9111),
    quantity: { value: '1', unit: 'EA' },
    serial_number: serial,
  });
  const saved: Body[] = [];
  await openFixtureWorkspace(
    page,
    baseURL,
    [
      'inventory.instance.read',
      'sales.order.read',
      'sales.order.draft.create',
      'master-data.partner.read',
      'master-data.article.read',
    ],
    (route, url) => {
      const path = url.pathname;
      if (route.request().method() === 'POST') {
        if (path !== '/v1/sales/orders') return undefined;
        saved.push(route.request().postDataJSON() as Body);
        return route.fulfill({
          status: 201,
          json: snapshot(saved[0], false),
        });
      }
      if (path === `/v1/inventory/instances/${unit.instance_id}`)
        return route.fulfill({ json: unit });
      if (path === `/v1/inventory/instances/${unit.instance_id}/changes`)
        return route.fulfill({
          json: {
            revision: 1,
            delivered_components: [part('M-5')],
            current_components: [part('M-6')],
            items: [
              {
                revision: 1,
                changed_by: id(9400),
                changed_at: '2026-12-16T09:40:00Z',
                command: {
                  command_id: id(9401),
                  expected_revision: 0,
                  kind: 'part_replaced',
                  reason: 'Motor replaced',
                  hours: { value: '2.5', unit: 'H' },
                  removed: [part('M-5')],
                  installed: [part('M-6')],
                },
              },
            ],
            next_after_revision: null,
          },
        });
      if (path === `/v1/partners/${customer.id}`)
        return route.fulfill({
          json: {
            schema_version: 1,
            revision: 1,
            ...scope,
            id: customer.id,
            code: customer.code,
            name: customer.name,
            roles: customer.roles,
          },
        });
      if (path === `/v1/articles/${id(9101)}`)
        return route.fulfill({
          json: { id: id(9101), revision: 1, sku: 'BOOK-1', name: 'Motor' },
        });
      if (path === '/v1/articles:find-by-sku')
        return route.fulfill({
          json: {
            ...scope,
            id: id(9101),
            revision: 1,
            sku: 'BOOK-1',
            name: 'Motor',
            commercial: {
              kind: 'goods',
              sales_price: {
                amount: '22',
                currency: 'EUR',
                per: { value: '1', unit: 'EA' },
              },
            },
          },
        });
      return undefined;
    },
  );
  await page.evaluate((url) => {
    history.pushState({}, '', url);
    dispatchEvent(new PopStateEvent('popstate'));
  }, `/delivered-units/${unit.instance_id}?tenant=${scope.tenant_id}&organization=${scope.organization_id}`);
  const main = page.getByRole('main');
  await main.getByRole('link', { name: 'Create order' }).click();
  await expect(main).toContainText('Filled in from the work on PS-7.');
  const hours = main.getByRole('group', { name: 'Line 2' });
  await expect(hours.getByLabel('Hours', { exact: true })).toHaveValue('2.5');
  // Nobody has a price for the hours yet.
  await main.getByRole('button', { name: 'Save draft' }).click();
  expect(saved).toEqual([]);
  await hours.getByLabel(/price/i).fill('95');
  await main.getByRole('button', { name: 'Save draft' }).click();
  await expect(main).toContainText('Order saved as a draft');
  expect(saved[0].offer).toEqual({
    customer_id: customer.id,
    subject: 'Service PS-7',
    lines: [
      { sku: 'BOOK-1', quantity: { value: '1', unit: 'EA' } },
      {
        title: 'Motor replaced',
        quantity: { value: '2.5', unit: 'H' },
        unit_price: {
          amount: '95',
          currency: 'EUR',
          per: { value: '1', unit: 'H' },
        },
      },
    ],
  });
  // The next order starts empty.
  await main.getByRole('button', { name: 'Another order' }).click();
  await expect(main.getByRole('group', { name: /^Line/ })).toHaveCount(1);
  await expect(main).not.toContainText('Filled in from the work');
});
