import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import {
  openProductsPage,
  openWorkspaceAccess,
  setWorkspaceLanguage,
} from './support/workspace-preferences';

async function setDemoAccess(page: Page, token: string) {
  await openWorkspaceAccess(page);
  await page.getByLabel('Demo token').fill(token);
  await page
    .getByRole('button', { name: 'Use for this session' })
    .press('Enter');
  await expect(page.getByLabel('Demo token')).toBeEmpty();
}

test('a direct article link displays pending and API error states without inventing a record', async ({
  page,
}) => {
  await page.goto('/');
  await setDemoAccess(page, 'playwright-fixture-credential');
  let release!: () => void;
  const response = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/v1/articles/*', async (route) => {
    await response;
    await route.fulfill({ status: 503 });
  });
  // Products has no ID lookup form; a direct record link reads the owner.
  await page.evaluate((id) => {
    window.history.pushState(null, '', `/products/${id}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, randomUUID());
  const detailStatus = page.locator('#article-status').getByRole('status');
  await expect(detailStatus).toHaveText('Request in progress …');
  release();
  await expect(detailStatus).toHaveText(/Request failed/);
  await expect(page.getByRole('definition')).toHaveCount(0);
});

test('fixture: article help explains the article no. without submitting or clearing the form', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route(/\/v1\/(?:articles|workspace\/goals)/, (route) => {
    requests.push(route.request().method());
    return route.fulfill({ status: 503 });
  });
  await page.goto('/products/new');
  const sku = page.getByLabel('Article no.', { exact: true });
  await expect(sku).toHaveAccessibleDescription(
    /internal number.*BOLT-08.*1–32/,
  );
  const name = page.getByLabel('Name', { exact: true });
  await expect(name).toHaveAccessibleDescription(/120 characters.*M8 bolt/);
  await sku.fill('PART-01');
  await name.fill('Sample part');

  const help = page.getByRole('button', { name: 'View help' });
  await help.press('Enter');
  const guide = page.getByRole('complementary', { name: 'Article guide' });
  await expect(
    guide.getByRole('heading', { name: 'Article guide' }),
  ).toBeFocused();
  await expect(guide).toContainText('2 CASE correspond to 24 EA');
  await expect(guide).toContainText('Revision 2');
  await page.keyboard.press('Escape');
  await expect(help).toBeFocused();
  await expect(sku).toHaveValue('PART-01');
  await expect(name).toHaveValue('Sample part');

  await page.setViewportSize({ width: 320, height: 720 });
  await setWorkspaceLanguage(page, 'de');
  await expect(
    page.getByLabel('Artikelnr.', { exact: true }),
  ).toHaveAccessibleDescription(/interne Nummer.*BOLT-08.*1–32/);
  const germanHelp = page.getByRole('button', { name: 'Hilfe zum Bereich' });
  await germanHelp.press('Enter');
  const germanGuide = page.getByRole('complementary', { name: 'Artikelhilfe' });
  await expect(germanGuide).toContainText('keine Bestände gebucht');
  await expect(germanGuide).toContainText('2 CASE genau 24 EA');
  await expect(germanGuide).toContainText('Version 2 desselben Datensatzes');
  expect(
    (await new AxeBuilder({ page }).include('#context-panel').analyze())
      .violations,
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect(requests).toEqual([]);
});
