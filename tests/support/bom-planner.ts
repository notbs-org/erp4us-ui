import { expect, type Page } from '@playwright/test';
import { expectScope } from './workspace-preferences';

/** Sign in with a demo token for the BOM pages. */
export async function connectBomPlanner(page: Page, token: string) {
  const metadata = '**/demo-oidc.json';
  await page.route(metadata, (route) => route.fulfill({ status: 404 }));
  await page.goto('/local-access');
  await page.getByLabel('Demo token').fill(token);
  const session = page.waitForResponse('**/v1/session');
  await page.getByRole('button', { name: 'Use for this session' }).click();
  expect((await session).status()).toBe(200);
  await expectScope(page);
}
