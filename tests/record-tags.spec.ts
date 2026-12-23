import { expect, test, type Page } from '@playwright/test';
import { openWorkspaceSearch } from './support/workspace-search';
import { expectScope } from './support/workspace-preferences';

// Tags belong to the record's owner: the partner page shows them, adds and
// removes them with the owner's bulk change, and "#tag" narrows the list.

const tenant = 'ddcae139-c1e8-47d2-8b48-349cb6f30ce5';
const organization = '3e793fb5-75a7-45f6-8f66-45a58fcec674';
const partner = {
  id: 'bf8e6e2b-62eb-41b8-8dc6-000000000001',
  tenant_id: tenant,
  organization_id: organization,
  created_by: 'ba158d83-d69c-4cdd-95e3-0464e5e54684',
  schema_version: 1,
  revision: 1,
  code: 'C-001',
  name: 'Synthetic Customer 001',
  roles: ['customer'],
  tags: ['Stammkunde'],
};
const permissions = [
  'master-data.partner.read',
  'master-data.tag.read',
  'master-data.tag.define',
  'master-data.tag.assign',
];

async function connect(page: Page) {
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
    route.fulfill({
      json: {
        items: [
          { name: 'Rahmenvertrag', color: 'teal' },
          { name: 'Stammkunde', color: 'violet' },
        ],
      },
    }),
  );
  await page.goto('/local-access');
  await page.locator('#credential').fill('synthetic-tag-reader');
  await page.locator('#credential').press('Enter');
  await expectScope(page);
}

test('fixture: tag a partner and find partners by #tag', async ({ page }) => {
  const changes: unknown[] = [];
  let tags = [...partner.tags];
  await page.route(`**/v1/partners/${partner.id}`, (route) =>
    route.fulfill({ json: { ...partner, tags } }),
  );
  await page.route('**/v1/partners:tag', (route) => {
    const change = route.request().postDataJSON() as {
      add: string[];
      remove: string[];
    };
    changes.push(change);
    tags = [
      ...tags.filter((tag) => !change.remove.includes(tag)),
      ...change.add,
    ];
    return route.fulfill({ json: { items: [{ id: partner.id, tags }] } });
  });
  const defined: string[] = [];
  await page.route('**/v1/tags/*', (route) => {
    defined.push(decodeURIComponent(new URL(route.request().url()).pathname));
    return route.fulfill({ json: { name: 'Großkunde', color: null } });
  });
  const lists: string[] = [];
  await page.route(/\/v1\/partners\?/, (route) => {
    lists.push(new URL(route.request().url()).searchParams.toString());
    return route.fulfill({
      json: { items: [{ ...partner, tags }], next_after: null },
    });
  });
  await connect(page);
  const main = page.getByRole('main');
  let goal = await openWorkspaceSearch(page);
  await goal.fill('Browse customers');
  await goal.press('Enter');
  await main.getByRole('link', { name: 'C-001' }).click();
  await main.getByRole('link', { name: 'Master data', exact: true }).click();
  const chips = main.getByTestId('record-tags');
  await expect(chips).toContainText('Stammkunde');

  await main.getByRole('button', { name: 'Add tag' }).click();
  const input = chips.getByRole('combobox');
  // Ready to type without another click.
  await expect(input).toBeFocused();
  await page.keyboard.type('Großkunde');
  await expect(page.getByRole('option', { name: /Großkunde/ })).toBeVisible();
  await input.press('Enter');
  await expect(chips).toContainText('Großkunde');
  await main.getByRole('button', { name: 'Remove tag Stammkunde' }).click();
  await expect(chips).not.toContainText('Stammkunde');
  expect(changes).toEqual([
    { ids: [partner.id], add: ['Großkunde'], remove: [] },
    { ids: [partner.id], add: [], remove: ['Stammkunde'] },
  ]);
  // A new tag joins the company's suggestions.
  expect(defined).toEqual(['/v1/tags/Großkunde']);

  await page
    .getByRole('navigation', { name: 'Breadcrumbs' })
    .getByRole('link', { name: 'Business partners' })
    .click();
  goal = await openWorkspaceSearch(page);
  await goal.fill('#Großkunde');
  await goal.press('Enter');
  await expect(main.getByRole('link', { name: 'C-001' })).toBeVisible();
  await expect.poll(() => lists.at(-1)).toContain('tag=Gro%C3%9Fkunde');
  expect(lists.at(-1)).not.toContain('query=');

  // On a phone the selection box stands in front of the card.
  await page.setViewportSize({ width: 390, height: 844 });
  // The page may still be settling into its new width.
  await expect(async () => {
    const box = await main
      .getByRole('checkbox', { name: 'Select C-001' })
      .boundingBox();
    const number = await main
      .getByRole('link', { name: 'C-001' })
      .boundingBox();
    expect(box?.width).toBeLessThan(24);
    expect(box!.x + box!.width).toBeLessThan(number!.x);
  }).toPass({ timeout: 10_000 });
});
