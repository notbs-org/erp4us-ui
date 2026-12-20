import { expect, test } from '@playwright/test';

test('fixture: a form counts its missing required fields and leads to the first one', async ({
  page,
}) => {
  await page.route(/\/v1\/(?:articles|workspace\/goals)/, (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto('/products/new');
  const sku = page.getByLabel('Article no.', { exact: true });
  const name = page.getByLabel('Name', { exact: true });
  const missing = page.getByRole('button', { name: '2 fields still missing' });
  await expect(missing).toBeVisible();
  await expect(sku).toHaveAttribute('aria-required', 'true');
  // Nothing is orange before the person did anything.
  await expect(sku).not.toHaveClass(/required-missing/);

  await missing.click();
  await expect(sku).toBeFocused();
  await expect(sku).toHaveClass(/required-missing/);
  await expect(name).toHaveClass(/required-missing/);

  await sku.fill('PART-01');
  await page.getByRole('button', { name: '1 field still missing' }).click();
  await expect(name).toBeFocused();
  await name.fill('Sample part');
  await expect(page.getByRole('button', { name: /still missing/ })).toHaveCount(
    0,
  );
  await expect(name).not.toHaveClass(/required-missing/);
});
