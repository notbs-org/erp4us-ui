import { expect, type Locator, type Page } from '@playwright/test';

const goalLabel = /^(What do you want to do\?|Was möchtest du tun\?)$/;

export function workspaceSearchDialog(page: Page) {
  return page.locator('.search-center');
}

// The assistant chat: a sheet on the right with its own prompt.
export function assistantSheet(page: Page) {
  return page.locator('.assistant-sheet');
}

export function assistantPrompt(page: Page) {
  return assistantSheet(page).getByRole('textbox', {
    name: /^(Ask the assistant|Frag den Assistenten)/,
  });
}

// The search field, or the assistant's prompt once a question opened it.
export function workspaceGoal(page: Page) {
  // A closing search dialog no longer counts.
  return page
    .locator('.search-center:not([data-state="closed"])')
    .getByRole('combobox', { name: goalLabel })
    .or(assistantPrompt(page));
}

// The header trigger, or the start page field where the header one is hidden.
export function workspaceSearchTrigger(page: Page) {
  return page
    .locator(
      'nabs-workspace-goal .search-trigger:visible, .search-home-input:visible',
    )
    .first();
}

// The search text the closed header trigger shows, if any.
export function workspaceSearchText(page: Page) {
  return page.locator('nabs-workspace-goal .search-trigger .term bdi');
}

// The goal input lives in the central search dialog; open it from the header
// trigger or the start page like a user would.
export async function openWorkspaceSearch(page: Page): Promise<Locator> {
  const goal = workspaceGoal(page);
  const trigger = workspaceSearchTrigger(page);
  // A dialog that is still closing takes the focus back; let it finish first.
  await expect(
    page.locator('hlm-dialog-content[data-state="closed"]'),
  ).toHaveCount(0);
  // Between pages, wait for one of them to show.
  await expect(goal.or(trigger).first()).toBeVisible();
  if (await goal.isVisible()) return goal;
  await trigger.click();
  await expect(goal).toBeVisible();
  await expect(goal).toBeFocused();
  return goal;
}

// Escape steps back (conversation, then text) before it closes the dialog.
export async function closeWorkspaceSearch(page: Page) {
  const dialog = workspaceSearchDialog(page);
  for (let step = 0; step < 3 && (await dialog.isVisible()); step++)
    await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
}

export async function enterWorkspaceGoal(page: Page, text: string) {
  const goal = await openWorkspaceSearch(page);
  await goal.fill(text);
  await goal.press('Enter');
  return goal;
}

// Searches the current list page through the central search dialog.
export async function searchPage(page: Page, text: string) {
  const goal = await openWorkspaceSearch(page);
  await goal.fill(text);
  await goal.press('Enter');
  await expect(workspaceSearchDialog(page)).not.toBeVisible();
}

// Picks the page's own "Search for …" option: with live catalog results,
// Enter may open a result or the extended search instead.
export async function searchThisPage(page: Page, text: string) {
  const goal = await openWorkspaceSearch(page);
  await goal.fill(text);
  await workspaceSearchDialog(page)
    .getByRole('option', { name: new RegExp(`^Search for “${text}”`) })
    .click();
  await expect(workspaceSearchDialog(page)).not.toBeVisible();
}

// Opens the page filters inside the central search dialog.
export async function openPageFilters(page: Page) {
  await openWorkspaceSearch(page);
  const filters = workspaceSearchDialog(page).getByRole('form', {
    name: /^(Filter this page by|Diese Seite filtern nach)$/,
  });
  await expect(filters).toBeVisible();
  return filters;
}

export async function applyPageFilters(page: Page) {
  await workspaceSearchDialog(page)
    .getByRole('button', { name: /^(Apply filters|Filter anwenden)$/ })
    .click();
  await expect(workspaceSearchDialog(page)).not.toBeVisible();
}

export async function openArticleTab(page: Page, name: string | RegExp) {
  const tab = page
    .getByRole('navigation', { name: /^(Article sections|Artikelbereiche)$/ })
    .getByRole('link', { name, exact: typeof name === 'string' });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-current', 'location');
}

// Sales orders are found through the central search; the page filters pick
// the field the search text means.
export async function findSalesOrders(
  page: Page,
  field: 'order_number' | 'customer_code' | 'sku',
  text: string,
) {
  const goal = await openWorkspaceSearch(page);
  await workspaceSearchDialog(page)
    .locator('#sales-search-field')
    .selectOption(field);
  await goal.fill(text);
  await goal.press('Enter');
}

// With Today or suggested records the workflow links start collapsed below
// them; expand the disclosure like a user would before following one.
export async function openWorkspaceWorkflow(page: Page, name: string) {
  await openWorkspaceSearch(page);
  const dialog = workspaceSearchDialog(page);
  const summary = dialog.locator(
    ".shortcuts [data-slot='collapsible-trigger']",
  );
  const link = dialog
    .getByRole('navigation', { name: 'Workspace workflows' })
    .getByRole('link', { name });
  await expect(async () => {
    if (!(await link.isVisible())) await summary.click();
    await expect(link).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await link.click();
}
