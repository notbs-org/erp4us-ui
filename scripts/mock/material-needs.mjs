// What building an own assembly still needs, net, as Procurement answers it:
// `tree` is Manufacturing's structure below `root`, `available` and `drafted`
// give pieces per article number, `drafts` names the draft purchase orders.
export const materialNeedsPath = '/v1/procurement/material-needs';
export const materialNeedsPermissions = [
  'procurement.purchase-order.read',
  'inventory.reservation.read',
  'master-data.article.read',
  'master-data.partner.read',
  'manufacturing.plan.read',
];

const each = (value) => ({ value: String(value), unit: 'EA' });

export function materialNeeds(
  root,
  tree,
  quantity,
  available,
  drafted = () => 0,
  drafts = [],
) {
  const rows = new Map();
  const collect = (node, depth) => {
    const row = rows.get(node.sku) ?? { node, depth, wanted: [] };
    row.depth = Math.max(row.depth, depth);
    rows.set(node.sku, row);
    for (const child of node.children ?? []) collect(child, depth + 1);
    return row;
  };
  const top = collect({ ...root, children: tree }, 0);
  top.wanted.push({ needed: quantity });
  const builds = [];
  const purchases = [];
  const need = ({ node }, needed, inStock, planned) => ({
    sku: node.sku,
    product_revision: node.revision ?? null,
    name: node.name,
    built: !!node.revision,
    needed: each(needed),
    in_stock: each(inStock),
    on_order: each(0),
    drafted: each(planned),
    missing: each(needed - inStock - planned),
  });
  for (const row of [...rows.values()].sort((a, b) => a.depth - b.depth)) {
    let free = row === top ? 0 : available(row.node.sku);
    let open = row === top ? 0 : drafted(row.node.sku);
    const total = [0, 0, 0];
    for (const { build, needed } of row.wanted) {
      const inStock = Math.min(free, needed);
      const planned = Math.min(open, needed - inStock);
      free -= inStock;
      open -= planned;
      [needed, inStock, planned].forEach((n, index) => (total[index] += n));
      if (!build) continue;
      build.ready &&= inStock === needed;
      build.parts.push(need(row, needed, inStock, planned));
    }
    const missing = total[0] - total[1] - total[2];
    if (!row.node.revision) {
      if (total[0]) purchases.push(need(row, ...total));
      continue;
    }
    if (!missing) continue;
    const build = {
      sku: row.node.sku,
      product_revision: row.node.revision,
      name: row.node.name,
      quantity: each(missing),
      ready: true,
      parts: [],
    };
    builds.unshift(build);
    for (const child of row.node.children)
      rows.get(child.sku).wanted.push({
        build,
        needed: missing * child.pieces_per_parent,
      });
  }
  return {
    sku: root.sku,
    product_revision: root.revision,
    quantity: each(quantity),
    in_stock: each(available(root.sku)),
    builds,
    purchases,
    purchase_orders: [],
    unresolved: purchases
      .filter(({ missing }) => missing.value !== '0')
      .map(({ sku, product_revision, name, missing }) => ({
        sku,
        product_revision,
        name,
        missing,
        reason: 'no_preferred_supplier',
      })),
    drafts,
  };
}
