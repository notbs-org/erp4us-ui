import { registryPageRead } from './support/registry-page-reads';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Route } from '@playwright/test';
import { forgetWorkspaceSignIn } from './support/preview-browser';
import { shortPurchaseInput } from '../src/manual-purchase-input';
import {
  missingWorkspaceField,
  parseWorkspaceGoal,
} from '../src/workspace-goal';
import { recordNumberQuery } from '../src/record-number-search';
import { connectStockReader } from './support/stock-threshold-signin';
import { test } from '@playwright/test';
import {
  chooseScope,
  openWorkspaceAccess,
  openWorkspaceHome,
  personalSettings,
  setWorkspaceLanguage,
} from './support/workspace-preferences';
import {
  closeWorkspaceSearch,
  openWorkspaceSearch,
  workspaceGoal,
  workspaceSearchDialog,
  workspaceSearchTrigger,
} from './support/workspace-search';

test('recognizes explicit English and German workspace goals', () => {
  expect(parseWorkspaceGoal('Find article NM-1000')).toEqual({
    kind: 'article',
    filter: { kind: 'sku', value: 'NM-1000' },
  });
  expect(parseWorkspaceGoal('Zeige Artikel namens "Platte A"')).toEqual({
    kind: 'article',
    filter: { kind: 'name', value: 'Platte A' },
  });
  for (const text of [
    'Bestelle 20 Eingangsbuchsen',
    'Order twenty new input sockets for the machine.',
    'Bestell mir bitte zwanzig neue Eingangsbuchsen für die Maschine.',
  ]) {
    expect(parseWorkspaceGoal(text)).toEqual({ kind: 'purchase', text });
  }
  expect(shortPurchaseInput('Bestelle 20 Eingangsbuchsen')).toEqual({
    kind: 'exact_name',
    name: 'Eingangsbuchsen',
    quantity: 20,
  });
});

test('purchase order numbers open the directory from the global input in either language', () => {
  expect(parseWorkspaceGoal('PO-00000001')).toEqual({
    kind: 'purchase-orders',
    number: 'PO-00000001',
  });
  for (const text of ['Find purchase orders', 'Bestellungen finden']) {
    expect(parseWorkspaceGoal(text)).toEqual({
      kind: 'purchase-orders',
      number: undefined,
    });
    expect(parseWorkspaceGoal(`${text} po-00000042`)).toEqual({
      kind: 'purchase-orders',
      number: 'PO-00000042',
    });
    expect(parseWorkspaceGoal(`${text} PO-1`), text).toBeNull();
    expect(parseWorkspaceGoal(`${text} VECTOR`), text).toBeNull();
  }
  expect(parseWorkspaceGoal('PO-1')).toBeNull();
  expect(parseWorkspaceGoal('po-00000001')).toBeNull();
});

test('quotation numbers and phrases open Sales quotations in either language', () => {
  expect(parseWorkspaceGoal('SQ-00000001')).toEqual({
    kind: 'sales-quotations',
    number: 'SQ-00000001',
  });
  for (const text of [
    'Find quotations',
    'Find sales quotations',
    'Angebote finden',
  ]) {
    expect(parseWorkspaceGoal(text)).toEqual({
      kind: 'sales-quotations',
      number: undefined,
    });
    expect(parseWorkspaceGoal(`${text} sq-00000042`)).toEqual({
      kind: 'sales-quotations',
      number: 'SQ-00000042',
    });
    expect(parseWorkspaceGoal(`${text} SQ-00000000`), text).toBeNull();
    expect(parseWorkspaceGoal(`${text} ATLAS`), text).toBeNull();
  }
  expect(parseWorkspaceGoal('SQ-1')).toBeNull();
});

test('business number prefixes are read as record searches, padded when they name one number', () => {
  expect(recordNumberQuery('sq-0000')).toEqual({
    kind: 'quotation',
    prefix: 'SQ-0000',
    exact: null,
  });
  expect(recordNumberQuery('SO-7')).toEqual({
    kind: 'sales-order',
    prefix: 'SO-7',
    exact: 'SO-00000007',
  });
  expect(recordNumberQuery('po12')).toEqual({
    kind: 'purchase-order',
    prefix: 'PO-12',
    exact: 'PO-00000012',
  });
  expect(recordNumberQuery('PO-')?.exact).toBeNull();
  for (const text of ['so', 'SO-1A', 'Find SO-1', 'SX-1'])
    expect(recordNumberQuery(text), text).toBeNull();
});

