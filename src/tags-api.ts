import { computed, inject, Injectable, resource } from '@angular/core';
import { ArticleApi } from './article-api';
import { readBoundedJson } from './bounded-json';
import { decodeTags, normalizeTag, sameTag } from './tag-values';

export {
  decodeTags,
  maxTags,
  normalizeTag,
  sameTag,
  tagQuery,
} from './tag-values';

// Free tags on records. Each service keeps the tags of its own records; the
// company's vocabulary (suggestions and colors) lives in master data.

export type TagKind =
  | 'article'
  | 'partner'
  | 'quotation'
  | 'order'
  | 'purchase-order'
  | 'bom'
  | 'document';

export const tagColors = [
  'gray',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'violet',
  'pink',
] as const;
export type TagColor = (typeof tagColors)[number];
export interface TagDefinition {
  name: string;
  color: TagColor | null;
}

export const tagRead = 'master-data.tag.read';
export const tagDefine = 'master-data.tag.define';
const assignments: Record<TagKind, { path: string; permission: string }> = {
  article: { path: '/v1/articles:tag', permission: 'master-data.tag.assign' },
  partner: { path: '/v1/partners:tag', permission: 'master-data.tag.assign' },
  quotation: {
    path: '/v1/sales/quotations:tag',
    permission: 'sales.tag.assign',
  },
  order: { path: '/v1/sales/orders:tag', permission: 'sales.tag.assign' },
  'purchase-order': {
    path: '/v1/procurement/order-purchase-orders:tag',
    permission: 'procurement.tag.assign',
  },
  bom: {
    path: '/v1/manufacturing/boms:tag',
    permission: 'manufacturing.tag.assign',
  },
  document: { path: '/v1/documents:tag', permission: 'documents.tag.assign' },
};
export function tagAssign(kind: TagKind) {
  return assignments[kind].permission;
}

function request(
  path: string,
  headers: Record<string, string>,
  init: RequestInit = {},
) {
  return fetch(path, {
    ...init,
    headers: { ...headers, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(5000),
    cache: 'no-store',
    redirect: 'error',
  });
}

export type TagChangeResult =
  | { kind: 'changed'; tags: Map<string, string[]> }
  | { kind: 'denied' | 'missing' | 'invalid' | 'failed' };

/** Adds and removes tags on one or more records of one kind. */
export async function changeTags(
  headers: Record<string, string>,
  kind: TagKind,
  ids: string[],
  change: { add?: string[]; remove?: string[] },
): Promise<TagChangeResult> {
  try {
    const response = await request(assignments[kind].path, headers, {
      method: 'POST',
      body: JSON.stringify({
        ids,
        add: change.add ?? [],
        remove: change.remove ?? [],
      }),
    });
    if (response.status === 401 || response.status === 403)
      return { kind: 'denied' };
    if (response.status === 404) return { kind: 'missing' };
    if (response.status === 422) return { kind: 'invalid' };
    if (response.status !== 200) return { kind: 'failed' };
    const body = await readBoundedJson(response, 64 * 1024);
    const items =
      body && typeof body === 'object' && 'items' in body
        ? (body as { items: unknown }).items
        : null;
    if (!Array.isArray(items)) return { kind: 'failed' };
    const tags = new Map<string, string[]>();
    for (const item of items as { id?: unknown; tags?: unknown }[])
      if (typeof item?.id === 'string')
        tags.set(item.id, decodeTags(item.tags));
    return { kind: 'changed', tags };
  } catch {
    return { kind: 'failed' };
  }
}

function decodeDefinition(value: unknown): TagDefinition | null {
  if (!value || typeof value !== 'object') return null;
  const { name, color } = value as Record<string, unknown>;
  if (typeof name !== 'string' || normalizeTag(name) !== name) return null;
  return {
    name,
    color: tagColors.includes(color as TagColor) ? (color as TagColor) : null,
  };
}

/** The company's tags: suggestions while typing and their colors. */
@Injectable({ providedIn: 'root' })
export class TagVocabulary {
  private readonly api = inject(ArticleApi);
  readonly canRead = computed(
    () => this.api.grant()?.permissions.includes(tagRead) ?? false,
  );
  readonly canDefine = computed(
    () => this.api.grant()?.permissions.includes(tagDefine) ?? false,
  );
  private readonly vocabulary = resource({
    params: () =>
      this.api.freshCredential() && this.canRead()
        ? {
            headers: this.api.requestHeaders(),
            generation: this.api.credentialGeneration(),
          }
        : undefined,
    loader: async ({ params, abortSignal }) => {
      const response = await fetch('/v1/tags', {
        headers: params.headers,
        signal: AbortSignal.any([abortSignal, AbortSignal.timeout(5000)]),
        cache: 'no-store',
        redirect: 'error',
      });
      if (response.status !== 200) return [];
      const body = await readBoundedJson(response, 128 * 1024);
      const items =
        body && typeof body === 'object' && 'items' in body
          ? (body as { items: unknown }).items
          : null;
      if (!Array.isArray(items)) return [];
      return items
        .map(decodeDefinition)
        .filter((item): item is TagDefinition => item !== null);
    },
  });
  readonly items = computed(() =>
    this.vocabulary.hasValue() ? this.vocabulary.value() : [],
  );

  canAssign(kind: TagKind) {
    return this.api.grant()?.permissions.includes(tagAssign(kind)) ?? false;
  }

  color(tag: string): TagColor | null {
    return this.items().find((item) => sameTag(item.name, tag))?.color ?? null;
  }

  /** Adds a new tag to the vocabulary, so colleagues get it suggested. */
  async define(name: string, color: TagColor | null = null) {
    try {
      const response = await request(
        `/v1/tags/${encodeURIComponent(name)}`,
        this.api.requestHeaders(),
        { method: 'PUT', body: JSON.stringify(color ? { color } : {}) },
      );
      if (response.status === 200) this.vocabulary.reload();
      return response.status === 200;
    } catch {
      return false;
    }
  }

  reload() {
    this.vocabulary.reload();
  }
}
