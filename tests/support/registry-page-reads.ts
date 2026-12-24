import type { Page } from '@playwright/test';

/** Reads every signed-in page makes from Registry: the notification bell,
 * the task list, list preferences and what the company has switched on. Not
 * part of what a test checks. */
export const registryPageRead = (path: string) =>
  /^\/v1\/workspace\/(notifications|tasks|today|preferences)(\/|$)/.test(
    path,
  ) || path === '/v1/registry/functions';

/** Answer them as an installation without these Registry routes. Register
 * after the test's own catch-all routes: the last route registered wins. */
export async function answerRegistryPageReads(page: Page) {
  await page.route(
    (url) => registryPageRead(url.pathname),
    (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 404 })
        : route.fallback(),
  );
}
