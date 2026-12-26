import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openFixtureWorkspace, scope } from './support/fixture';

// Credit notes, cash discount and progress invoices. Synthetic data only.
const money = (amount: string) => ({ amount, currency: 'EUR' });
const ea = (value: string) => ({ value, unit: 'EA' });
const query = `tenant=${scope.tenant_id}&organization=${scope.organization_id}`;
const actor = '00000000-0000-4000-8000-000000000901';
const lineId = '00000000-0000-4000-8000-000000000311';
const invoiceId = '00000000-0000-4000-8000-000000000501';
const creditId = '00000000-0000-4000-8000-000000000601';
const invoicePath = `/v1/sales/invoices/${invoiceId}`;
const line = {
  line_id: lineId,
  sku: 'NM-1000',
  name: 'Drive module',
  quantity: ea('2'),
  unit_price: { ...money('100.00'), per: ea('1') },
  discount_percent: null,
  order_discount: money('0.00'),
  net: money('200.00'),
  vat_percent: '19',
};
const amounts = (net: string, vat: string, total: string) => ({
  taxes: [{ percent: '19', taxable: money(net), amount: money(vat) }],
  net: money(net),
  vat: money(vat),
  total: money(total),
});
const invoice = {
  id: invoiceId,
  invoice_number: 'INV-00000041',
  order_id: '00000000-0000-4000-8000-000000000111',
  order_number: 'SO-00000111',
  issued_at: '2026-12-01T09:00:00Z',
  issued_by: actor,
  letterhead_revision: 1,
  customer: {
    id: '00000000-0000-4000-8000-000000000201',
    revision: 1,
    code: 'CUS-ATLAS',
    name: 'Atlas Handling Technologies GmbH',
    profile: { currency: 'EUR', payment_days: 30 },
  },
  payment_days: 30,
  due_date: '2026-12-31',
  final_invoice: true,
  delivery_notes: [
    {
      shipment_id: '00000000-0000-4000-8000-000000000411',
      delivery_note_number: 'DN-00000041',
      shipped_at: '2026-12-01T08:00:00Z',
    },
  ],
  lines: [line],
  ...amounts('200.00', '38.00', '238.00'),
};
const item = {
  invoice_id: invoiceId,
  invoice_number: 'INV-00000041',
  customer: invoice.customer.name,
  due_date: invoice.due_date,
  total: money('238.00'),
  remaining: money('238.00'),
  status: 'open',
};
const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  json: { type: `https://notbs.org/problems/${code}`, title: code, status },
});
type Json = Record<string, unknown>;

/** One invoice; `answer` takes what a test does with it. */
async function serve(
  page: Page,
  baseURL: string | undefined,
  state: { item: Json; payments?: Json[]; invoice?: Json },
  answer: (path: string, body: Json | null) => object | undefined,
) {
  const posted: { path: string; body: Json }[] = [];
  await openFixtureWorkspace(
    page,
    baseURL,
    ['sales.invoice.read', 'sales.invoice.issue', 'sales.payment.record'],
    (route, url) => {
      const path = url.pathname;
      const post = route.request().method() === 'POST';
      const body = post ? (route.request().postDataJSON() as Json) : null;
      const own = answer(path, body);
      if (body && !path.endsWith(':preview')) posted.push({ path, body });
      if (own) return route.fulfill('json' in own ? own : { json: own });
      if (post) return undefined;
      if (path === '/v1/sales/invoices')
        return route.fulfill({
          json: { items: [state.item], next_after: null, count: 1 },
        });
      if (path === invoicePath)
        return route.fulfill({ json: state.invoice ?? invoice });
      if (path === `${invoicePath}/payments`)
        return route.fulfill({
          json: { item: state.item, payments: state.payments ?? [] },
        });
      return undefined;
    },
  );
  await page.evaluate((target) => {
    history.pushState(null, '', target);
    dispatchEvent(new PopStateEvent('popstate'));
  }, `/sales/invoices/${invoiceId}?${query}`);
  return posted;
}

const credit = {
  id: creditId,
  credit_number: 'CAN-00000007',
  issued_at: '2026-12-10T09:00:00Z',
  reason: 'One module damaged',
  ...amounts('100.00', '19.00', '119.00'),
};

