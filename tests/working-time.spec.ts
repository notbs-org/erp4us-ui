import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { workingTime } from '../scripts/mock/working-time.mjs';
import { twoLineOrder } from '../scripts/mock/two-line-order.mjs';
import { openFixtureWorkspace, scope } from './support/fixture';

const order = {
  kind: 'sales_order',
  id: '5c9d7f62-1c0e-4b0c-9f63-0d1c7b9e4a11',
  number: 'SO-00000012',
  label: 'Northwind Machines',
};
const record = 'registry.working-time.record';

async function open(
  page: Page,
  origin: string | undefined,
  permissions: string[],
  work = workingTime([order]),
) {
  await openFixtureWorkspace(page, origin, permissions, (route, url) => {
    const request = route.request();
    const answer = work.handle(
      request.method(),
      url.pathname,
      url.searchParams,
      request.postDataJSON() as unknown,
      { permissions },
    );
    return answer
      ? route.fulfill({ status: answer.status, json: answer.json })
      : undefined;
  });
  return work;
}

test('fixture: one thing runs until the person says something else', async ({
  page,
  baseURL,
}) => {
  await page.clock.install({ time: new Date('2026-12-16T09:00:00Z') });
  const work = workingTime([order]);
  await open(page, baseURL, [record], work);
  const header = page.getByRole('banner');
  await header
    .getByRole('button', { name: 'What are you working on?' })
    .click();
  const box = page.getByRole('dialog', { name: 'Working time' });
  await box.getByLabel('What are you working on?').fill('so-12');
  await box.getByRole('button', { name: 'Start', exact: true }).click();
  const chip = header.getByRole('button', { name: /^Working on/ });
  await expect(chip).toHaveText(/SO-12\s*0:00/);

  // Something else in one's own words; the order goes on with one click.
  await chip.click();
  await expect(box).toContainText('Northwind Machines');
  await box.getByLabel('What are you working on?').fill('Tidy the workshop');
  await page.keyboard.press('Enter');
  await expect(chip).toHaveText(/Tidy the workshop/);

  // A number nobody knows is said, and nothing changes.
  await chip.click();
  await box.getByLabel('What are you working on?').fill('SO-99');
  await page.keyboard.press('Enter');
  await expect(box).toContainText('There is nothing with this number');
  await box.getByRole('button', { name: 'Stop' }).click();
  await expect(
    header.getByRole('button', { name: 'What are you working on?' }),
  ).toBeVisible();
});