test('requires clarification for unsupported, ambiguous and oversized goals', () => {
  for (const text of [
    '',
    'Help',
    'NM-1000',
    'How much stock is available?',
    'Find article NM-1000 or NM-2000',
    'Find article with SKU',
    'Find article named',
    'Bestelle 20 Buchsen oder Platten',
    'Order 20 sockets and 5 plates',
    'Order 20 new input sockets',
    'Order zero sockets for the machine',
    `Bestelle 20 ${'ß'.repeat(280)}`,
    `Order 20 new ${'A'.repeat(121)} for the machine`,
  ]) {
    expect(parseWorkspaceGoal(text), text).toBeNull();
  }
});

test('only offers a missing field for a whole, incomplete read-only phrase', () => {
  for (const [text, field] of [
    ['Find article with SKU?', 'article-sku'],
    ['Finde Artikel', 'article-sku'],
    ['Find article named ""', 'article-name'],
    ['Zeige Artikel namens', 'article-name'],
  ] as const) {
    expect(parseWorkspaceGoal(text), text).toBeNull();
    expect(missingWorkspaceField(text), text).toBe(field);
  }
  for (const text of [
    'Help',
    'Find article NM-1000 or NM-2000',
    'Find article with SKU and update it',
    'Reorder which items have fewer than 10 pieces available?',
    'Welche Artikel haben weniger als Stück auf Lager und sollen nachbestellt werden?',
    'Which items have at most 10 pieces available?',
    'Find article\nwith SKU',
  ]) {
    expect(missingWorkspaceField(text), text).toBeNull();
  }
});

const tenant = 'ddcae139-c1e8-47d2-8b48-349cb6f30ce5';
const organization = '3e793fb5-75a7-45f6-8f66-45a58fcec674';
const otherOrganization = '50c1473d-dfcc-4285-9f93-5d4637b06ca5';
const article = {
  id: '242a290f-4bbc-438e-aefe-e3697a8bcd16',
  sku: 'NM-1000',
  name: 'Eingangsbuchsen',
  revision: 1,
};

async function openWorkspace(page: Page, provider = false) {
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: {
        grants: [
          {
            tenant_id: tenant,
            organization_id: organization,
            permissions: [
              'master-data.article.read',
              'procurement.manual-draft.write',
              'procurement.purchase-order.read',
            ],
          },
          {
            tenant_id: tenant,
            organization_id: otherOrganization,
            permissions: ['master-data.article.read'],
          },
          {
            tenant_id: tenant,
            organization_id: 'fc16349a-e728-4d85-9e45-108da6091b25',
            permissions: ['master-data.partner.read'],
          },
        ],
      },
    }),
  );
  if (provider) {
    await connectStockReader(page, 'synthetic-workspace-buyer');
  } else {
    await page.goto('/local-access');
    await page.getByLabel(/Demo[ -][Tt]oken/).fill('synthetic-workspace-buyer');
    await page
      .getByRole('button', {
        name: /Use for this session|Für diese Sitzung verwenden/,
      })
      .click();
  }
  await openWorkspaceHome(page);
  // The access page's header trigger disappears when home takes over search.
  await expect(page.locator('.search-home-input')).toBeVisible();
}

const articleSearch = '/v1/articles:catalog';
// Typing runs read-only live lookups; goals themselves must not read owners.
const liveLookup = (path: string) =>
  path === articleSearch ||
  path.startsWith('/v1/partners') ||
  registryPageRead(path);
const motor = { ...article, name: 'Motor 48V', sku: 'NM-1010' };
const rankedArticles = (found: (typeof motor)[]) => ({
  items: found.map((item) => ({
    ...item,
    management: { lifecycle: 'active', preferred: false },
  })),
  next_after: null,
  truncated: false,
});

