import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Route } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { parseArticleQuery } from '../src/article-query';
import { test } from '@playwright/test';
import {
  enterWorkspaceGoal,
  openWorkspaceSearch,
} from './support/workspace-search';
import { chooseScope } from './support/workspace-preferences';

const tenant = 'ddcae139-c1e8-47d2-8b48-349cb6f30ce5';
const organization = '3e793fb5-75a7-45f6-8f66-45a58fcec674';

async function signIn(page: Page, token: string) {
  await page.goto('/local-access');
  await page.getByLabel(/Demo[ -][Tt]oken/).fill(token);
  await page
    .getByRole('button', {
      name: /Use for this session|Für diese Sitzung verwenden/,
    })
    .click();
}

test('resolves bounded read-only queries without changing exact names', () => {
  expect(parseArticleQuery('Zeige mir den Artikel mit SKU nm-1000')).toEqual({
    kind: 'sku',
    value: 'NM-1000',
  });
  expect(parseArticleQuery('Find article named " Gear  Box? "')).toEqual({
    kind: 'name',
    value: ' Gear  Box? ',
  });
  for (const input of [
    'order 20 sockets',
    'Find article with SKU A or B',
    'Find article named "unfinished',
    'A'.repeat(321),
  ])
    expect(parseArticleQuery(input)).toBeNull();
});

test('distinguishes matches, denial and empty results', async ({ page }) => {
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: {
        grants: [
          {
            tenant_id: tenant,
            organization_id: organization,
            permissions: ['master-data.article.read'],
          },
        ],
      },
    }),
  );
  let status = 200;
  let requests = 0;
  await page.route('**/v1/articles:find-by-sku**', async (route) => {
    expect(route.request().headers()['x-nabs-tenant']).toBe(tenant);
    expect(route.request().headers()['x-nabs-organization']).toBe(organization);
    if (route.request().method() === 'HEAD') {
      await route.fulfill({ status: status === 403 ? 403 : 204 });
      return;
    }
    expect(route.request().method()).toBe('GET');
    expect(new URL(route.request().url()).searchParams.get('sku')).toBe('NM-1');
    requests++;
    await route.fulfill({
      status,
      json: {
        id: '242a290f-4bbc-438e-aefe-e3697a8bcd16',
        sku: 'NM-1',
        name: 'Gearbox',
        revision: 1,
      },
    });
  });
  await page.goto('/search');
  await expect(page.getByRole('status')).toContainText(
    'You do not have permission to search articles',
  );
  await signIn(page, 'synthetic-reader');
  await enterWorkspaceGoal(page, 'NM-1');
  const search = () => enterWorkspaceGoal(page, 'NM-1');
  const result = page.getByRole('link', { name: 'NM-1 — Gearbox' });
  await expect(result).toBeVisible();
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'View help' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(result).toBeFocused();
  status = 404;
  await search();
  await expect(page.getByRole('status')).toContainText('No matching articles');
  await expect(result).toHaveCount(0);
  status = 403;
  await search();
  await expect(page.getByRole('status')).toContainText(
    'You do not have permission to search articles',
  );
  expect(requests).toBe(2);
});

const candidates = Array.from({ length: 5 }, (_, index) => ({
  id: `242a290f-4bbc-438e-aefe-e3697a8bcd1${index}`,
  sku: `NM-${index + 1}`,
  name: 'Gearbox',
  revision: 2,
}));
const [first, second] = candidates;
const confirmation = 'Article selected.';

