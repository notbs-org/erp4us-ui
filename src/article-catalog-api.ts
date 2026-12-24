import type { ExportSource } from './table-export';
import { decodeArticle, isArticleId, type Article } from './article-api';
import type {
  ClassificationFilter,
  ClassificationReference,
} from './article-classification-api';
import {
  lifecycles,
  type Lifecycle,
  standardKinds,
  type StandardKind,
} from './article-pim';
import type { ArticleKind } from './article-commercial-api';
import { decodeArticleKind } from './article-kind';
import { readBoundedJson } from './bounded-json';
import { tagQuery } from './tag-values';

export type CatalogFilter =
  | { kind: 'browse'; skuPrefix: string; name: string }
  | { kind: 'search'; query: string }
  | { kind: 'pim'; query: string; filters: PimFilters };

export type PimFilters = { lifecycle?: Lifecycle; preferred?: boolean };
type CatalogClassification = {
  reference: ClassificationReference;
  filters: readonly ClassificationFilter[];
};
export type CatalogArticle = Article & {
  /** What it is; missing while its commercial facts are not set. */
  kind?: ArticleKind;
  /** The primary image, when the catalog read names one. */
  picture?: { id: string; alt: string };
  management?: {
    lifecycle: Lifecycle;
    preferred: boolean;
    standardKind?: StandardKind;
    images?: number;
  };
};

export type ArticleSort = 'relevance' | 'sku' | 'name';
export type ArticlePosition = Pick<Article, 'sku' | 'name'>;

export type CatalogPage = {
  items: CatalogArticle[];
  next: ArticlePosition | null;
  truncated: boolean;
  legacy?: true;
};

const lookupLimit = 20;
type CatalogResult =
  | { page: CatalogPage }
  | {
      error:
        | 'invalid'
        | 'denied'
        | 'unavailable'
        | 'listUnavailable'
        | 'pimCatalogUnsupported'
        | 'catalogSortUnavailable';
    };

