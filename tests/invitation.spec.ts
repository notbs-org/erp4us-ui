import { expect, test } from '@playwright/test';

const token = 'ab'.repeat(32);

test('fixture: an invited person sets a password without a sign-in', async ({
  page,
}) => {
  const accepted: unknown[] = [];
  await page.route('**/v1/registry/invitations:read', (route) =>
    route.fulfill({ json: { email: 'kim@example.com', first_name: 'Kim' } }),
  );
  await page.route('**/v1/registry/invitations:accept', (route) => {
    accepted.push(route.request().postDataJSON());
    return route.fulfill({ status: accepted.length === 1 ? 422 : 204 });
  });
  await page.goto(`/invitation#${token}`);
  await expect(page.getByLabel('You sign in with')).toHaveValue(
    'kim@example.com',
  );
  const password = page.getByLabel('New password');
  const repeat = page.getByLabel('Repeat the password');
  const save = page.getByRole('button', { name: 'Set password' });
  await password.fill('too-short');
  await save.click();
  await expect(page.getByRole('status')).toContainText('at least 12');
  await password.fill('synthetic-long-one');
  await repeat.fill('synthetic-long-two');
  await save.click();
  await expect(page.getByRole('status')).toContainText('differ');
  expect(accepted).toEqual([]);
  await repeat.fill('synthetic-long-one');
  await save.click();
  await expect(page.getByRole('status')).toContainText('not your e-mail');
  await save.click();
  await expect(
    page.getByRole('heading', { name: 'Your password is set' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Go to sign-in' }),
  ).toHaveAttribute('href', '/');
  expect(accepted[1]).toEqual({ token, password: 'synthetic-long-one' });
});

test('fixture: a used link asks for a new one', async ({ page }) => {
  await page.route('**/v1/registry/invitations:read', (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.goto(`/invitation#${token}`);
  await expect(page.getByRole('status')).toContainText('already used');
  await expect(page.getByLabel('New password')).toHaveCount(0);
});