async function openNameAnswer(
  page: Page,
  read: (route: Route) => void | Promise<void>,
  token = 'synthetic-reader',
) {
  const permissions = ['master-data.article.read'];
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: {
        grants: [
          { tenant_id: tenant, organization_id: organization, permissions },
          {
            tenant_id: 'cf98e31a-ec60-448e-98b2-b81a40e859c0',
            organization_id: organization,
            permissions,
          },
        ],
      },
    }),
  );
  await page.route('**/v1/articles:find-by-name**', (route) => {
    if (route.request().method() === 'HEAD')
      return route.fulfill({ status: 204 });
    expect(route.request().method()).toBe('GET');
    expect(new URL(route.request().url()).searchParams.get('name')).toBe(
      'Gearbox',
    );
    return route.fulfill({ json: { matches: candidates, hasMore: true } });
  });
  await page.route('**/v1/articles/**', (route) => {
    expect(route.request().method()).toBe('GET');
    expect(route.request().headers()).toMatchObject({
      authorization: 'Bearer ' + token,
      'x-nabs-tenant': tenant,
      'x-nabs-organization': organization,
    });
    return read(route);
  });
  await signIn(page, token);
  await searchByName(page);
}

async function searchByName(page: Page) {
  await enterWorkspaceGoal(page, 'Find article named "Gearbox"');
  await expect(
    page.getByRole('link', { name: 'NM-5 — Gearbox' }),
  ).toBeVisible();
}

async function followUp(page: Page, phrase: string) {
  const input = page.getByLabel(/^(Follow-up|Folgeabfrage)$/);
  await input.fill(phrase);
  await input.press('Enter');
}

