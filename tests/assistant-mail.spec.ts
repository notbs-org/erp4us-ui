import { expect, test } from '@playwright/test';
import { openFixtureWorkspace, scope } from './support/fixture';

test('fixture: allowed senders that could not be read are never saved as an empty list', async ({
  page,
  baseURL,
}) => {
  let failing = true;
  const writes: unknown[] = [];
  const sender = {
    address: 'jo@example.test',
    user_id: 'a1b2c3d4-0000-4000-8000-000000000001',
    name: 'Jo Example',
  };
  await openFixtureWorkspace(
    page,
    baseURL,
    ['documents.mail.configure'],
    (route, url) => {
      if (url.pathname === '/v1/documents/assistant/requests')
        return route.fulfill({ json: { items: [] } });
      if (url.pathname !== '/v1/documents/assistant/senders') return undefined;
      if (route.request().method() === 'PUT')
        writes.push(route.request().postDataJSON());
      return failing
        ? route.fulfill({ status: 503 })
        : route.fulfill({ json: { items: [sender] } });
    },
  );
  await page.evaluate((target) => {
    history.pushState(null, '', target);
    dispatchEvent(new PopStateEvent('popstate'));
  }, `/administration/assistant-mail?tenant=${scope.tenant_id}&organization=${scope.organization_id}`);
  const main = page.getByRole('main');
  await expect(main.getByText('could not be loaded completely')).toBeVisible();
  await expect(main.getByText('No sender yet')).toHaveCount(0);
  const save = main.getByRole('button', { name: 'Save senders' });
  await expect(save).toHaveCount(0);

  failing = false;
  await main.getByRole('button', { name: 'Try again' }).click();
  await expect(main.getByLabel('Mail address')).toHaveValue(sender.address);
  await save.click();
  await expect(main.getByText('Senders saved.')).toBeVisible();
  expect(writes).toEqual([{ items: [sender] }]);
});
