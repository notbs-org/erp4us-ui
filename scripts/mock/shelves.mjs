import { directoryStock, warehouse } from './novamotion.mjs';

// The main warehouse's shelves (layout locations) with what lies on each,
// for every scenario that does not bring its own warehouses: the shelf
// overview and the shelf a goods receipt is booked onto (inventory-v1).
const root = '/v1/inventory/warehouses';
const store = {
  id: warehouse,
  code: 'ASSEMBLY',
  name: 'Assembly and distribution',
  revision: 1,
  active: true,
  linked_existing: true,
  primary: true,
};
const shelf = (n, code, name, skus) => ({
  location_id: `90909090-9090-4090-8090-0000000001${String(n).padStart(2, '0')}`,
  code,
  name,
  articles: directoryStock
    .filter(({ sku }) => skus.includes(sku))
    .map(({ sku, revision, physical }) => ({
      sku,
      product_revision: revision,
      quantity: { value: physical, unit: 'EA' },
    })),
});
const shelves = [
  shelf(1, 'A-01', 'Kleinteile', ['NM-SENSOR', 'NM-FERRULE', 'NM-BEARING']),
  shelf(2, 'A-02', 'Wellen und Platten', ['NM-SHAFT', 'NM-ENDPLATE']),
  shelf(3, 'B-01', 'Antriebe', ['NM-MOTOR-24', 'NM-MOTOR-48']),
  shelf(4, 'B-02', 'Rücklauf', []),
];

export function shelvesPermission(method, path) {
  if (method !== 'GET') return null;
  if (path === root) return 'inventory.warehouse.read';
  if (path === `${root}/${warehouse}/shelves`)
    return 'inventory.warehouse-stock.read';
  return null;
}

export function readShelves(path) {
  if (path === root) return { rows: [store], next_after: null };
  return { warehouse_id: warehouse, shelves };
}