test('English follow-up only reads a displayed ID and can be cleared', async ({
  page,
}) => {
  const reads: string[] = [];
  await openNameAnswer(page, (route) => {
    reads.push(new URL(route.request().url()).pathname);
    return route.fulfill({ json: first });
  });
  await followUp(page, 'Only SKU NM-6');
  await expect(page.getByRole('status')).toContainText(
    'article no. was not displayed',
  );
  await followUp(page, 'Only SKU NM-1 or NM-2');
  await expect(page.getByRole('status')).toContainText(
    'choose a displayed article no.',
  );
  expect(reads).toEqual([]);
  await followUp(page, 'Only article no. nm-1');
  await expect(page.getByRole('status')).toHaveText(confirmation);
  expect(reads).toEqual([`/v1/articles/${first.id}`]);
  await expect(
    page.getByRole('heading', { name: 'Exact-name search: Gearbox' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'NM-1 — Gearbox' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'NM-2 — Gearbox' })).toHaveCount(
    0,
  );
  await expect(page.getByText('Revision: 2')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search context' }).click();
  await expect(
    page.getByRole('heading', { name: 'Search results' }),
  ).toBeFocused();
  await expect(page.getByRole('link', { name: 'NM-1 — Gearbox' })).toHaveCount(
    0,
  );
  await expect(page.getByLabel('Follow-up', { exact: true })).toHaveCount(0);
});

test.describe('German article continuation', () => {
  test.use({ locale: 'de-DE' });

  test('supports Nur Artikelnummer and keyboard selection with the same owner read', async ({
    page,
  }) => {
    const ids: string[] = [];
    await openNameAnswer(page, (route) => {
      const id = new URL(route.request().url()).pathname.split('/').at(-1);
      const article = candidates.find((candidate) => candidate.id === id);
      expect(article).toBeDefined();
      if (!article) return route.abort();
      ids.push(article.id);
      return route.fulfill({ json: article });
    });
    await followUp(page, 'Nur Artikelnummer NM-2');
    const status = page.getByRole('status');
    await expect(status).toHaveText('Artikel ausgewählt.');
    const select = page.getByLabel('Angezeigte Artikelnummer wählen');
    await select.focus();
    await select.press('ArrowDown');
    await expect(select).toHaveValue(first.sku);
    const check = page.getByRole('button', {
      name: 'Gewählte Artikelnummer prüfen',
    });
    await expect(check).toBeEnabled();
    await check.press('Enter');
    await expect(status).toHaveText('Artikel ausgewählt.');
    expect(ids).toEqual([second.id, first.id]);
    await expect(
      page.getByRole('link', { name: 'NM-1 — Gearbox' }),
    ).toBeVisible();
    const audit = await new AxeBuilder({ page }).include('main').analyze();
    expect(audit.violations).toEqual([]);
  });
});

for (const [label, status, changes, message] of [
  [
    'reauthorization denied',
    403,
    {},
    'You do not have permission to search articles',
  ],
  ['missing ID', 404, {}, 'changed or is no longer available'],
  ['unavailable owner', 503, {}, 'Article search unavailable'],
  ['partial response', 206, {}, 'Article search unavailable'],
  ['changed ID', 200, { id: second.id }, 'changed or is no longer available'],
  [
    'changed SKU',
    200,
    { sku: second.sku },
    'changed or is no longer available',
  ],
  [
    'changed name',
    200,
    { name: 'Renamed' },
    'changed or is no longer available',
  ],
  ['older revision', 200, { revision: 1 }, 'changed or is no longer available'],
  ['newer revision', 200, { revision: 3 }, 'changed or is no longer available'],
] as const) {
  test(`continuation with ${label} cannot confirm an article`, async ({
    page,
  }) => {
    await openNameAnswer(page, (route) =>
      route.fulfill({ status, json: { ...first, ...changes } }),
    );
    await followUp(page, 'Only SKU NM-1');
    await expect(page.getByRole('status')).toContainText(message);
    await expect(
      page.getByRole('link', { name: 'NM-1 — Gearbox' }),
    ).toHaveCount(0);
  });
}

test('a late read cannot replace a newer selection or extend the original TTL', async ({
  page,
}) => {
  await page.clock.install();
  let delayed: Route | undefined;
  await openNameAnswer(page, (route) => {
    if (route.request().url().endsWith(second.id))
      return route.fulfill({ json: second });
    delayed = route;
  });
  await page.clock.fastForward(110_000);
  await followUp(page, 'Only SKU NM-1');
  await expect(page.getByRole('status')).toContainText('Checking');
  await expect.poll(() => delayed).toBeDefined();
  await followUp(page, 'Only SKU NM-2');
  await expect(page.getByRole('status')).toHaveText(confirmation);
  await delayed?.fulfill({ json: first });
  await expect(
    page.getByRole('link', { name: 'NM-2 — Gearbox' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'NM-1 — Gearbox' })).toHaveCount(
    0,
  );
  await page.clock.fastForward(10_000);
  await expect(page.getByRole('status')).toContainText(
    'search context expired',
  );
  await expect(
    page.getByRole('heading', { name: 'Search results' }),
  ).toBeFocused();
  await expect(page.getByRole('link', { name: 'NM-2 — Gearbox' })).toHaveCount(
    0,
  );
});

test('an in-flight continuation cannot confirm after the deadline', async ({
  page,
}) => {
  await page.clock.install();
  let delayed: Route | undefined;
  await openNameAnswer(page, (route) => {
    delayed = route;
  });
  await page.clock.fastForward(115_000);
  await followUp(page, 'Only SKU NM-1');
  await expect.poll(() => delayed).toBeDefined();
  await page.clock.fastForward(5_000);
  await expect(page.getByRole('status')).toContainText(
    'search context expired',
  );
  await delayed?.fulfill({ json: first });
  await expect(page.getByRole('link', { name: 'NM-1 — Gearbox' })).toHaveCount(
    0,
  );
});

test('credential expiry discards the context even with the same scope selected', async ({
  page,
}) => {
  const now = new Date('2026-01-01T10:00:00Z');
  await page.clock.install({ time: now });
  const payload = Buffer.from(
    JSON.stringify({ exp: now.getTime() / 1000 + 60 }),
  ).toString('base64url');
  let delayed: Route | undefined;
  await openNameAnswer(
    page,
    (route) => {
      delayed = route;
    },
    `synthetic.${payload}.fixture`,
  );
  await page.clock.fastForward(55_000);
  await followUp(page, 'Only SKU NM-1');
  await expect.poll(() => delayed).toBeDefined();
  await page.clock.fastForward(5_000);
  await expect(page.getByRole('status')).toContainText(
    'You do not have permission to search articles',
  );
  await delayed?.fulfill({ json: first });
  await expect(page.getByLabel('Follow-up', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'NM-1 — Gearbox' })).toHaveCount(
    0,
  );
});

