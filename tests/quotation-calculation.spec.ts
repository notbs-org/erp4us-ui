import { expect, test, type Page } from '@playwright/test';
import { costFromForm, typedEur } from '../src/calculation-form';
import { typedDecimal } from '../src/typed-number';
import {
  createQuotationScenario,
  quotationPermission,
} from '../scripts/mock/quotations.mjs';
import { selectCompanyScope } from './support/workspace-preferences';

// The internal calculation and the versions of a quotation, on the sandbox's
// Sales: the approved example with version 1 issued and version 2 in work.
const tenant = 'ddcae139-c1e8-47d2-8b48-349cb6f30ce5';
const organization = '3e793fb5-75a7-45f6-8f66-45a58fcec674';
const actor = '2fe61841-322a-452b-8663-88c08a69ce61';
const project = '50000000-0000-4000-8000-000000000007';
const customer = {
  id: '00000010-0000-4000-8000-000000000001',
  code: 'FIX-CUS',
  name: 'Fixture Customer GmbH',
};
const quoter = [
  'sales.quotation.read',
  'sales.quotation.draft.write',
  'sales.quotation.issue',
  'sales.quotation.record-decision',
  'master-data.partner.read',
];
const calculator = [
  ...quoter,
  'sales.calculation.read',
  'sales.calculation.write',
];
const scope = `tenant=${tenant}&organization=${organization}`;
const visit = (page: Page, target: string) =>
  page.evaluate((path) => {
    window.history.pushState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, target);

async function open(page: Page, permissions: string[], target: string) {
  const sales = createQuotationScenario(actor, customer);
  const calls: string[] = [];
  await page.route('**/v1/sales/quotations**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    calls.push(`${request.method()} ${url.pathname}`);
    const needed = quotationPermission(request.method(), url.pathname);
    if (!needed?.every((grant) => permissions.includes(grant)))
      return route.fulfill({ status: 403, json: {} });
    const answer = sales(
      request.method(),
      url.pathname,
      url.searchParams,
      request.postData() ? request.postDataJSON() : undefined,
      { customers: [customer.id] },
    );
    return answer.pdf
      ? route.fulfill({ contentType: 'application/pdf', body: answer.pdf })
      : route.fulfill({ status: answer.status, json: answer.json });
  });
  await page.route('**/v1/partners?*', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            ...customer,
            roles: ['customer'],
            tenant_id: tenant,
            organization_id: organization,
          },
        ],
        next_after: null,
      },
    }),
  );
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: {
        actor_id: actor,
        grants: [
          { tenant_id: tenant, organization_id: organization, permissions },
        ],
      },
    }),
  );
  await page.goto('/local-access');
  await page.getByLabel('Demo token').fill('synthetic-quotation-demo');
  await page.getByRole('button', { name: 'Use for this session' }).click();
  await selectCompanyScope(page, tenant, organization);
  await visit(page, target);
  return calls;
}

const expectFits = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

test('typed numbers become the exact text Sales expects', () => {
  expect(typedDecimal('34.050', true, 6)).toBe('34050');
  expect(typedDecimal('34.050', false, 6)).toBe('34.05');
  expect(typedDecimal('1.055,50', true, 6)).toBe('1055.5');
  expect(typedDecimal('1,055.50', false, 6)).toBe('1055.5');
  expect(typedDecimal('87,255', true, 2)).toBeNull();
  expect(typedDecimal('-3', true, 2)).toBeNull();
  expect(typedEur('0', true)).toEqual({ amount: '0.00', currency: 'EUR' });
  const typed = {
    kind: 'labour',
    sku: '',
    bom: '',
    title: 'Montage',
    quantity: '1,5',
    unit: 'H',
    costRate: '75',
    chargeRate: '110',
    amount: '',
    note: '',
  } as const;
  expect(costFromForm('x', typed, true)).toMatchObject({
    quantity: { value: '1.5', unit: 'H' },
    charge_rate: { amount: '110', per: { value: '1', unit: 'H' } },
  });
  // Hours nobody knows yet stay open; a zero is a mistake.
  const open = { ...typed, quantity: '', costRate: '', chargeRate: '' };
  expect(costFromForm('x', open, true)).toEqual({
    id: 'x',
    kind: 'labour',
    title: 'Montage',
  });
  expect(costFromForm('x', { ...typed, quantity: '0' }, true)).toEqual({
    problem: 'quantity',
  });
  expect(costFromForm('x', { ...typed, title: ' ' }, true)).toEqual({
    problem: 'title',
  });
});

