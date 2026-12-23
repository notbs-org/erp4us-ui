import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openFixtureWorkspace, scope } from './support/fixture';

// Incoming payments of a bank statement. Synthetic data only; Sales reads the
// file and names the invoices, a person confirms each payment.
const query = `tenant=${scope.tenant_id}&organization=${scope.organization_id}`;
const eur = (amount: string) => ({ amount, currency: 'EUR' });
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const invoice = (n: number, remaining: string, status = 'open') => ({
  invoice_id: uuid(n),
  invoice_number: `INV-${String(n).padStart(8, '0')}`,
  order_id: uuid(n + 100),
  order_number: `SO-${String(n).padStart(8, '0')}`,
  issued_at: '2026-12-01T09:00:00Z',
  customer: 'Example Machines GmbH',
  due_date: '2026-12-31',
  total: eur('500.00'),
  remaining: eur(remaining),
  status,
});
const entry = (n: number, amount: string, more = {}) => ({
  payment: {
    command_id: uuid(n + 500),
    amount: eur(amount),
    payment_date: '2026-12-14',
    reference: `Synthetic text ${n}`,
  },
  payer: `Example Payer ${n}`,
  recorded: false,
  ...more,
});
const grants = ['sales.invoice.read', 'sales.payment.record'];
const file = {
  name: 'statement.xml',
  mimeType: 'text/xml',
  buffer: Buffer.from('<Document/>'),
};

async function serve(
  page: Page,
  baseURL: string | undefined,
  permissions: string[],
  read: { status?: number; json: unknown },
) {
  const recorded: { path: string; body: unknown }[] = [];
  await openFixtureWorkspace(page, baseURL, permissions, (route, url) => {
    if (route.request().method() !== 'POST') return undefined;
    if (url.pathname === '/v1/sales/bank-statements:read') {
      expect(route.request().headers()['content-type']).toBe('application/xml');
      return route.fulfill(read);
    }
    if (/\/v1\/sales\/invoices\/[^/]+\/payments$/.test(url.pathname)) {
      const body: unknown = route.request().postDataJSON();
      recorded.push({ path: url.pathname, body });
      return route.fulfill({
        json: {
          payment: body,
          recorded_by: uuid(901),
          recorded_at: '2026-12-15T09:00:00Z',
          remaining: eur('200.00'),
        },
      });
    }
    return undefined;
  });
  await page.evaluate((target) => {
    history.pushState(null, '', target);
    dispatchEvent(new PopStateEvent('popstate'));
  }, `/finance/bank-statement?${query}`);
  return recorded;
}

test('fixture: a payment of the bank statement is recorded on the invoice it names', async ({
  page,
  baseURL,
}) => {
  const recorded = await serve(page, baseURL, grants, {
    json: {
      items: [
        entry(1, '300.00', { invoice: invoice(7, '500.00') }),
        entry(2, '250.00', { invoice: invoice(7, '500.00') }),
        entry(3, '80.00', {
          invoice: invoice(8, '0.00', 'paid'),
          recorded: true,
        }),
        entry(4, '12.00'),
      ],
    },
  });
  const main = page.getByRole('main');
  await expect(main).toContainText('the file is not kept');
  await main.locator('input[type=file]').setInputFiles(file);
  const table = main.getByRole('table', { name: 'Incoming payments' });
  await expect(table.getByRole('row')).toHaveCount(5);
  const row = (n: number) =>
    table.getByRole('row', { name: new RegExp(`Example Payer ${n}`) });
  await expect(row(1)).toContainText('EUR 500.00 open');
  await expect(row(3)).toContainText('Recorded');
  await expect(row(4)).toContainText('Names no single invoice');
  await expect(row(4).getByRole('button')).toHaveCount(0);
  expect(
    (await new AxeBuilder({ page }).include('main').analyze()).violations,
  ).toEqual([]);

  await row(1)
    .getByRole('button', { name: 'Record payment: INV-00000007' })
    .click();
  await expect(row(1)).toContainText('Recorded');
  expect(recorded).toEqual([
    {
      path: `/v1/sales/invoices/${uuid(7)}/payments`,
      body: entry(1, '300.00').payment,
    },
  ]);
  // The second payment for the same invoice is now more than what is open.
  await expect(row(2)).toContainText('EUR 200.00 open');
  await expect(row(2)).toContainText('More than is open');
  await expect(row(2).getByRole('button')).toHaveCount(0);
});

test('fixture: a file that is no bank statement says which file is needed', async ({
  page,
  baseURL,
}) => {
  await serve(page, baseURL, grants, {
    status: 422,
    json: {
      type: 'https://notbs.org/problems/sales-bank-statement-unreadable',
      detail: 'The file is not a CAMT.053 bank statement.',
    },
  });
  const main = page.getByRole('main');
  await main.locator('input[type=file]').setInputFiles(file);
  await expect(main).toContainText(
    'in the format CAMT.053 (XML), for an account in EUR',
  );
});

test('fixture: reading a bank statement needs the permission to record payments', async ({
  page,
  baseURL,
}) => {
  await serve(page, baseURL, ['sales.invoice.read'], { json: { items: [] } });
  await expect(page.getByRole('main')).toContainText(
    'Your role does not include recording incoming payments',
  );
  await expect(
    page.getByRole('button', { name: 'Open bank statement' }),
  ).toHaveCount(0);
});