test('query edits, verified scope changes and leaving search discard the context', async ({
  page,
}) => {
  let delayed: Route | undefined;
  await openNameAnswer(page, (route) => {
    delayed = route;
  });
  const followUpInput = page.getByLabel('Follow-up', { exact: true });
  await followUp(page, 'Only SKU NM-1');
  await expect.poll(() => delayed).toBeDefined();
  const input = await openWorkspaceSearch(page);
  await input.fill('Find article named "Other"');
  await expect(followUpInput).toHaveCount(0);
  await delayed?.fulfill({ json: first });
  await expect(page.getByRole('link', { name: 'NM-1 — Gearbox' })).toHaveCount(
    0,
  );

  await searchByName(page);
  await chooseScope(page, '1');
  await expect(followUpInput).toHaveCount(0);
  // The scope change closes the search; reopened, it starts empty.
  await expect(input).toBeHidden();
  await openWorkspaceSearch(page);
  await expect(input).toHaveValue('');
  await input.press('Escape');
  await expect(input).toBeHidden();
  await chooseScope(page, '0');
  await expect(followUpInput).toHaveCount(0);

  await searchByName(page);
  await page.getByRole('link', { name: 'NM-1 — Gearbox' }).click();
  await page.goBack();
  // Back does not reopen the search dialog or its follow-up context.
  await expect(input).toBeHidden();
  await expect(followUpInput).toHaveCount(0);
});

test('Products search uses the exact name in the selected scope', async ({
  page,
}) => {
  const name = '  Gear  Box? ';
  let detailReads = 0;
  await page.route(`**/v1/articles/${first.id}`, (route) => {
    expect(route.request().method()).toBe('GET');
    expect(route.request().headers()).toMatchObject({
      'x-nabs-tenant': tenant,
      'x-nabs-organization': organization,
    });
    detailReads++;
    return route.fulfill({ json: { ...first, name } });
  });
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: {
        grants: [
          {
            tenant_id: tenant,
            organization_id: organization,
            permissions: ['master-data.article.read'],
          },
        ],
      },
    }),
  );
  await page.route('**/v1/articles:find-by-name**', (route) => {
    if (route.request().method() === 'HEAD')
      return route.fulfill({ status: 204 });
    expect(new URL(route.request().url()).searchParams.get('name')).toBe(name);
    expect(route.request().headers()['x-nabs-organization']).toBe(organization);
    return route.fulfill({
      json: { matches: [{ ...first, name }], hasMore: false },
    });
  });
  await page.goto('/products/search-by-name');
  await expect(page.getByRole('status')).toContainText(
    'You do not have permission to search articles',
  );
  await signIn(page, 'synthetic-reader');
  await page.getByRole('link', { name: 'Master data', exact: true }).click();
  // The name search has no page link since list searches moved into the
  // central search; its route stays directly reachable.
  await page.evaluate(() => {
    history.pushState(null, '', '/products/search-by-name');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await enterWorkspaceGoal(page, name);
  const link = page.getByRole('link', { name: /NM-1 — Gear Box/ });
  const detailUrl = `/products/${first.id}?tenant=${tenant}&organization=${organization}`;
  await expect(link).toHaveAttribute('href', detailUrl);
  const help = page.getByRole('button', { name: 'View help' });
  await help.press('Enter');
  const guide = page.getByRole('dialog', { name: 'Article guide' });
  await expect(guide).toContainText('up to 5 matches, with no next page');
  await expect(guide).toContainText('company and organization chosen');
  await page.keyboard.press('Escape');
  await expect(help).toBeFocused();
  // Reading the help keeps the result in place.
  await expect(link).toHaveAttribute('href', detailUrl);
  expect(detailReads).toBe(0);

  await link.press('Enter');
  await expect(page).toHaveURL(detailUrl);
  await expect(page.getByRole('main')).not.toContainText(first.id);
  await help.press('Enter');
  await expect(guide).not.toContainText('article ID');
  await expect(guide).toContainText('The purchasing unit');
  // The detail and its commercial section each read the article once.
  await expect.poll(() => detailReads).toBe(2);
});
