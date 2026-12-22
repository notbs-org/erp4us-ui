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
const products = [
  {
    sku: 'NM-1000',
    revision: 'A',
    name: 'Modular handling system',
    price_eur: '2490.00',
  },
  {
    sku: 'NM-2000',
    revision: 'A',
    name: 'Servo drive assembly',
    price_eur: '620.00',
  },
];
const lineIds = [
  '00000000-0000-4000-8000-000000000302',
  '00000000-0000-4000-8000-000000000303',
  '00000000-0000-4000-8000-000000000304',
];

type Body = {
  id: string;
  customer_id: string;
  shipment_terms: string;
  lines: {
    sku: string;
    product_revision: string;
    quantity: { value: string; unit: string };
  }[];
};

function snapshot(body: Body, status: 'draft' | 'confirmed') {
  return {
    id: body.id,
    status,
    revision: status === 'draft' ? 1 : 2,
    created_at: '2026-12-15T09:00:00Z',
    customer: { id: customer.id, code: customer.code, name: customer.name },
    shipment_terms: 'partial-delivery',
    currency: 'EUR',
    total: { amount: '1.00', currency: 'EUR' },
    lines: body.lines.map((line, index) => ({
      id: lineIds[index],
      sku: line.sku,
      product_revision: line.product_revision,
      name: products.find(({ sku }) => sku === line.sku)?.name ?? line.sku,
      quantity: line.quantity,
      unit_price: {
        amount: '1',
        currency: 'EUR',
        per: { value: '1', unit: 'EA' },
      },
      net: { amount: '1.00', currency: 'EUR' },
    })),
    ...(status === 'confirmed'
      ? { order_number: 'SO-00000301', confirmed_at: '2026-12-15T09:05:00Z' }
      : {}),
  };
}