test('fixture: times are added, corrected and removed on one page', async ({
  page,
  baseURL,
}) => {
  const work = workingTime([order]);
  work.book(order, 0, 90, 'Wiring');
  // Ran on overnight: somebody has to say how long it took.
  work.book({ kind: 'other', label: 'Workshop' }, 0, null);
  await open(page, baseURL, [record], work);
  await page
    .getByRole('navigation', { name: 'Modules' })
    .getByRole('link', { name: 'Working time' })
    .click();
  const main = page.getByRole('main');
  await expect(main).toContainText('Total 1:30 h');
  await expect(main.getByRole('link', { name: 'SO-00000012' })).toHaveAttribute(
    'href',
    new RegExp(`^/sales/orders/${order.id}`),
  );
  // Without the right nobody sees that others exist.
  await expect(main.getByLabel('Show everybody')).toHaveCount(0);

  await main.getByRole('button', { name: /^Correct Workshop on/ }).click();
  const form = page.getByRole('dialog');
  await expect(form).toContainText('Say how long it really took');
  await form.getByLabel('Duration').fill('a while');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toContainText('Check the day and the duration');
  await form.getByLabel('Duration').fill('45 min');
  await expect(form).toContainText('0:45 h');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
  await expect(main).toContainText('Total 2:15 h');

  await main.getByRole('button', { name: 'Add time' }).click();
  await form.getByLabel('Work', { exact: true }).fill('SO-12');
  await form.getByLabel('Duration').fill('1,5');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(main).toContainText('Total 3:45 h');

  await main.getByRole('button', { name: /^Correct Workshop on/ }).click();
  await form.getByRole('button', { name: 'Remove' }).click();
  await expect(main).toContainText('Total 3:00 h');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('fixture: an administrator switches it on; without it nothing shows', async ({
  page,
  baseURL,
}) => {
  const work = workingTime([order]);
  work.functions.working_time = false;
  await open(page, baseURL, [record, 'registry.functions.manage'], work);
  const menu = page.getByRole('navigation', { name: 'Modules' });
  const idle = page.getByRole('button', { name: 'What are you working on?' });
  await menu.getByRole('link', { name: 'Administration', exact: true }).click();
  await menu.getByRole('link', { name: 'Companies', exact: true }).click();
  const choice = page.getByRole('checkbox', { name: /^Record working time/ });
  await expect(choice).not.toBeChecked();
  await expect(idle).toHaveCount(0);
  await expect(menu.getByRole('link', { name: 'Working time' })).toHaveCount(0);
  await choice.click();
  await expect(page.getByRole('main')).toContainText('Saved.');
  await expect(idle).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Working time' })).toBeVisible();
  expect(work.functions).toEqual({
    revision: 2,
    working_time: true,
    bank_statement: true,
  });
});

test('fixture: a lost answer and a second tab change nothing twice', async ({
  page,
  baseURL,
}) => {
  const work = workingTime([order]);
  await open(page, baseURL, [record], work);
  await page
    .getByRole('navigation', { name: 'Modules' })
    .getByRole('link', { name: 'Working time' })
    .click();
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Add time' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Work', { exact: true }).fill('Auftrag 12');
  await form.getByLabel('Duration').fill('15');
  await expect(form).toContainText('0:15 h');
  // The first request arrives, its answer does not.
  const path = '**/v1/workspace/working-time';
  await page.route(
    path,
    (route) => {
      work.handle(
        'POST',
        '/v1/workspace/working-time',
        new URLSearchParams(),
        route.request().postDataJSON() as unknown,
        { permissions: [record] },
      );
      return route.abort();
    },
    { times: 1 },
  );
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toContainText('nothing is recorded twice');
  await form.getByRole('button', { name: 'Save' }).dblclick();
  await expect(form).toHaveCount(0);
  await expect(main).toContainText('Total 0:15 h');

  // Another tab went on with something else: this one stops nothing.
  await main.getByLabel('What are you working on?').fill('SO-12');
  await page.keyboard.press('Enter');
  const stop = main.getByRole('button', { name: 'Stop' });
  await expect(stop).toBeVisible();
  work.begin({ kind: 'other', label: 'Phone call' });
  await stop.click();
  await expect(main).toContainText('Nothing was stopped');
  await expect(main).toContainText('Phone call');
});

test('fixture: the name of a customer finds the order', async ({
  page,
  baseURL,
}) => {
  const work = workingTime([
    { ...order, id: twoLineOrder.id, number: twoLineOrder.order_number },
  ]);
  const customer = twoLineOrder.customer;
  const grants = [record, 'master-data.partner.read', 'sales.order.read'];
  await openFixtureWorkspace(page, baseURL, grants, (route, url) => {
    if (url.pathname === '/v1/partners') {
      expect(url.searchParams.get('query')).toBe('atlas');
      return route.fulfill({
        json: {
          items: [{ ...scope, ...customer, roles: ['customer'] }],
          next_after: null,
        },
      });
    }
    if (url.pathname === '/v1/sales/order-directory/combined') {
      expect(url.searchParams.get('customer_id')).toBe(customer.id);
      return route.fulfill({
        json: {
          items: [
            {
              kind: 'legacy',
              order_number: twoLineOrder.order_number,
              order: twoLineOrder,
            },
          ],
          next_after: null,
        },
      });
    }
    const answer = work.handle(
      route.request().method(),
      url.pathname,
      url.searchParams,
      route.request().postDataJSON() as unknown,
      { permissions: grants },
    );
    return answer
      ? route.fulfill({ status: answer.status, json: answer.json })
      : undefined;
  });
  const header = page.getByRole('banner');
  await header
    .getByRole('button', { name: 'What are you working on?' })
    .click();
  const box = page.getByRole('dialog', { name: 'Working time' });
  await box.getByLabel('What are you working on?').fill('atlas');
  // Typed fast, the name still means the customer's only order.
  await page.keyboard.press('Enter');
  await expect(header.getByRole('button', { name: /^Working on/ })).toHaveText(
    /SO-272/,
  );

  // One's own words stay possible with that name.
  await header.getByRole('button', { name: /^Working on/ }).click();
  await box.getByLabel('What are you working on?').fill('atlas');
  await box.getByRole('button', { name: 'Without an order: atlas' }).click();
  await expect(header.getByRole('button', { name: /^Working on/ })).toHaveText(
    /atlas/,
  );
});
