import { expect, test } from '@playwright/test';
import { openFixtureWorkspace, scope } from './support/fixture';

const query = `tenant=${scope.tenant_id}&organization=${scope.organization_id}`;
const visit = (page: import('@playwright/test').Page, path: string) =>
  page.evaluate((target) => {
    history.pushState(null, '', target);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);
const id = (n: number) =>
  `a1b2c3d4-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('Likely duplicates show a pair without facts and say per kind when there are none', async ({
  page,
  baseURL,
}) => {
  let partners: 'empty' | 'failed' = 'failed';
  await openFixtureWorkspace(
    page,
    baseURL,
    [
      'master-data.article.read',
      'master-data.partner.read',
      'manufacturing.plan.read',
    ],
    (route, url) => {
      if (url.pathname === '/v1/articles:gaps')
        return route.fulfill({
          json: {
            items: [
              { missing: 'class', count: 0, articles: [] },
              {
                missing: 'sales_price',
                count: 61,
                articles: [{ id: id(3), sku: 'SIM-PUMP', name: 'Pumpe' }],
              },
              {
                missing: 'supplier',
                count: 2,
                articles: [
                  { id: id(4), sku: 'SIM-BUILT', name: 'Baugruppe' },
                  { id: id(5), sku: 'SIM-SCREW', name: 'Schraube' },
                ],
              },
            ],
          },
        });
      if (url.pathname === '/v1/manufacturing/bom-articles')
        return route.fulfill({
          json: {
            items: [
              {
                sku: 'SIM-BUILT',
                revisions: [
                  { revision: 'A', status: 'released', effective: true },
                ],
              },
            ],
          },
        });
      if (url.pathname === '/v1/articles:duplicates')
        return route.fulfill({
          json: {
            // `facts` is optional in the contract; Master Data leaves it out.
            items: [
              {
                id: id(101),
                kind: 'article',
                reasons: ['similar_name'],
                records: [
                  {
                    id: id(1),
                    code: 'SIM-SERVO-5K',
                    name: 'Servoantrieb 5 kW',
                  },
                  {
                    id: id(2),
                    code: 'SIM-SERVO-1K5',
                    name: 'Servoantrieb 1,5 kW',
                  },
                ],
              },
            ],
            checked: 624,
            complete: true,
          },
        });
      if (url.pathname === '/v1/partners:duplicates')
        return partners === 'failed'
          ? route.fulfill({ status: 503 })
          : route.fulfill({
              json: { items: [], checked: 61, complete: true },
            });
      return undefined;
    },
  );
  await visit(page, `/master-data/duplicates?${query}`);
  const main = page.getByRole('main');
  const section = (name: string) =>
    main
      .locator('section')
      .filter({ has: page.getByRole('heading', { name, exact: true }) });
  // Missing details open with the first gap that has something to do.
  const gaps = section('Missing details');
  await expect(gaps.getByRole('link', { name: 'SIM-PUMP' })).toHaveAttribute(
    'href',
    new RegExp(`^/products/${id(3)}\\?`),
  );
  await expect(gaps).toContainText('The first 1 of 61 articles.');
  await gaps.getByRole('button', { name: 'No supplier' }).click();
  // What the company builds itself needs no supplier.
  await expect(gaps.getByRole('link', { name: 'SIM-SCREW' })).toBeVisible();
  await expect(gaps).not.toContainText('SIM-BUILT');
  await gaps.getByRole('button', { name: /^No class/ }).click();
  await expect(gaps).toContainText('Nothing is missing here.');
  const articles = section('Likely duplicate articles');
  const others = section('Likely duplicate partners');
  await expect(articles).toContainText('SIM-SERVO-5K');
  await expect(articles).toContainText('Servoantrieb 1,5 kW');
  // A failed kind says so in its own section; the other still shows.
  await expect(others).toContainText('The partners could not be compared.');
  partners = 'empty';
  await others.getByRole('button', { name: 'Try again' }).click();
  await expect(others).toContainText('No likely duplicates among 61 partners.');
  await expect(articles).toContainText('SIM-SERVO-5K');
});
