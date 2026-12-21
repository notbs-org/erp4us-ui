// Free tags as the owning services keep them: a company vocabulary in master
// data, and each record's tags with the record. The sandbox adds `tags` to
// the reads it answers and narrows lists asked for one `tag`.
import { articles, customer, supplier } from './novamotion.mjs';

const colors = [
  'gray',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'violet',
  'pink',
];
const vocabulary = [
  ['Ersatzteil', 'blue'],
  ['Sicherheitsteil', 'red'],
  ['Schnelldreher', 'green'],
  ['Stammkunde', 'violet'],
  ['Rahmenvertrag', 'teal'],
  ['Serienmaschine', 'amber'],
  ['Eilig', 'orange'],
  ['Messe', 'pink'],
];
const bySku = Object.fromEntries(articles.map(({ sku, id }) => [sku, id]));
const seeded = [
  ['article', bySku['NM-SENSOR'], ['Sicherheitsteil']],
  ['article', bySku['NM-SWITCH'], ['Sicherheitsteil', 'Ersatzteil']],
  ['article', bySku['NM-BEARING'], ['Ersatzteil', 'Schnelldreher']],
  ['article', bySku['NM-SPRING'], ['Ersatzteil']],
  ['article', bySku['NM-WASHER'], ['Ersatzteil', 'Schnelldreher']],
  ['article', bySku['NM-FERRULE'], ['Schnelldreher']],
  ['partner', customer.id, ['Stammkunde']],
  ['partner', supplier.id, ['Rahmenvertrag']],
  ['bom', 'NM-PACKER', ['Serienmaschine']],
];
// Records first listed get these, so each list shows a tagged row.
const firstSeen = {
  quotation: ['Messe'],
  order: ['Eilig', 'Stammkunde'],
  'purchase-order': ['Eilig'],
  document: ['Rahmenvertrag'],
};