test('fixture: Extended Search opens by Enter, restores a safe bookmark and keeps phrases out of history', async ({
  page,
}) => {
  const reads: string[] = [];
  await page.route(`**${articleSearch}`, async (route) => {
    const request = route.request();
    const { query, filters } = request.postDataJSON();
    reads.push(query);
    expect(request.headers()['x-nabs-tenant']).toBe(tenant);
    expect(request.headers()['x-nabs-organization']).toBe(organization);
    expect(new URL(request.url()).search).toBe('');
    return route.fulfill({
      json: rankedArticles(filters.lifecycle ? [] : [motor]),
    });
  });
  await openWorkspace(page, true);
  const input = await openWorkspaceSearch(page);
  const main = page.getByRole('main');
  const heading = main.getByRole('heading', { name: 'Extended Search' });
  await input.fill('motor');
  await input.press('Enter');
  await expect(heading).toBeVisible();
  await expect(main.getByRole('link', { name: motor.sku })).toBeVisible();
  // Without partner rights there is nothing to choose between.
  await expect(main).not.toContainText('Business partners');
  await expect(
    main.getByRole('navigation', { name: 'Filter by object type' }),
  ).toHaveCount(0);
  await main.getByLabel('Lifecycle', { exact: true }).selectOption('active');
  await main.getByRole('button', { name: 'Apply filters' }).click();
  const none = main.getByText(/No (?:matching )?articles/);
  await expect(none).toBeVisible();
  await expect(main.getByRole('link', { name: motor.sku })).toHaveCount(0);
  const bookmark = page.url();
  expect(new URL(bookmark).searchParams.get('lifecycle')).toBe('active');
  const before = reads.length;
  // A reload in a signed-in tab would first try a silent provider sign-in.
  await forgetWorkspaceSignIn(page);
  await page.reload();
  await expect(main.getByRole('link', { name: motor.sku })).toHaveCount(0);
  expect(reads).toHaveLength(before);
  await openWorkspaceAccess(page, { returning: true });
  await page.getByRole('button', { name: /Keycloak/ }).click();
  await expect(page).toHaveURL(bookmark);
  await expect(main.getByLabel('Lifecycle', { exact: true })).toHaveValue(
    'active',
  );
  await expect(none).toBeVisible();

  await openWorkspaceSearch(page);
  await input.fill('Motro 48V');
  await input.press('Enter');
  await expect(heading).toBeVisible();
  await expect(main.getByRole('link', { name: motor.sku })).toBeVisible();
  expect(new URL(page.url()).searchParams.has('q')).toBe(false);
  expect(
    await page.evaluate(() => JSON.stringify(history.state)),
  ).not.toContain('Motro 48V');
  await page.goBack();
  await expect(page).toHaveURL(bookmark);
  await expect(none).toBeVisible();
  await page.goForward();
  await expect(main).toContainText('Enter a keyword or business reference');
  await expect(main.getByRole('link', { name: motor.sku })).toHaveCount(0);

  await openWorkspaceSearch(page);
  await input.fill('Motoren suchen');
  await input.press('Enter');
  await expect(main.getByRole('link', { name: motor.sku })).toBeVisible();
  expect(reads.at(-1)).toBe('motor');
});

