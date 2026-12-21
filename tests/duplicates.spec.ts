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
    ['master-data.article.read', 'master-data.partner.read'],
    (route, url) => {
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
  const articles = section('Articles');
  const others = section('Partners');
  await expect(articles).toContainText('SIM-SERVO-5K');
  await expect(articles).toContainText('Servoantrieb 1,5 kW');
  // A failed kind says so in its own section; the other still shows.
  await expect(others).toContainText('The partners could not be compared.');
  partners = 'empty';
  await others.getByRole('button', { name: 'Try again' }).click();
  await expect(others).toContainText('No likely duplicates among 61 partners.');
  await expect(articles).toContainText('SIM-SERVO-5K');
});