export async function readArticleCatalog(
  filter: CatalogFilter,
  after: ArticlePosition | null,
  sort: ArticleSort,
  headers: Record<string, string>,
  signal: AbortSignal,
  pageSize = lookupLimit,
  classification?: CatalogClassification,
): Promise<CatalogResult> {
  if (filter.kind === 'pim' || classification)
    return readPimCatalog(
      filter.kind === 'browse' ? '' : filter.query,
      filter.kind === 'pim' ? filter.filters : {},
      after,
      sort,
      headers,
      signal,
      classification,
      pageSize,
    );
  // Browsing uses the catalog read for Article traits when the owner offers it.
  if (
    filter.kind === 'search' ||
    (filter.kind === 'browse' && !filter.skuPrefix && !filter.name)
  ) {
    const query = filter.kind === 'search' ? filter.query : '';
    const rich = await readPimCatalog(
      query,
      {},
      after,
      sort,
      headers,
      signal,
      undefined,
      pageSize,
    );
    if (!('error' in rich) || rich.error !== 'pimCatalogUnsupported')
      return rich;
  }
  const search = filter.kind === 'search';
  const params = new URLSearchParams({ limit: String(pageSize) });
  if (filter.kind === 'browse') {
    if (filter.skuPrefix) params.set('sku_prefix', filter.skuPrefix);
    if (filter.name) params.set('name', filter.name);
    if (sort === 'name') params.set('sort', sort);
    if (after) {
      params.set('after', after.sku);
      if (sort === 'name') params.set('after_name', after.name);
    }
  }
  try {
    const options = {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    } satisfies RequestInit;
    const post = (path: string, body: object) =>
      fetch(path, {
        ...options,
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    let response = search
      ? await post('/v1/articles:search-page', {
          query: filter.query,
          sort,
          limit: pageSize,
          after,
        })
      : await fetch(`/v1/articles?${params}`, { ...options, headers });
    const legacy =
      search && !after && (response.status === 404 || response.status === 405);
    if (legacy)
      response = await post('/v1/articles:search', {
        query: filter.query,
        limit: Math.min(pageSize, lookupLimit),
      });
    if (response.status === 401 || response.status === 403)
      return { error: 'denied' };
    if (!search && sort === 'name' && response.status === 400)
      return { error: 'catalogSortUnavailable' };
    if (response.status === 400 || response.status === 422)
      return { error: 'invalid' };
    if (response.status === 404 || response.status === 405)
      return { error: 'listUnavailable' };
    if (response.status !== 200) return { error: 'unavailable' };
    const value = await readBoundedJson(response);
    const page =
      search && !legacy
        ? decodeArticleSearchPage(
            value,
            pageSize,
            after,
            (raw) => scopedArticle(raw, headers),
            false,
          )
        : decodeCatalogPage(
            value,
            filter,
            after,
            sort,
            headers,
            legacy ? Math.min(pageSize, lookupLimit) : pageSize,
          );
    return page ? { page } : { error: 'unavailable' };
  } catch {
    return { error: 'unavailable' };
  }
}

/** What the catalog is asked for, the same for its pages and its export. */
function catalogQuery(
  query: string,
  filters: PimFilters,
  classification?: CatalogClassification,
) {
  const criteria = classification?.filters.map(
    ({ attributeId, ...criterion }) => ({
      attribute_id: attributeId,
      ...criterion,
    }),
  );
  // "#Ersatzteil" asks for the articles with that tag.
  const tag = tagQuery(query);
  return {
    headers: criteria?.some(({ type }) => type === 'boolean')
      ? { 'X-Nabs-Classification-Types': 'boolean' }
      : ({} as Record<string, string>),
    body: {
      query: (!tag && query) || undefined,
      filters: {
        lifecycle: filters.lifecycle ? [filters.lifecycle] : undefined,
        preferred: filters.preferred,
        tag: tag ?? undefined,
      },
      classification: classification && {
        class_id: classification.reference.id,
        class_revision: classification.reference.revision,
        criteria,
      },
    },
  };
}

/** The export of what this filter finds; none for the older browse filters. */
export function catalogExport(
  filter: CatalogFilter,
  sort: ArticleSort,
  classification?: CatalogClassification,
): ExportSource | null {
  if (filter.kind === 'browse' && (filter.skuPrefix || filter.name))
    return null;
  const { body, headers } = catalogQuery(
    filter.kind === 'browse' ? '' : filter.query,
    filter.kind === 'pim' ? filter.filters : {},
    classification,
  );
  return { path: '/v1/articles:catalog', headers, body: { ...body, sort } };
}

export async function readPimCatalog(
  query: string,
  filters: PimFilters,
  after: ArticlePosition | null,
  sort: ArticleSort,
  headers: Record<string, string>,
  signal: AbortSignal,
  classification?: CatalogClassification,
  pageSize = lookupLimit,
): Promise<CatalogResult> {
  const asked = catalogQuery(query, filters, classification);
  try {
    const response = await fetch('/v1/articles:catalog', {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
        ...asked.headers,
      },
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      cache: 'no-store',
      redirect: 'error',
      body: JSON.stringify({ ...asked.body, after, sort, limit: pageSize }),
    });
    switch (response.status) {
      case 401:
      case 403:
        return { error: 'denied' };
      case 404:
      case 405:
      case 406:
        return { error: 'pimCatalogUnsupported' };
      case 400:
      case 422:
        return { error: 'invalid' };
      case 200:
        break;
      default:
        return { error: 'unavailable' };
    }
    const value = await readBoundedJson(response);
    const page = decodeArticleSearchPage(
      value,
      pageSize,
      after,
      (raw): CatalogArticle | null => {
        const article = scopedArticle(raw, headers);
        if (
          !article ||
          !raw ||
          typeof raw !== 'object' ||
          !('management' in raw) ||
          !raw.management ||
          typeof raw.management !== 'object'
        )
          return null;
        const { management } = raw;
        const lifecycle = lifecycles.find(
          (value) =>
            'lifecycle' in management && management.lifecycle === value,
        );
        if (
          !lifecycle ||
          !('preferred' in management) ||
          typeof management.preferred !== 'boolean' ||
          (filters.lifecycle && filters.lifecycle !== lifecycle) ||
          (filters.preferred !== undefined &&
            filters.preferred !== management.preferred)
        )
          return null;
        const standardKind = standardKinds.find(
          (value) =>
            'standard_kind' in management && management.standard_kind === value,
        );
        const images =
          'image_count' in management &&
          typeof management.image_count === 'number' &&
          Number.isSafeInteger(management.image_count) &&
          management.image_count >= 0
            ? management.image_count
            : undefined;
        const primary =
          'primary_image' in raw ? (raw.primary_image as unknown) : null;
        const picture =
          primary &&
          typeof primary === 'object' &&
          'id' in primary &&
          typeof primary.id === 'string' &&
          isArticleId(primary.id) &&
          'alt_text' in primary &&
          typeof primary.alt_text === 'string'
            ? { id: primary.id, alt: primary.alt_text }
            : undefined;
        const kind = decodeArticleKind('kind' in raw ? raw.kind : null);
        return {
          ...article,
          ...(kind ? { kind } : {}),
          ...(picture ? { picture } : {}),
          management: {
            lifecycle,
            preferred: management.preferred,
            standardKind,
            images,
          },
        };
      },
      true,
    );
    return page ? { page } : { error: 'unavailable' };
  } catch {
    return { error: 'unavailable' };
  }
}

function scopedArticle(
  value: unknown,
  headers: Record<string, string>,
): Article | null {
  const article = decodeArticle(value);
  if (!article || !value || typeof value !== 'object') return null;
  if (
    ('tenant_id' in value && value.tenant_id !== headers['X-Nabs-Tenant']) ||
    ('organization_id' in value &&
      value.organization_id !== headers['X-Nabs-Organization'])
  )
    return null;
  return article;
}

export function decodeArticleSearchPage<T extends Article>(
  value: unknown,
  limit: number,
  after: ArticlePosition | null,
  decode: (candidate: unknown) => T | null,
  allowTruncated: boolean,
): { items: T[]; next: ArticlePosition | null; truncated: boolean } | null {
  if (
    !value ||
    typeof value !== 'object' ||
    !('items' in value) ||
    !Array.isArray(value.items) ||
    value.items.length > limit ||
    !('truncated' in value) ||
    typeof value.truncated !== 'boolean' ||
    (value.truncated && !allowTruncated) ||
    !('next_after' in value)
  )
    return null;
  const items: T[] = [];
  for (const raw of value.items) {
    const article = decode(raw);
    if (
      !article ||
      items.some(
        ({ id, sku }) =>
          id.toLowerCase() === article.id.toLowerCase() || sku === article.sku,
      )
    )
      return null;
    items.push(article);
  }
  const { next_after: position, truncated } = value;
  if (position === null) return { items, next: null, truncated };
  const last = items.at(-1);
  if (
    !position ||
    typeof position !== 'object' ||
    !('sku' in position) ||
    !('name' in position) ||
    !last ||
    items.length !== limit ||
    position.sku !== last.sku ||
    position.name !== last.name ||
    (after?.sku === last.sku && after.name === last.name)
  )
    return null;
  return { items, next: { sku: last.sku, name: last.name }, truncated };
}

function decodeCatalogPage(
  value: unknown,
  filter: Exclude<CatalogFilter, { kind: 'pim' }>,
  after: ArticlePosition | null,
  sort: ArticleSort,
  headers: Record<string, string>,
  pageSize: number,
): CatalogPage | null {
  if (!value || typeof value !== 'object') return null;
  let candidates: unknown;
  let next: unknown = null;
  let truncated = false;
  if (filter.kind === 'search') {
    if (!('matches' in value) || !('truncated' in value)) return null;
    if (typeof value.truncated !== 'boolean') return null;
    candidates = value.matches;
    truncated = value.truncated;
  } else {
    if (!('items' in value) || !('next_after' in value)) return null;
    candidates = value.items;
    next = value.next_after;
  }
  if (!Array.isArray(candidates) || candidates.length > pageSize) return null;
  const items: Article[] = [];
  const seen = new Set<string>();
  const skus = new Set<string>();
  let lastSku = after?.sku ?? '';
  for (const candidate of candidates) {
    const article = scopedArticle(candidate, headers);
    if (!article || seen.has(article.id.toLowerCase()) || skus.has(article.sku))
      return null;
    if (
      filter.kind === 'browse' &&
      ((sort !== 'name' && article.sku <= lastSku) ||
        (article.sku === after?.sku && article.name === after.name) ||
        !article.sku.startsWith(filter.skuPrefix) ||
        (filter.name && article.name !== filter.name))
    )
      return null;
    lastSku = article.sku;
    seen.add(article.id.toLowerCase());
    skus.add(article.sku);
    items.push(article);
  }
  if (next === null)
    return filter.kind === 'search'
      ? { items, next, truncated, legacy: true }
      : { items, next, truncated };
  const last = items.at(-1);
  return typeof next === 'string' &&
    last &&
    next === last.sku &&
    items.length === pageSize
    ? { items, next: { sku: last.sku, name: last.name }, truncated }
    : null;
}