async function openNewOrder(
  page: Page,
  baseURL: string | undefined,
  permissions: string[],
  sales: (route: Route, url: URL) => Promise<void> | undefined,
) {
  await openFixtureWorkspace(
    page,
    baseURL,
    [
      'sales.order.read',
      'sales.order.draft.create',
      'master-data.partner.read',
      'manufacturing.plan.read',
      ...permissions,
    ],
    (route, url) => {
      if (
        url.pathname.startsWith('/v1/sales/partial-orders') ||
        (url.pathname.startsWith('/v1/sales/orders') &&
          route.request().method() === 'POST')
      )
        return sales(route, url);
      if (route.request().method() !== 'GET') return undefined;
      switch (url.pathname) {
        case '/v1/sales/orders':
          return route.fulfill({ json: { items: [], next_after: null } });
        case '/v1/partners':
          return route.fulfill({
            json: { items: [{ ...customer, ...scope }], next_after: null },
          });
        case '/v1/manufacturing/products':
          return route.fulfill({ json: products });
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

async function fillLine(form: Form, line: number, sku: string, pieces: string) {
  const group = form.getByRole('group', { name: `Line ${line}` });
  await group.getByRole('combobox').fill(sku);
  await form.page().getByRole('option', { name: sku }).click();
  await group.getByLabel('Pieces').fill(pieces);
}

async function fillLines(form: Form) {
  await fillLine(form, 1, 'NM-1000', '10');
  await form.getByRole('button', { name: 'Add line' }).click();
  await fillLine(form, 2, 'NM-2000', '3');
}

test('fixture: an order with one line is saved, confirmed and started over', async ({
  page,
  baseURL,
}) => {
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  let refuse = true;
  const order = (body: Record<string, unknown>, confirmed: boolean) => ({
    id: body['id'],
    status: confirmed ? 'confirmed' : 'draft',
    revision: confirmed ? 2 : 1,
    ...(confirmed ? { order_number: 'SO-00000300' } : {}),
    customer: { id: customer.id, code: customer.code, name: customer.name },
    currency: 'EUR',
    total: { amount: '4980.00', currency: 'EUR' },
    lines: [
      {
        id: lineIds[0],
        sku: 'NM-1000',
        product_revision: 'A',
        name: 'Modular handling system',
        quantity: { value: '2', unit: 'EA' },
        unit_price: {
          amount: '2490',
          currency: 'EUR',
          per: { value: '1', unit: 'EA' },
        },
        net: { amount: '4980.00', currency: 'EUR' },
      },
    ],
  });
  const form = await openNewOrder(
    page,
    baseURL,
    ['sales.order.confirm'],
    (route, url) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      writes.push({ path: url.pathname, body });
      if (refuse) {
        refuse = false;
        return route.fulfill({ status: 422 });
      }
      return url.pathname.endsWith('/confirmation')
        ? route.fulfill({ json: order({ ...writes[0]?.body }, true) })
        : route.fulfill({ status: 201, json: order(body, false) });
    },
  );
  await fillLine(form, 1, 'NM-1000', '2');
  await form.getByRole('button', { name: 'Save draft' }).click();
  await expect(form).toContainText('Choose an eligible customer and article');
  await form.getByRole('button', { name: 'Save draft' }).click();
  await expect(
    form.getByRole('heading', { name: 'Order saved as a draft' }),
  ).toBeFocused();
  expect(writes[1]).toEqual(writes[0]);
  expect(writes[0]).toEqual({
    path: '/v1/sales/orders',
    body: {
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      customer_id: customer.id,
      sku: 'NM-1000',
      product_revision: 'A',
      quantity: { value: '2', unit: 'EA' },
    },
  });
  await expect(form).toContainText('EUR 4,980.00');
  await form.getByRole('button', { name: 'Confirm order' }).click();
  await expect(form).toContainText('Order confirmed: SO-00000300');
  expect(writes[2]).toEqual({
    path: `/v1/sales/orders/${String(writes[0]?.body['id'])}/confirmation`,
    body: {
      command_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      expected_revision: 1,
    },
  });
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
  await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 390);
  expect(
    (await new AxeBuilder({ page }).include('main').analyze()).violations,
  ).toEqual([]);
  // Leaving a started order asks first.
  page.once('dialog', (dialog) => void dialog.dismiss());
  await form.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/sales\/orders\/new/);
});

test('fixture: a partial-delivery order is saved as a draft and confirmed explicitly', async ({
  page,
  baseURL,
}) => {
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  let saved: Body | null = null;
  let failCreate = true;
  const form = await openNewOrder(
    page,
    baseURL,
    ['sales.order.confirm'],
    (route, url) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      writes.push({ path: url.pathname, body });
      if (url.pathname === '/v1/sales/partial-orders') {
        if (failCreate) {
          failCreate = false;
          return route.fulfill({ status: 503 });
        }
        saved = body as unknown as Body;
        return route.fulfill({ status: 201, json: snapshot(saved, 'draft') });
      }
      if (
        saved &&
        url.pathname === `/v1/sales/partial-orders/${saved.id}/confirmation`
      )
        return route.fulfill({ json: snapshot(saved, 'confirmed') });
      return route.fulfill({ status: 404 });
    },
  );
  await expect(form.getByRole('button', { name: /Remove line/ })).toHaveCount(
    0,
  );
  await fillLines(form);
  await form.getByRole('button', { name: 'Add line' }).click();
  await expect(form.getByRole('group', { name: /^Line/ })).toHaveCount(3);
  await form.getByRole('button', { name: 'Remove line 3' }).click();

  // An unreachable owner keeps the command for an exact retry.
  await form.getByRole('button', { name: 'Save draft' }).click();
  await expect(form).toContainText('Sales could not be reached');
  await form.getByRole('button', { name: 'Save draft' }).click();
  await expect(form).toContainText('Order saved as a draft');
  expect(writes[0]?.body).toEqual(writes[1]?.body);
  expect(writes[1]?.body).toEqual({
    id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    customer_id: customer.id,
    shipment_terms: 'partial-delivery',
    lines: [
      {
        sku: 'NM-1000',
        product_revision: 'A',
        quantity: { value: '10', unit: 'EA' },
      },
      {
        sku: 'NM-2000',
        product_revision: 'A',
        quantity: { value: '3', unit: 'EA' },
      },
    ],
  });
  await expect(form.getByRole('listitem')).toHaveText([
    /10.*NM-1000/,
    /3.*NM-2000 · Servo drive assembly/,
  ]);

  await form.getByRole('button', { name: 'Confirm order' }).click();
  await expect(form).toContainText('Order confirmed: SO-00000301');
  expect(writes[2]?.body).toEqual({
    command_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    expected_revision: 1,
  });
  await expect(form.getByRole('button', { name: 'Confirm order' })).toHaveCount(
    0,
  );
  await expect(
    form.getByRole('link', { name: 'Open saved order' }),
  ).toHaveAttribute('href', /kind=partial-delivery/);
});

test('fixture: partial-delivery orders keep invalid, rejected, disabled and unverified outcomes distinct', async ({
  page,
  baseURL,
}) => {
  const replies: Parameters<Route['fulfill']>[0][] = [
    { status: 422 },
    { status: 404 },
  ];
  let requests = 0;
  const form = await openNewOrder(page, baseURL, [], (route) => {
    requests++;
    const reply = replies.shift();
    if (reply) return route.fulfill(reply);
    // A response with another customer is not the saved request.
    const body = route.request().postDataJSON() as Body;
    const draft = snapshot(body, 'draft');
    return route.fulfill({
      status: 201,
      json: { ...draft, customer: { ...draft.customer, id: lineIds[2] } },
    });
  });
  await form.getByRole('button', { name: 'Save draft' }).click();
  await expect(form).toContainText('Choose an article for every line');
  expect(requests).toBe(0);

  await fillLines(form);
  await form.getByRole('button', { name: 'Save draft' }).click();
  await expect(form).toContainText('Sales rejected the order');
  await form.getByRole('button', { name: 'Save draft' }).click();
  await expect(form).toContainText('not enabled for this installation');
  await form.getByRole('button', { name: 'Save draft' }).click();
  await expect(form).toContainText('does not match the request');
  await expect(form).not.toContainText('Order saved as a draft');
});

test('fixture: without the confirmation grant a saved draft stays unconfirmed', async ({
  page,
  baseURL,
}) => {
  const form = await openNewOrder(page, baseURL, [], (route) => {
    const body = route.request().postDataJSON() as Body;
    return route.fulfill({ status: 201, json: snapshot(body, 'draft') });
  });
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
