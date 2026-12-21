// Units in Master Data (core#892): the standard list with German and English
// names, and an article's unit roles and pack rule, written at registration.
import { randomUUID } from 'node:crypto';

const standard = [
  ['EA', 'Stück', 'Piece'],
  ['SET', 'Satz', 'Set'],
  ['PAIR', 'Paar', 'Pair'],
  ['PACK', 'Packung', 'Pack'],
  ['BOX', 'Schachtel', 'Box'],
  ['CASE', 'Karton', 'Case'],
  ['BAG', 'Beutel', 'Bag'],
  ['ROLL', 'Rolle', 'Roll'],
  ['PAL', 'Palette', 'Pallet'],
  ['G', 'Gramm', 'Gram'],
  ['KG', 'Kilogramm', 'Kilogram'],
  ['T', 'Tonne', 'Tonne'],
  ['MM', 'Millimeter', 'Millimetre'],
  ['CM', 'Zentimeter', 'Centimetre'],
  ['M', 'Meter', 'Metre'],
  ['M2', 'Quadratmeter', 'Square metre'],
  ['M3', 'Kubikmeter', 'Cubic metre'],
  ['ML', 'Milliliter', 'Millilitre'],
  ['L', 'Liter', 'Litre'],
  ['MIN', 'Minute', 'Minute'],
  ['H', 'Stunde', 'Hour'],
  ['DAY', 'Tag', 'Day'],
  ['LS', 'Pauschal', 'Flat rate'],
  ['PCT', 'Prozent', 'Percent'],
  ['V', 'Volt', 'Volt'],
  ['KW', 'Kilowatt', 'Kilowatt'],
];
const codes = new Set(standard.map(([code]) => code));

export function unitList(german) {
  return {
    units: standard.map(([code, de, en]) => ({
      code,
      name: german ? de : en,
      standard: true,
    })),
  };
}

const positive = /^(0|[1-9][0-9]{0,17})(\.[0-9]{0,5}[1-9])?$/;
const valid = (value) => typeof value === 'string' && positive.test(value);
const scale = (value) => (value.split('.')[1] ?? '').length;

/** The pack rule and unit roles of a new article, or the reason it fails. */
export function initialUnits(scope, articleId, units) {
  const stock = units?.stock;
  if (!stock || !codes.has(stock.unit)) return { error: 422 };
  const increment = stock.increment ?? '1';
  if (!valid(increment)) return { error: 422 };
  const trade = (role) => {
    if (!role) return { unit: stock.unit, increment, stock_per_unit: '1' };
    const factor = role.stock_per_unit ?? '1';
    if (
      !codes.has(role.unit) ||
      role.unit === stock.unit ||
      !valid(factor) ||
      scale(factor) > scale(increment)
    )
      return null;
    return {
      unit: role.unit,
      increment: role.increment ?? '1',
      stock_per_unit: factor,
    };
  };
  const purchase = trade(units.purchase);
  const sales = trade(units.sales);
  if (!purchase || !sales) return { error: 422 };
  const packRule = units.purchase && {
    ...scope,
    article_id: articleId,
    rule_id: randomUUID(),
    revision: 1,
    purchase_unit: purchase.unit,
    purchase_scale: scale(purchase.increment),
    stock_per_purchase: { unit: stock.unit, value: purchase.stock_per_unit },
    stock_scale: scale(increment),
  };
  return {
    packRule,
    roles: {
      ...scope,
      article_id: articleId,
      revision: 1,
      stock: { unit: stock.unit, increment },
      purchase,
      sales,
      ...(packRule && {
        purchase_pack_rule: { rule_id: packRule.rule_id, revision: 1 },
      }),
    },
  };
}

/** The ferrule is bought in packs of 100 and kept in pieces. */
export function seededUnits(scope, catalog) {
  const units = new Map();
  const ferrule = catalog.find(({ sku }) => sku === 'NM-FERRULE');
  if (ferrule)
    units.set(
      ferrule.id,
      initialUnits(scope, ferrule.id, {
        stock: { unit: 'EA' },
        purchase: { unit: 'PACK', stock_per_unit: '100' },
      }),
    );
  return units;
}