test('A calculation changes, takes a suggestion, and writes version 2', async ({
  page,
}) => {
  await open(page, calculator, `/sales/quotations/${project}?${scope}`);
  await page.getByRole('tab', { name: 'Calculation' }).click();
  const main = page.getByRole('main');
  await expect(main.locator('[data-price]')).toHaveText('EUR 139,500.00');
  await expect(main.locator('[data-margin]')).toContainText('Margin');

  await main.getByRole('button', { name: 'Show the costs of Greifer' }).click();
  await main.getByRole('button', { name: 'Add costs to Greifer' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toContainText('Enter a name or choose an article.');
  await dialog.getByLabel('Name', { exact: true }).fill('Fingers');
  await dialog.getByLabel('Quantity', { exact: true }).fill('10');
  await dialog.getByLabel('Cost rate in EUR').fill('70');
  await dialog.getByLabel('Charge rate in EUR').fill('100');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(main.getByText('10 h · EUR 100.00 / h')).toBeVisible();

  // Only a click takes the suggestion over.
  await expect(main.getByText(/Transport is missing here/)).toBeVisible();
  await main.getByRole('button', { name: 'Add line' }).click();
  await expect(
    main.getByRole('button', { name: 'Edit Transport' }),
  ).toBeVisible();

  await main.getByLabel('Reserve', { exact: true }).fill('250');
  await main.getByRole('button', { name: 'Save' }).click();
  await expect(main).toContainText('Enter a percentage');
  await main.getByLabel('Reserve', { exact: true }).fill('6');
  await main.getByRole('button', { name: 'Save' }).click();
  await expect(main.getByText('Reserve 6%')).toBeVisible();

  await main.getByRole('button', { name: 'Write the offer' }).click();
  await expect(
    main.getByText('The offer shows these packages and prices.'),
  ).toBeVisible();
  const price = await main.locator('[data-price]').innerText();
  await page.getByRole('tab', { name: 'Offer for the customer' }).click();
  await expect(main).toContainText(price);
  await expect(main).not.toContainText('Transport');

  await page.getByRole('tab', { name: 'Versions' }).click();
  await expect(
    main.getByRole('heading', { name: 'Changed since version 1' }),
  ).toBeVisible();
  await expect(
    main.getByRole('heading', { name: 'Internal reasons' }),
  ).toBeVisible();
  await expect(main.getByText('Fingers')).toBeVisible();
});

test('Version 2 is issued under the same number and version 1 stays readable', async ({
  page,
}) => {
  const calls = await open(
    page,
    calculator,
    `/sales/quotations/${project}?${scope}`,
  );
  const main = page.getByRole('main');
  await expect(main.getByText(/You are writing version 2/)).toBeVisible();
  // The customer could still take version 1.
  await expect(
    main.getByRole('button', { name: 'Record acceptance' }),
  ).toBeVisible();
  await main.getByRole('button', { name: 'Issue quotation' }).click();
  await expect(main).toContainText('Version 2 replaces version 1');
  await main.locator('#quotation-valid-through').fill('2099-01-31');
  await main.getByRole('button', { name: 'Issue version 2' }).click();
  await expect(main.getByText(/You are writing version 2/)).toHaveCount(0);
  await page.getByRole('tab', { name: 'Versions' }).click();
  await expect(main.getByText('Replaced')).toBeVisible();
  await main.getByRole('button', { name: 'PDF of version 1' }).click();
  await expect
    .poll(() => calls)
    .toContain(`GET /v1/sales/quotations/${project}/versions/1/pdf`);
  await page.getByRole('tab', { name: 'Calculation' }).click();
  await expect(main.getByText(/Version 2 is issued/)).toBeVisible();
  await expect(main.getByRole('button', { name: 'Add package' })).toHaveCount(
    0,
  );

  await page.getByRole('tab', { name: 'Versions' }).click();
  await main.getByRole('button', { name: 'Start new version' }).click();
  await expect(main.getByText('Version 3', { exact: true })).toBeVisible();
  await main.getByRole('button', { name: 'Discard draft' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Discard draft' })
    .click();
  await expect(main.getByText('Version 3', { exact: true })).toHaveCount(0);
});

test('Without the calculation grant nothing internal is shown or asked for', async ({
  page,
}) => {
  const calls = await open(
    page,
    quoter,
    `/sales/quotations/${project}?${scope}`,
  );
  const main = page.getByRole('main');
  await expect(main.getByText('Maschinenbeladung').first()).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Calculation' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Versions' }).click();
  await expect(
    main.getByRole('heading', { name: 'Changed since version 1' }),
  ).toBeVisible();
  for (const word of ['Internal reasons', 'Margin', 'Projektleitung'])
    await expect(main).not.toContainText(word);
  expect(calls.filter((path) => path.includes('calculation'))).toEqual([]);
  // A declined quotation goes on with its next version.
  await visit(
    page,
    `/sales/quotations/50000000-0000-4000-8000-000000000005?${scope}`,
  );
  await main.getByRole('button', { name: 'Start new version' }).click();
  await expect(main.getByText(/You are writing version 2/)).toBeVisible();
  // A quotation with one version is only the offer, without tabs.
  await visit(
    page,
    `/sales/quotations/50000000-0000-4000-8000-000000000001?${scope}`,
  );
  await expect(main.getByRole('heading', { name: /Lines/ })).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);
});

test('A quotation starts from a calculation, and a free line needs a price', async ({
  page,
}) => {
  await open(page, calculator, `/sales/quotations/new?${scope}`);
  const main = page.getByRole('main');
  const choose = async () => {
    await main.getByRole('combobox').first().fill('Fixture');
    await page.getByRole('option', { name: /Fixture Customer/ }).click();
  };
  await choose();
  await main.getByRole('button', { name: 'Add free line' }).click();
  await main.getByRole('button', { name: 'Create quotation' }).click();
  await expect(main).toContainText('Enter a name for the free line.');
  await main.getByLabel('Name', { exact: true }).fill('Training');
  await main.getByRole('button', { name: 'Create quotation' }).click();
  await expect(main).toContainText('Enter a price for the free line.');
  await main.getByLabel('Unit price in EUR').first().fill('450');
  await main.getByRole('button', { name: 'Create quotation' }).click();
  await expect(main.getByText('Training')).toBeVisible();

  await visit(page, `/sales/quotations/new?${scope}`);
  await choose();
  await main.getByLabel('Subject (optional)').fill('Loading cell');
  await main.getByRole('button', { name: 'Start with a calculation' }).click();
  await main.getByRole('button', { name: 'Start calculation' }).click();
  await expect(
    main.getByRole('heading', { name: 'From cost to price' }),
  ).toBeVisible();
});

test('The calculation fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(
    page,
    calculator,
    `/sales/quotations/${project}?${scope}#calculation`,
  );
  await expect(page.locator('[data-price]')).toBeVisible();
  await expectFits(page);
  await page.getByRole('tab', { name: 'Versions' }).click();
  await expect(
    page.getByRole('heading', { name: 'Changed since version 1' }),
  ).toBeVisible();
  await expectFits(page);
});