test('fixture: the mobile global input opens the scoped article read and clears it on scope change', async ({
  page,
}) => {
  if (!test.info().project.metadata.uiAuditSourceSha)
    await page.setViewportSize({ width: 320, height: 720 });
  const methods: string[] = [];
  const intentRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/v1/workspace/goals') {
      intentRequests.push(request.method());
    }
  });
  await page.route('**/v1/articles:find-by-sku**', async (route) => {
    const request = route.request();
    methods.push(request.method());
    expect(request.headers()['x-nabs-organization']).toBe(organization);
    if (request.method() === 'HEAD') {
      await route.fulfill({ status: 204 });
      return;
    }
    expect(new URL(request.url()).searchParams.get('sku')).toBe(article.sku);
    await route.fulfill({ json: article });
  });
  await openWorkspace(page);
  expect(await page.locator('html').evaluate((el) => el.scrollWidth)).toBe(
    page.viewportSize()?.width,
  );
  const input = await openWorkspaceSearch(page);
  await expect(input).toHaveAccessibleDescription(
    /Search by article no\. or name/,
  );
  // Neither example records nor unrelated commands fill an empty search.
  await expect(workspaceSearchDialog(page).getByRole('option')).toHaveCount(0);
  await input.fill('NM');
  await expect(workspaceSearchDialog(page).getByRole('option')).toHaveCount(0);
  await input.clear();
  const scan = await new AxeBuilder({ page })
    .include('.search-center')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(scan.violations).toEqual([]);
  await input.fill('Find article NM-1000');
  await expect(page).toHaveURL(/\/$/);
  expect(methods).toEqual([]);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByRole('main')).toBeFocused();
  const result = page.getByRole('link', { name: 'NM-1000 — Eingangsbuchsen' });
  await expect(
    page.getByRole('heading', { name: 'Search results' }),
  ).toBeVisible();
  await expect(result).toBeVisible();
  await expect(
    page.getByText('Interpreted filter', { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('main dd', {
      hasText: /^Company \(1\)$/,
    }),
  ).toBeVisible();
  // From the phone's Menu button, traverse the header to the result.
  const toggle = page.getByRole('button', { name: 'Show settings and help' });
  await page.locator('button[data-sidebar="trigger"]').focus();
  const crumbs = page
    .getByRole('navigation', { name: 'Breadcrumbs' })
    .getByRole('link');
  for (const crumb of await crumbs.all()) {
    await page.keyboard.press('Tab');
    await expect(crumb).toBeFocused();
  }
  // One row in visual order: the levels above, the search, the toggle for the tools.
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Earlier levels' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(workspaceSearchTrigger(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(result).toBeFocused();
  await expect(result).toBeInViewport();
  await expect(
    page.getByRole('link', { name: 'Search ERP', exact: true }),
  ).toHaveCount(0);
  expect(methods).toEqual(['HEAD', 'GET']);
  await chooseScope(page, { value: '1' });
  await expect(result).toHaveCount(0);
  await openWorkspaceSearch(page);
  await expect(input).toHaveValue('');
  expect(methods).toEqual(['HEAD', 'GET']);
  expect(intentRequests).toEqual([]);
});

test('fixture: incomplete article goals ask for missing details in the same field', async ({
  page,
}) => {
  const businessRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/^\/v[12]\//.test(path) && path !== '/v1/session' && !liveLookup(path))
      businessRequests.push(path);
  });
  await openWorkspace(page);
  const input = await openWorkspaceSearch(page);
  const notice = page.locator('#workspace-goal-notice');
  await input.fill('Find article with SKU');
  await input.press('Enter');
  await expect(input).toHaveValue('Find article with SKU');
  await expect(input).toHaveAccessibleDescription(/Add the exact article no\./);
  await expect(input).toBeFocused();
  await input.fill('Find article with SKU and update it');
  await input.press('Enter');
  await expect(notice).toContainText('did not match a supported goal');

  await closeWorkspaceSearch(page);
  await setWorkspaceLanguage(page, 'de');
  const germanInput = await openWorkspaceSearch(page);
  await germanInput.fill('Zeige Artikel namens');
  await germanInput.press('Enter');
  await expect(notice).toContainText('Ergänze die genaue Artikelbezeichnung');
  await expect(germanInput).toBeFocused();
  await expect(page).toHaveURL(/\/$/);
  await expect(germanInput).toHaveValue('Zeige Artikel namens');

  await closeWorkspaceSearch(page);
  await setWorkspaceLanguage(page, 'en');
  await chooseScope(page, { value: '2' });
  await openWorkspaceSearch(page);
  await expect(input).toHaveValue('');
  await expect(notice).toBeEmpty();
  await expect(
    page.getByRole('option', { name: 'Find article NM-1000' }),
  ).toHaveCount(0);
  await input.fill('Find article named');
  await input.press('Enter');
  await expect(notice).toContainText(
    'You do not have permission for this in this company.',
  );
  expect(businessRequests).toEqual([]);
});

test('fixture: the compact Workspace search opens and closes by keyboard on every page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await openWorkspace(page);
  await setWorkspaceLanguage(page, 'de');
  const trigger = workspaceSearchTrigger(page);
  await trigger.press('Enter');
  const dialog = workspaceSearchDialog(page);
  await expect(workspaceGoal(page)).toBeFocused();
  await expect(
    dialog.getByRole('link', {
      name: 'Einkaufsentwurf vorbereiten',
      exact: true,
    }),
  ).toBeVisible();
  await workspaceGoal(page).press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  const scan = await new AxeBuilder({ page }).analyze();
  expect(scan.violations).toEqual([]);

  await page.getByRole('button', { name: 'Menü', exact: true }).click();
  await page.getByRole('link', { name: 'Stammdaten', exact: true }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(trigger).toBeVisible();
  await trigger.press('Enter');
  await expect(workspaceGoal(page)).toBeFocused();
  expect(await page.locator('html').evaluate((el) => el.scrollWidth)).toBe(360);
});