const normalize = (value) => {
  if (typeof value !== 'string' || /\p{Cc}/u.test(value)) return null;
  const tag = value.trim().replace(/^#+/, '').trim().split(/\s+/).join(' ');
  return [...tag].length >= 1 && [...tag].length <= 40 && !/[,#]/.test(tag)
    ? tag
    : null;
};
const key = (tag) => tag.toLowerCase();

export function createTags() {
  return {
    vocabulary: new Map(
      vocabulary.map(([name, color]) => [key(name), { name, color }]),
    ),
    records: new Map(
      seeded.map(([kind, id, tags]) => [`${kind}:${id}`, [...tags]]),
    ),
    seen: new Set(),
  };
}

const assignments = {
  '/v1/articles:tag': ['article', 'master-data.tag.assign'],
  '/v1/partners:tag': ['partner', 'master-data.tag.assign'],
  '/v1/sales/quotations:tag': ['quotation', 'sales.tag.assign'],
  '/v1/sales/orders:tag': ['order', 'sales.tag.assign'],
  '/v1/procurement/order-purchase-orders:tag': [
    'purchase-order',
    'procurement.tag.assign',
  ],
  '/v1/manufacturing/boms:tag': ['bom', 'manufacturing.tag.assign'],
  '/v1/documents:tag': ['document', 'documents.tag.assign'],
};

/** Answers the vocabulary and tag changes; null for other requests. */
export function handleTags(state, { method, path, body, allowed }) {
  if (path === '/v1/tags' && method === 'GET') {
    if (!allowed('master-data.tag.read')) return { status: 403 };
    return {
      status: 200,
      json: {
        items: [...state.vocabulary.values()].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      },
    };
  }
  const named = /^\/v1\/tags\/([^/]+)$/.exec(path);
  if (named) {
    if (!allowed('master-data.tag.define')) return { status: 403 };
    const name = normalize(decodeURIComponent(named[1]));
    if (!name) return { status: 422, json: { title: 'Invalid tag' } };
    if (method === 'DELETE') {
      state.vocabulary.delete(key(name));
      return { status: 204 };
    }
    if (method !== 'PUT') return null;
    const color = body?.color ?? null;
    if (color !== null && !colors.includes(color))
      return { status: 422, json: { title: 'Invalid color' } };
    state.vocabulary.set(key(name), { name, color });
    return { status: 200, json: { name, color } };
  }
  const assignment = method === 'POST' ? assignments[path] : undefined;
  if (!assignment) return null;
  const [kind, permission] = assignment;
  if (!allowed(permission)) return { status: 403 };
  const ids = body?.ids;
  const add = (body?.add ?? []).map(normalize);
  const remove = (body?.remove ?? []).map(normalize);
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 100 ||
    add.includes(null) ||
    remove.includes(null)
  )
    return { status: 422, json: { title: 'Invalid tag change' } };
  const items = [];
  for (const id of ids) {
    const current = (state.records.get(`${kind}:${id}`) ?? []).filter(
      (tag) => !remove.some((gone) => key(gone) === key(tag)),
    );
    for (const tag of add)
      if (!current.some((known) => key(known) === key(tag))) current.push(tag);
    if (current.length > 20)
      return { status: 422, json: { title: 'Too many tags' } };
    items.push({ id, tags: current });
  }
  for (const { id, tags } of items) state.records.set(`${kind}:${id}`, tags);
  return { status: 200, json: { items } };
}

// Reads that carry tags: the kind, and where a list or record keeps the ID.
const reads = [
  [/^\/v1\/articles\/[^/:]+$/, 'article', null, (row) => row.id],
  [/^\/v1\/articles:catalog$/, 'article', 'items', (row) => row.id],
  [/^\/v1\/partners$/, 'partner', 'items', (row) => row.id],
  [/^\/v1\/partners\/[^/:]+$/, 'partner', null, (row) => row.id],
  [/^\/v1\/sales\/quotations$/, 'quotation', 'items', (row) => row.id],
  [
    /^\/v1\/sales\/quotations\/(?:by-number\/)?[^/:]+$/,
    'quotation',
    null,
    (row) => row.id,
  ],
  [
    /^\/v1\/sales\/order-directory\/combined$/,
    'order',
    'items',
    (row) => row.order?.id,
    (row) => row.order,
  ],
  [/^\/v1\/sales\/orders\/[^/:]+$/, 'order', null, (row) => row.id],
  [/^\/v1\/sales\/partial-orders\/[^/:]+$/, 'order', null, (row) => row.id],
  [
    /^\/v1\/procurement\/order-purchase-orders$/,
    'purchase-order',
    'items',
    (row) => row.purchase_order_id,
  ],
  [
    /^\/v1\/procurement\/order-purchase-orders\/(?:by-number\/)?[^/:]+$/,
    'purchase-order',
    null,
    (row) => row.purchase_order_id,
  ],
  [/^\/v1\/manufacturing\/boms$/, 'bom', 'items', (row) => row.sku],
  [/^\/v1\/manufacturing\/boms\/[^/]+\/[^/]+$/, 'bom', null, (row) => row.sku],
  [/^\/v1\/documents$/, 'document', 'items', (row) => row.document_id],
  [/^\/v1\/documents\/[^/:]+$/, 'document', null, (row) => row.document_id],
];

/** Adds the records' tags to a successful read and keeps only the rows
 * with the asked tag (`filter`). */
export function decorateTags(state, method, path, filter, response) {
  if (method !== 'GET' && path !== '/v1/articles:catalog') return;
  const read = reads.find(([pattern]) => pattern.test(path));
  if (!read) return;
  const [, kind, list, idOf, holder = (row) => row] = read;
  const end = response.end.bind(response);
  response.end = (chunk, ...rest) => {
    if (response.statusCode !== 200 || typeof chunk !== 'string')
      return end(chunk, ...rest);
    let body;
    try {
      body = JSON.parse(chunk);
    } catch {
      return end(chunk, ...rest);
    }
    const rows = list ? body?.[list] : [body];
    if (!Array.isArray(rows)) return end(chunk, ...rest);
    for (const row of rows) {
      const id = idOf(row);
      if (typeof id !== 'string') continue;
      const name = `${kind}:${id}`;
      if (!state.seen.has(name)) {
        // The first record of each kind listed gets the sample tags.
        if (
          firstSeen[kind] &&
          ![...state.seen].some((known) => known.startsWith(`${kind}:`))
        )
          state.records.set(name, [
            ...(state.records.get(name) ?? firstSeen[kind]),
          ]);
        state.seen.add(name);
      }
      const target = holder(row);
      if (target) target.tags = state.records.get(name) ?? [];
    }
    if (list && filter) {
      body[list] = rows.filter((row) =>
        (holder(row)?.tags ?? []).some((tag) => key(tag) === key(filter)),
      );
      for (const next of ['next_after', 'next_cursor'])
        if (next in body) body[next] = null;
    }
    return end(JSON.stringify(body), ...rest);
  };
}
