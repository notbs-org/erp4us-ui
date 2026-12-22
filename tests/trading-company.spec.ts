import { expect, test } from '@playwright/test';
import { openFixtureWorkspace } from './support/fixture';

// Manufacturing leaves the menu only when somebody switched own assembly off.
// A company that never chose must reach the page of its first bill of
// materials, or it could never release one.
for (const { name, settings, shown } of [
  {
    // Manufacturing reports the same for no BOM at all and for drafts only.
    name: 'a fresh company, or one with BOM drafts only, sees Manufacturing',
    settings: { revision: 0, assembly: false, released_boms: false },
    shown: true,
  },
  {
    name: 'a company with a released BOM sees it with assembly switched off',
    settings: { revision: 1, assembly: false, released_boms: true },
    shown: true,
  },
  {
    name: 'a company that switched assembly off without BOMs does not see it until it switches it on again',
    settings: { revision: 1, assembly: false, released_boms: false },
    shown: false,
  },
])
  test(`fixture: ${name}`, async ({ page, baseURL }) => {
    let current = settings;
    let refuse = false;
    await openFixtureWorkspace(
      page,
      baseURL,
      [
        'manufacturing.plan.read',
        'manufacturing.settings.write',
        'manufacturing.assembly-order.read',
      ],
      (route, url) => {
        if (url.pathname !== '/v1/manufacturing/settings') return undefined;
        if (route.request().method() === 'PUT') {
          if (refuse) return route.fulfill({ status: 503 });
          const put = route.request().postDataJSON() as {
            expected_revision: number;
            assembly: boolean;
          };
          expect(put.expected_revision).toBe(current.revision);
          current = {
            ...current,
            assembly: put.assembly,
            revision: current.revision + 1,
          };
        }
        return route.fulfill({ json: current });
      },
    );
    const menu = page.getByRole('navigation', { name: 'Modules' });
    const entry = menu.getByRole('link', { name: 'Manufacturing' });
    // The switch stays reachable either way.
    await menu
      .getByRole('link', { name: 'Administration', exact: true })
      .click();
    await menu.getByRole('link', { name: 'Companies', exact: true }).click();
    const own = page.getByRole('radio', { name: /^We make or assemble/ });
    const trade = page.getByRole('radio', { name: /^We only trade/ });
    await expect(own).toBeVisible();
    await expect(entry).toHaveCount(shown ? 1 : 0);
    if (settings.revision) await expect(trade).toBeChecked();
    else {
      // Nobody decided: nothing is preselected.
      await expect(own).not.toBeChecked();
      await expect(trade).not.toBeChecked();
      // One click says it; an answer that fails puts the choice back.
      refuse = true;
      await page.getByText('We only trade').click();
      await expect(page.getByRole('main')).toContainText('could not be saved');
      await expect(trade).not.toBeChecked();
      refuse = false;
      await page.getByText('We only trade').click();
      await expect(trade).toBeChecked();
      await expect(entry).toHaveCount(0);
    }
    if (settings.released_boms) return;
    await page.getByText('We make or assemble ourselves').click();
    await expect(own).toBeChecked();
    await expect(entry).toHaveCount(1);
    await page.getByText('We only trade').click();
    await expect(entry).toHaveCount(0);
  });