test('fixture: write goals only open existing review forms, and ambiguous or denied goals stay put', async ({
  page,
}) => {
  const businessRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/^\/v[12]\//.test(path) && path !== '/v1/session' && !liveLookup(path))
      businessRequests.push(`${request.method()} ${path}`);
  });
  const previewPath = '/v1/procurement/manual-draft-preview';
  await page.route(`**${previewPath}`, async (route) => {
    expect(route.request().postDataJSON().input).toEqual({
      kind: 'exact_name',
      quantity: 20,
      name: article.name,
    });
    await route.fulfill({
      json: {
        tenant_id: tenant,
        organization_id: organization,
        actor_id: '254474cf-c105-473e-9843-38dd023d8a39',
        quantity: '20',
        unit: 'EA',
        resolution: {
          status: 'ambiguous',
          candidates: [
            article,
            {
              ...article,
              sku: 'NM-2000',
              id: '08e19151-a21b-4d15-beaf-e60cb20b723b',
            },
          ],
          has_more: false,
        },
      },
    });
  });
  await openWorkspace(page);
  const input = await openWorkspaceSearch(page);
  const notice = page.locator('#workspace-goal-notice');
  await expect(notice).toHaveAttribute('aria-live', 'polite');
  await input.press('Enter');
  await expect(notice).toHaveText('Enter a goal.');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  for (const text of [
    'How much stock is available?',
    'Find article NM-1000 or NM-2000',
    'Reorder which items have fewer than 10 pieces available?',
  ]) {
    await input.fill(text);
    await expect(notice).toBeEmpty();
    await input.press('Enter');
    await expect(input).toBeFocused();
    await expect(input).toHaveValue(text);
    await expect(input).toHaveAccessibleDescription(
      /did not match a supported goal/,
    );
    await expect(notice).toContainText('did not match a supported goal');
    await expect(page).toHaveURL(/\/$/);
    expect(businessRequests).toEqual([]);
  }

  // Never propose a made-up order quantity or article. Only the user's
  // complete request opens the review form.
  const prompt = 'Bestelle 20 Eingangsbuchsen';
  await closeWorkspaceSearch(page);
  await setWorkspaceLanguage(page, 'de');
  const germanInput = await openWorkspaceSearch(page);
  await germanInput.fill('Bestelle');
  await expect(page.getByRole('option', { name: prompt })).toHaveCount(0);
  await germanInput.fill(prompt);
  await germanInput.press('Enter');
  await expect(page).toHaveURL(/\/purchase-drafts$/);
  const purchaseInput = page.getByLabel(
    /^(Describe what you need to buy|Beschreibe, was du einkaufen möchtest)$/,
  );
  await expect(purchaseInput).toHaveValue(prompt);
  expect(
    await page.evaluate(() => JSON.stringify(history.state)),
  ).not.toContain(prompt);
  expect(businessRequests).toEqual([]);
  await setWorkspaceLanguage(page, 'en');
  await purchaseInput.press('Enter');
  await expect(
    page.getByRole('button', { name: 'NM-1000 — Eingangsbuchsen' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save draft' })).toHaveCount(0);
  expect(businessRequests).toEqual([`POST ${previewPath}`]);

  await setWorkspaceLanguage(page, 'en');
  await chooseScope(page, { value: '1' });
  await openWorkspaceSearch(page);
  await expect(input).toHaveValue('');
  await input.fill(prompt);
  await input.press('Enter');
  await expect(notice).toContainText(
    'You do not have permission for this in this company.',
  );
  await expect(input).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/purchase-drafts$/);
  await expect(
    page.getByRole('link', { name: 'Prepare a purchase draft' }),
  ).toHaveCount(0);
  await closeWorkspaceSearch(page);
  await chooseScope(page, { value: '2' });
  await openWorkspaceSearch(page);
  await expect(input).toHaveValue('');
  await input.fill('Find article NM-1000');
  await input.press('Enter');
  await expect(notice).toContainText(
    'You do not have permission for this in this company.',
  );
  await closeWorkspaceSearch(page);
  await chooseScope(page, { value: '0' });
  expect(businessRequests).toEqual([`POST ${previewPath}`]);
});
