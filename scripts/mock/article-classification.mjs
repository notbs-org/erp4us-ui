// NovaMotion classifications. Each class has a single published revision;
// saving an article's values adds an assignment revision in memory.
const id = (number) =>
  `46900000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const attribute = (number, name, type, ...choices) => ({
  id: id(number),
  definition: {
    name,
    constraint:
      type === 'enum'
        ? { type, allowed_values: choices }
        : type === 'decimal'
          ? { type, unit: choices[0], range: { min: '0', max: choices[1] } }
          : { type },
  },
});

const classes = [
  {
    id: id(10),
    name: 'Motoren',
    attributes: [
      attribute(11, 'Motortyp', 'enum', 'Gleichstrommotor', 'Servomotor'),
      attribute(12, 'Montageart', 'enum', 'Fußmontage', 'Flanschmontage'),
      attribute(13, 'Nennspannung (V)', 'integer'),
      attribute(14, 'Nennleistung (W)', 'integer'),
      attribute(15, 'Gewicht', 'decimal', 'KG', '500'),
    ],
    optional: [id(15)],
    rows: {
      'NM-MOTOR-24': ['Gleichstrommotor', 'Fußmontage', 24, 250, '4.2'],
      'NM-MOTOR-48': ['Servomotor', 'Flanschmontage', 48, 750, '6.8'],
    },
  },
  {
    id: id(20),
    name: 'Mechanische Bauteile',
    attributes: [
      attribute(21, 'Bauteilgruppe', 'enum', 'Antrieb', 'Befestigung'),
      attribute(22, 'Werkstoff', 'enum', 'Stahl', 'Aluminium', 'Edelstahl'),
    ],
    rows: {
      'NM-ENDPLATE': ['Befestigung', 'Aluminium'],
      'NM-GEARBOX': ['Antrieb', 'Aluminium'],
      'NM-SHAFT': ['Antrieb', 'Stahl'],
      'NM-BEARING': ['Antrieb', 'Stahl'],
      'NM-SPACER': ['Befestigung', 'Stahl'],
      'NM-SPRING': ['Befestigung', 'Edelstahl'],
      'NM-WASHER': ['Befestigung', 'Edelstahl'],
    },
  },
  {
    id: id(30),
    name: 'Elektrotechnik',
    attributes: [
      attribute(31, 'Funktion', 'enum', 'Sensorik', 'Anschlusstechnik'),
      attribute(32, 'Anschluss', 'text'),
    ],
    rows: {
      'NM-SENSOR': ['Sensorik', 'M12'],
      'NM-SWITCH': ['Sensorik', 'Schraubanschluss'],
      'NM-TERMINAL': ['Anschlusstechnik', 'Schraubanschluss'],
      'NM-FERRULE': ['Anschlusstechnik', 'Crimpanschluss'],
    },
  },
];

const attributes = classes.flatMap((item) => item.attributes);
const published = classes.map(({ id, name, attributes, optional, rows }) => ({
  id,
  revision: 1,
  articles: Object.keys(rows).length,
  class: {
    name,
    attributes: attributes.map(({ id }) => ({
      attribute_id: id,
      required: !optional?.includes(id),
    })),
  },
}));

const ok = (json) => ({ status: 200, json });
const problem = (status, detail) => ({
  status,
  headers: { 'Content-Type': 'application/problem+json' },
  json: { type: 'about:blank', title: 'Classification', status, detail },
});
const invalid = problem(400, 'Invalid classification query');
const missing = problem(404, 'Classification resource not found');
const incompatible = problem(422, 'Incompatible classification criterion');

function page(rows, query) {
  const limit = Number(query.get('limit') ?? 25);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) return invalid;
  const after = query.get('after') ?? '';
  const rest = rows.filter(({ id }) => id > after);
  const items = rest.slice(0, limit);
  return ok({
    items,
    next_after: rest.length > limit ? items.at(-1).id : undefined,
  });
}

const integer = (n) =>
  Number.isInteger(n) && n >= -2147483648 && n <= 2147483647;

// Use the same typed comparisons for counts, class links and the PIM catalog.
export function classifiedArticles(
  records,
  { class_id, class_revision, criteria = [] },
) {
  const entry = classes.find(({ id }) => id === class_id);
  if (
    !class_id ||
    !Number.isInteger(class_revision) ||
    !Array.isArray(criteria) ||
    criteria.length > 4
  )
    return invalid;
  if (!entry || class_revision !== 1) return missing;
  let articles = records.filter(({ sku }) => Object.hasOwn(entry.rows, sku));
  const used = new Set();
  for (const criterion of criteria) {
    const index = entry.attributes.findIndex(
      ({ id }) => id === criterion?.attribute_id,
    );
    if (index < 0) return incompatible;
    if (used.has(index)) return invalid;
    used.add(index);
    const { type, value, min, max } = criterion;
    const constraint = entry.attributes[index].definition.constraint;
    const nominal = ({ sku }) => entry.rows[sku][index];
    if (constraint.type === 'integer' && type === 'integer_interval') {
      if (!integer(min) || !integer(max) || min > max) return incompatible;
      articles = articles.filter(
        (item) => nominal(item) >= min && nominal(item) <= max,
      );
    } else {
      if (
        type !== constraint.type ||
        (type === 'integer' && !integer(value)) ||
        (type === 'enum' && !constraint.allowed_values.includes(value)) ||
        (type === 'text' && (typeof value !== 'string' || !value.trim()))
      )
        return incompatible;
      articles = articles.filter((item) => nominal(item) === value);
    }
  }
  return { entry, articles };
}

function facets(entry, articles) {
  return {
    class_id: entry.id,
    class_revision: 1,
    articles: articles.length,
    ordered_by_hand: false,
    attributes: entry.attributes.map(({ id, definition }, index) => {
      const { type, allowed_values, unit } = definition.constraint;
      const recorded = articles
        .map(({ sku }) => entry.rows[sku][index])
        .filter((value) => value !== null && value !== undefined);
      const facet = {
        attribute_id: id,
        name: definition.name,
        type,
        required: !entry.optional?.includes(id),
        recorded: recorded.length,
        unknown: articles.length - recorded.length,
        relevance: 50,
        ...(unit ? { unit } : {}),
      };
      if (type === 'enum')
        facet.values = allowed_values.map((value) => ({
          value,
          count: recorded.filter((item) => item === value).length,
        }));
      if (type === 'integer' && recorded.length) {
        facet.min = Math.min(...recorded);
        facet.max = Math.max(...recorded);
      }
      if (type !== 'enum' && recorded.length) {
        const values = [...new Set(recorded)].sort((a, b) =>
          typeof a === 'number' ? a - b : String(a).localeCompare(String(b)),
        );
        if (values.length <= 16)
          facet.values = values.map((value) => ({
            value,
            count: recorded.filter((item) => item === value).length,
          }));
      }
      return facet;
    }),
  };
}

// The current assignment revision of each article whose values were saved.
const revisions = new Map();

function assignment(entry, sku) {
  return {
    class_id: entry.id,
    class_revision: 1,
    values: entry.attributes.flatMap(({ id, definition }, index) => {
      const value = entry.rows[sku][index];
      if (value === null || value === undefined) return [];
      const { type, unit } = definition.constraint;
      return [
        {
          attribute_id: id,
          nominal: { type, value, ...(type === 'decimal' ? { unit } : {}) },
        },
      ];
    }),
  };
}

export function readMockAssignment(records, articleId, revision) {
  const article = records.find(({ id }) => id === articleId);
  const entry =
    article && classes.find(({ rows }) => Object.hasOwn(rows, article.sku));
  const current = article ? (revisions.get(article.sku) ?? 1) : 1;
  if (!entry || (revision && revision !== String(current))) return missing;
  return {
    status: 200,
    headers: {
      'Content-Location': `/v1/articles/${articleId}/classification/revisions/${current}`,
    },
    json: assignment(entry, article.sku),
  };
}

/** PUT of the next assignment revision: the class's values replace the old. */
export function writeMockAssignment(records, articleId, revision, body) {
  const article = records.find(({ id }) => id === articleId);
  const entry = classes.find(({ id }) => id === body?.class_id);
  if (!article || !entry || body.class_revision !== 1) return missing;
  const current = Object.hasOwn(entry.rows, article.sku)
    ? (revisions.get(article.sku) ?? 1)
    : 0;
  if (Number(revision) !== current + 1)
    return problem(409, 'Assignment revision conflict');
  const values = new Map(
    (body.values ?? []).map(({ attribute_id, nominal }) => [
      attribute_id,
      nominal,
    ]),
  );
  for (const { attribute_id, nominal } of body.values ?? []) {
    const known = entry.attributes.find(({ id }) => id === attribute_id);
    const range = known?.definition.constraint.range;
    if (
      !known ||
      nominal?.type !== known.definition.constraint.type ||
      (range &&
        (Number(nominal.value) < Number(range.min) ||
          Number(nominal.value) > Number(range.max)))
    )
      return problem(422, 'Nominal value is outside the definition bounds');
  }
  entry.rows[article.sku] = entry.attributes.map(
    ({ id }) => values.get(id)?.value ?? null,
  );
  revisions.set(article.sku, current + 1);
  return {
    status: 201,
    headers: {
      'Content-Location': `/v1/articles/${articleId}/classification/revisions/${current + 1}`,
    },
    json: assignment(entry, article.sku),
  };
}

export function readMockClassification(path, query, records) {
  const directory =
    /^\/v1\/classification\/(classes|attributes)(\/resolve)?$/.exec(path);
  const locale = query.get('locale');
  if (directory) {
    const rows = directory[1] === 'classes' ? published : attributes;
    const name = query.get(directory[2] ? 'term' : 'name');
    const items = rows.filter(
      (item) => name === null || (item.class ?? item.definition).name === name,
    );
    if (!directory[2]) return page(items, query);
    if (!name || !['de', 'en'].includes(locale)) return invalid;
    const matches = items.map(({ id }) => ({ id, revision: 1, label: name }));
    return ok({ outcome: matches.length ? 'unique' : 'none', matches });
  }

  const detail =
    /^\/v1\/classification\/(?:attributes\/([^/]+)|classes\/([^/]+)\/revisions\/1)(?:\/(localized|facets|articles))?$/.exec(
      path,
    );
  if (!detail) return missing;
  const [, attributeId, classId, operation] = detail;
  const resource = attributeId
    ? attributes.find(({ id }) => id === attributeId)?.definition
    : published.find(({ id }) => id === classId)?.class;
  if (!resource) return missing;
  if (!operation) return ok(resource);
  if (operation === 'localized')
    return ['de', 'en'].includes(locale)
      ? ok({ locale, resource, label: resource.name, synonyms: [] })
      : invalid;
  if (!classId) return missing;

  let criteria = [];
  if (['attribute_id', 'type', 'value'].some((key) => query.has(key))) {
    if (operation !== 'articles' || query.has('criteria')) return invalid;
    criteria = [
      {
        attribute_id: query.get('attribute_id'),
        type: query.get('type'),
        value: query.get('value'),
      },
    ];
  } else if (query.has('criteria')) {
    const raw = query.get('criteria');
    if (Buffer.byteLength(raw) > 8192) return invalid;
    try {
      criteria = JSON.parse(raw);
    } catch {
      return invalid;
    }
  }
  const result = classifiedArticles(records, {
    class_id: classId,
    class_revision: 1,
    criteria,
  });
  if (result.status) return result;
  const { entry, articles } = result;
  if (operation === 'facets') return ok(facets(entry, articles));
  return page(
    articles
      .map(({ id, sku, name, revision }) => ({
        id,
        sku,
        name,
        revision,
        assignment_revision: 1,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    query,
  );
}
