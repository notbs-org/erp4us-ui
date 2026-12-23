import { expect, test } from '@playwright/test';
import { openFixtureWorkspace } from './support/fixture';

const id = (number: number) =>
  `46900000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const [motors, voltage, power, brand] = [10, 11, 12, 13].map(id);
type Motor = [sku: string, voltage: number, power: string, brand: string];
const stock: Motor[] = [
  ['M-230-5', 230, '5', 'Alpha'],
  ['M-400-5', 400, '5', 'Alpha'],
  ['M-400-7', 400, '7.5', 'Beta'],
];
const attributes = [
  { id: voltage, name: 'Voltage', type: 'integer', unit: undefined, at: 1 },
  { id: power, name: 'Power', type: 'decimal', unit: 'KW', at: 2 },
  { id: brand, name: 'Brand', type: 'text', unit: undefined, at: 3 },
] as const;
type Criterion = {
  attribute_id: string;
  value?: string;
  min?: string | number;
  max?: string | number;
};
const matching = (criteria: Criterion[]) =>
  stock.filter((row) =>
    criteria.every(({ attribute_id, value, min, max }) => {
      const own = row[attributes.find((item) => item.id === attribute_id)!.at];
      return value === undefined ? own === min && own === max : own === value;
    }),
  );

test('fixture: the catalogue leads from a class over its characteristics to the article, in an order people can set', async ({
  page,
  baseURL,
}) => {
  let order: string[] = [];
  await openFixtureWorkspace(
    page,
    baseURL,
    [
      'master-data.article.read',
      'master-data.classification.read',
      'master-data.classification.define',
    ],
    (route, url) => {
      const request = route.request();
      if (url.pathname === '/v1/classification/classes')
        return route.fulfill({
          json: {
            items: [
              {
                id: motors,
                revision: 1,
                articles: stock.length,
                class: {
                  name: 'Motors',
                  attributes: attributes.map((item) => ({
                    attribute_id: item.id,
                    required: true,
                  })),
                },
              },
            ],
          },
        });
      if (url.pathname.endsWith('/facets')) {
        const rows = matching(
          JSON.parse(url.searchParams.get('criteria') ?? '[]') as Criterion[],
        );
        const sorted = order.length
          ? order.map((key) => attributes.find((item) => item.id === key)!)
          : attributes;
        return route.fulfill({
          json: {
            class_id: motors,
            class_revision: 1,
            articles: rows.length,
            ordered_by_hand: order.length > 0,
            attributes: sorted.map(({ id, name, type, unit, at }) => {
              const values = [...new Set(rows.map((row) => row[at]))].sort();
              return {
                attribute_id: id,
                name,
                type,
                required: true,
                recorded: rows.length,
                unknown: 0,
                relevance: 50,
                unit,
                ...(type !== 'text' && rows.length
                  ? { min: values[0], max: values.at(-1) }
                  : {}),
                values: values.map((value) => ({
                  value,
                  count: rows.filter((row) => row[at] === value).length,
                })),
              };
            }),
          },
        });
      }
      if (url.pathname.endsWith('/attribute-order')) {
        expect(request.method()).toBe('PUT');
        ({ attribute_ids: order } = request.postDataJSON() as {
          attribute_ids: string[];
        });
        return route.fulfill({ json: { attribute_ids: order } });
      }
      return route.fulfill({ status: 404 });
    },
  );
  // The shared fixture stands for older owners without this list.
  await page.route('**/v1/articles:catalog', (route) => {
    const body = route.request().postDataJSON() as {
      classification?: { criteria: Criterion[] };
    };
    return route.fulfill({
      json: {
        items: matching(body.classification?.criteria ?? []).map(([sku]) => ({
          id: id(100 + stock.findIndex((row) => row[0] === sku)),
          sku,
          name: `Motor ${sku}`,
          revision: 1,
          management: { lifecycle: 'active', preferred: false },
        })),
        truncated: false,
        next_after: null,
      },
    });
  });
  await page.evaluate(() => {
    history.pushState(null, '', '/products');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  const main = page.getByRole('main');
  const sku = (name: string) => main.getByRole('link', { name, exact: true });
  await main.getByRole('link', { name: 'Product catalogue' }).click();
  // The classes come alone; articles follow once a class is chosen.
  await expect(sku('M-400-5')).toHaveCount(0);
  await main.getByRole('link', { name: 'Motors 3 articles' }).click();
  await expect(page).toHaveURL(new RegExp(`class=${motors}`));
  await expect(sku('M-230-5')).toBeVisible();
  await main.getByRole('button', { name: '400 2 articles' }).click();
  await expect(sku('M-230-5')).toHaveCount(0);
  await main.getByRole('button', { name: '7.5 KW 1 article' }).click();
  await expect(sku('M-400-7')).toBeVisible();
  await expect(sku('M-400-5')).toHaveCount(0);
  // The way back from an article finds the same choice.
  await sku('M-400-7').click();
  await expect(page).not.toHaveURL(/traits=/);
  await page.goBack();
  await expect(sku('M-400-7')).toBeVisible();
  await expect(sku('M-400-5')).toHaveCount(0);
  await expect(sku('M-230-5')).toHaveCount(0);

  // The brand first, from now on for everyone.
  await main.getByRole('button', { name: 'Order of characteristics' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Move up: Brand' }).click();
  await dialog.getByRole('button', { name: 'Move up: Brand' }).click();
  await dialog.getByRole('button', { name: 'Save order' }).click();
  await expect(dialog).toHaveCount(0);
  expect(order).toEqual([brand, voltage, power]);
  await main.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page).not.toHaveURL(/class=/);
  await main.getByRole('link', { name: 'Motors 3 articles' }).click();
  await expect(
    main.getByRole('button', { name: 'Alpha 2 articles' }),
  ).toBeVisible();
});
