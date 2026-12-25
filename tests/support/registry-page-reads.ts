import type { Page } from '@playwright/test';

/** Reads a page makes beside its subject: from Registry the notification bell,
 * the task list, list preferences and what the company has switched on, from
 * Sales whether a customer is supplied abroad. Not part of what a test checks. */
export const registryPageRead = (path: string) =>
  /^\/v1\/workspace\/(notifications|tasks|today|preferences)(\/|$)/.test(
    path,
  ) ||
  path === '/v1/registry/functions' ||
  /^\/v1\/sales\/customers\/[^/]+\/delivery-abroad$/.test(path);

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
