import { expect, test } from '@playwright/test';

test('maintenance covers an open page and keeps what was typed', async ({
  page,
}) => {
  let hold: object | null = { on: false };
  await page.route('**/maintenance.json', (route) =>
    hold ? route.fulfill({ json: hold }) : route.abort(),
  );
  await page.route('**/maintenance-progress.json', (route) =>
    route.fulfill({
      json: {
        steps: ['backup', 'download', 'services'],
        step: 'services',
        rollback: false,
        services: {
          mongo: 'ready',
          'mongo-init': 'ready',
          sales: 'starting',
          inventory: 'waiting',
        },
      },
    }),
  );
  await page.goto('/partners/new');
  const name = page.getByRole('textbox', { name: 'Name', exact: true }).first();
  await name.fill('Half typed');

  hold = { on: true, reason: 'Server move until 14:00', revision: 'r1' };
  const view = page.getByRole('dialog', { name: 'Maintenance in progress' });
  await expect(view).toBeVisible({ timeout: 10_000 });
  await expect(view).toContainText('Server move until 14:00');
  await expect(
    view.getByRole('listitem').filter({ hasText: 'Restart the services' }),
  ).toContainText('2 / 4');
  await expect(
    view.getByRole('listitem').filter({ hasText: 'Sales' }),
  ).toContainText('starting');
  await page.keyboard.press('Escape');
  await expect(view).toBeVisible();

  // The entry point restarts at the end of an update; that is not its end.
  hold = null;
  await page.waitForTimeout(2500);
  await expect(view).toBeVisible();

  hold = { on: false };
  await expect(view).toBeHidden();
  await expect(name).toHaveValue('Half typed');
});
