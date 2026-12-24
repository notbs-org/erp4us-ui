import { readBoundedJson } from './bounded-json';

const articleSku = /^[A-Z0-9-]{1,32}$/;
const uuid =
  /^(?!0{8}-0{4}-0{4}-0{4}-0{12}$)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface BoundArticle {
  id: string;
  sku: string;
  name: string;
}

export type ArticleLookup =
  | { kind: 'found'; article: BoundArticle }
  | { kind: 'missing' | 'denied' | 'invalid' | 'unavailable' };

const options = (signal: AbortSignal) =>
  ({
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
  }) satisfies RequestInit;

export async function findArticleBySku(
  sku: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<ArticleLookup> {
  if (!articleSku.test(sku)) return { kind: 'invalid' };
  try {
    const response = await fetch(
      `/v1/articles:find-by-sku?${new URLSearchParams({ sku })}`,
      { ...options(signal), headers },
    );
    if (response.status === 200) {
      const body = await readBoundedJson(response);
      if (!body || typeof body !== 'object' || Array.isArray(body))
        return { kind: 'unavailable' };
      const { id, sku: found, name } = body as Record<string, unknown>;
      // Only the exact, case-sensitive SKU identifies the Article.
      return typeof id === 'string' &&
        uuid.test(id) &&
        found === sku &&
        typeof name === 'string' &&
        name.length > 0
        ? { kind: 'found', article: { id, sku, name } }
        : { kind: 'unavailable' };
    }
    await response.body?.cancel();
    if (response.status === 404) return { kind: 'missing' };
    if (response.status === 401 || response.status === 403)
      return { kind: 'denied' };
    if (response.status === 400) return { kind: 'invalid' };
  } catch {
    // Network failures and invalid bodies stay unavailable.
  }
  return { kind: 'unavailable' };
}
