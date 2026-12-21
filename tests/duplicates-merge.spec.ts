import { expect, test, type Page } from '@playwright/test';

// Likely duplicates are merged by Master Data (master-data-v1 mergeArticles,
// mergePartners); list rows are tagged in one go with the owner's bulk tag change.

const tenant = 'ddcae139-c1e8-47d2-8b48-349cb6f30ce5';
const organization = '3e793fb5-75a7-45f6-8f66-45a58fcec674';
const left = {
  id: 'a1b2c3d4-0000-4000-8000-000000000011',
  code: 'SUP-001',
  name: 'Synthetic Supplies GmbH',
  facts: [{ key: 'contact', value: 'sales@supplies.example' }],
};
const right = {
  id: 'a1b2c3d4-0000-4000-8000-000000000012',
  code: 'SUP-017',
  name: 'Synthetic Supplies',
  facts: [{ key: 'contact', value: 'sales@supplies.example' }],
};

async function connect(page: Page, permissions: string[]) {
  await page.route('**/demo-oidc.json', (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: {
        grants: [
          { tenant_id: tenant, organization_id: organization, permissions },
        ],
      },
    }),
  );
  await page.route('**/v1/tags', (route) =>
    route.fulfill({ json: { items: [{ name: 'Framework', color: 'teal' }] } }),
  );
  await page.goto('/local-access');
  await page.locator('#credential').fill('synthetic-steward');
  await page.locator('#credential').press('Enter');
  await expect(page.getByLabel('Company and organization')).toBeVisible();
}

// The sidebar keeps the signed-in session; a fresh page load would not.
async function openMasterData(page: Page, area: string) {
  await page
    .getByRole('navigation', { name: 'Modules' })
    .getByRole('link', { name: 'Master data', exact: true })
    .click();
  await page.getByRole('link', { name: area, exact: true }).first().click();
}

test('fixture: merge two partners, keeping the one the person chooses', async ({
  page,
}) => {
  const merges: unknown[] = [];
  let merged = false;
  await page.route('**/v1/partners:duplicates', (route) =>
    route.fulfill({
      json: {
        items: merged
          ? []
          : [
              {
                id: 'pair-1',
                reasons: ['similar_name', 'same_mail_domain'],
                records: [left, right],
              },
            ],
        checked: 12,
        complete: true,
      },
    }),
  );
  await page.route('**/v1/partners:merge', (route) => {
    merges.push(route.request().postDataJSON());
    merged = true;
    return route.fulfill({
      json: {
        kept: { id: left.id, code: left.code, name: left.name },
        merged: { id: right.id, code: right.code, name: right.name },
        moved_tags: 1,
        moved_images: 0,
        replayed: false,
      },
    });
  });
  await connect(page, [
    'master-data.partner.read',
    'master-data.partner.merge',
  ]);
  await openMasterData(page, 'Likely duplicates');
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: 'SUP-017' })).toBeVisible();
  // Without the register grant, "Not a duplicate" is not offered.
  await expect(
    main.getByRole('button', { name: 'Not a duplicate' }),
  ).toHaveCount(0);
  await main.getByRole('button', { name: 'Merge' }).click();
  await expect(main.getByText('Which record do you keep?')).toBeVisible();
  expect(merges).toEqual([]);
  await main.getByRole('button', { name: 'Keep SUP-001' }).click();
  await expect(
    main.getByText('Merged: SUP-017 now points to SUP-001.'),
  ).toBeVisible();
  await expect(main.getByRole('link', { name: 'SUP-017' })).toHaveCount(0);
  expect(merges).toEqual([{ duplicate_id: right.id, kept_id: left.id }]);
});

test('fixture: pick partners in the list and give them one tag', async ({
  page,
}) => {
  const changes: unknown[] = [];
  let tags: string[] = [];
  const partner = (record: typeof left) => ({
    id: record.id,
    tenant_id: tenant,
    organization_id: organization,
    created_by: 'ba158d83-d69c-4cdd-95e3-0464e5e54684',
    schema_version: 1,
    revision: 1,
    code: record.code,
    name: record.name,
    roles: ['supplier'],
    tags,
  });
  await page.route(/\/v1\/partners\?/, (route) =>
    route.fulfill({
      json: { items: [partner(left), partner(right)], next_after: null },
    }),
  );
  await page.route('**/v1/partners:tag', (route) => {
    const change = route.request().postDataJSON() as {
      ids: string[];
      add: string[];
    };
    changes.push(change);
    tags = change.add;
    return route.fulfill({
      json: { items: change.ids.map((id) => ({ id, tags })) },
    });
  });
  await connect(page, [
    'master-data.partner.read',
    'master-data.tag.read',
    'master-data.tag.assign',
  ]);
  await openMasterData(page, 'Business partners');
  const main = page.getByRole('main');
  await main.getByRole('checkbox', { name: 'Select SUP-001' }).click();
  await expect(
    main.getByRole('checkbox', { name: 'Select SUP-001' }),
  ).toBeChecked();
  await main.getByRole('checkbox', { name: 'Select SUP-017' }).click();
  await expect(
    main.getByRole('checkbox', { name: 'Select SUP-017' }),
  ).toBeChecked();
  await expect(main.getByText('2 selected')).toBeVisible();
  await main
    .getByRole('combobox', { name: 'Tag for the selected records' })
    .fill('#framework');
  await main.getByRole('button', { name: 'Assign tag' }).click();
  await expect(
    main.getByText('Tagged 2 records with #Framework.'),
  ).toBeVisible();
  // The company's spelling of a known tag is kept.
  expect(changes).toEqual([
    { ids: [left.id, right.id], add: ['Framework'], remove: [] },
  ]);
  await expect(main.getByText('2 selected')).toHaveCount(0);
});