test('fixture: a part of a paid invoice is credited and the money paid back', async ({
  page,
  baseURL,
}) => {
  const paid = {
    payment: {
      command_id: '00000000-0000-4000-8000-000000000777',
      amount: money('238.00'),
      payment_date: '2026-12-05',
      reference: 'Transfer 1',
    },
    recorded_by: actor,
    recorded_at: '2026-12-05T09:00:00Z',
    remaining: money('0.00'),
  };
  const state: { item: Json; payments: Json[] } = {
    item: { ...item, status: 'paid', remaining: money('0.00') },
    payments: [paid],
  };
  let refusals = 1;
  const posted = await serve(page, baseURL, state, (path, body) => {
    if (path === `${invoicePath}/credits:preview`)
      return amounts('100.00', '19.00', '119.00');
    if (path === `${invoicePath}/credits`) {
      const full = {
        ...credit,
        lines: [{ ...line, quantity: ea('1'), net: money('100.00') }],
        issued_by: actor,
        issued_by_name: 'Synthetic Clerk',
        letterhead_revision: 1,
        remaining: money('0.00'),
      };
      if (!body)
        return {
          items: state.item['credits'] ? [full] : [],
          creditable: [
            {
              line_id: lineId,
              name: 'Drive module',
              quantity: ea('2'),
              amount: money('200.00'),
            },
          ],
        };
      if (refusals-- > 0) return problem(422, 'sales-invoice-credit-invalid');
      state.item = {
        ...state.item,
        credits: [
          {
            id: creditId,
            credit_number: credit.credit_number,
            issued_at: credit.issued_at,
            reason: credit.reason,
            total: credit.total,
          },
        ],
        credited: credit.total,
        to_refund: money('119.00'),
      };
      return { status: 201, json: full };
    }
    if (path === `${invoicePath}/payments` && body) {
      const back = {
        payment: body,
        recorded_by: actor,
        recorded_at: '2026-12-11T09:00:00Z',
        remaining: money('0.00'),
      };
      state.payments = [paid, back];
      state.item = { ...state.item, to_refund: undefined };
      return back;
    }
    return undefined;
  });
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'More actions' }).first().click();
  await page.getByRole('button', { name: 'Credit a part' }).click();
  const dialog = page.getByRole('dialog', { name: 'Credit a part' });
  await dialog.getByLabel('Quantity').fill('3');
  await expect(dialog).toContainText(/more than 0 and at most 2\s/);
  await dialog.getByLabel('Quantity').fill('1');
  await expect(dialog.getByLabel('Amount net (EUR)')).toBeDisabled();
  await expect(dialog).toContainText(/You credit, incl\. VAT\s*EUR\s119\.00/);
  expect(
    (await new AxeBuilder({ page }).include('hlm-dialog-content').analyze())
      .violations,
  ).toEqual([]);
  await dialog.getByLabel('Reason').fill('One module damaged');
  const issue = dialog.getByRole('button', { name: 'Issue credit note' });
  await issue.click();
  await expect(dialog).toContainText('more than is left to credit');
  await issue.click();
  await expect(dialog).toHaveCount(0);

  const credits = main.getByRole('region', { name: 'Credit notes' });
  await expect(credits).toContainText('CAN-00000007');
  await expect(credits).toContainText(/Drive module · 1\sEA · EUR\s100\.00/);
  await expect(credits).toContainText('cannot be cancelled any more');
  await main.getByRole('button', { name: 'More actions' }).first().click();
  await expect(
    page.getByRole('button', { name: 'Cancel invoice' }),
  ).toHaveCount(0);
  await page.keyboard.press('Escape');

  await main.getByRole('button', { name: 'Record money paid back' }).click();
  await expect(main.getByLabel('Amount (EUR)')).toHaveValue('119.00');
  await main.getByLabel('Reference').fill('Refund 1');
  await main.getByRole('button', { name: 'Record this amount' }).click();
  await expect(main).toContainText('The customer has everything back.');
  await expect(main.getByRole('table', { name: 'Payments' })).toContainText(
    /Refund 1\s*Money paid back/,
  );
  expect(posted.map(({ body }) => ({ ...body, command_id: '' }))).toEqual([
    ...Array.from({ length: 2 }, () => ({
      command_id: '',
      reason: 'One module damaged',
      lines: [{ line_id: lineId, quantity: ea('1') }],
    })),
    {
      command_id: '',
      amount: money('119.00'),
      payment_date: expect.any(String),
      reference: 'Refund 1',
      refund: true,
    },
  ]);
  expect(
    (await new AxeBuilder({ page }).include('main').analyze()).violations,
  ).toEqual([]);
});
