import { canonicalText, maxTextLength } from './document-text';
import { ownerRead, ownerWrite, type OwnerFailure } from './owner-client';

// The texts of document lines: the Article's sales text is the template
// (Master Data), Sales knows the texts used last. A line keeps its own copy.
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** A document text as the owner sent it; `invalid` when it is none. */
export function documentText(value: unknown): string | null | 'invalid' {
  if (value === undefined || value === null) return null;
  return typeof value === 'string' &&
    value.length > 0 &&
    [...value].length <= maxTextLength
    ? value
    : 'invalid';
}

export interface SalesText {
  revision: number;
  text: string | null;
}

function decodeSalesText(value: unknown): SalesText | null {
  if (!object(value)) return null;
  const { revision } = value;
  const text = documentText(value['text']);
  return Number.isInteger(revision) && text !== 'invalid'
    ? { revision: revision as number, text }
    : null;
}

export const readSalesText = (
  article: string,
  headers: Record<string, string>,
  signal: AbortSignal,
) =>
  ownerRead(
    `/v1/articles/${encodeURIComponent(article)}/sales-text`,
    { headers, signal },
    decodeSalesText,
  );

export async function saveSalesText(
  article: { id: string; revision: number },
  text: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<
  | { kind: 'ok'; value: SalesText }
  | { kind: OwnerFailure<Awaited<ReturnType<typeof ownerWrite>>> }
> {
  return ownerWrite(
    `/v1/articles/${encodeURIComponent(article.id)}/sales-text`,
    {
      expected_revision: article.revision,
      text: canonicalText(text) || null,
    },
    { headers, signal, method: 'PUT' },
    decodeSalesText,
  );
}

export interface UsedText {
  text: string;
  /** The customer, else the subject of a quotation without one. */
  party: string;
  usedAt: string;
  number: string | null;
}

/** The texts lines of this article had last, newest first. */
export const readUsedTexts = (
  sku: string,
  headers: Record<string, string>,
  signal: AbortSignal,
) =>
  ownerRead(
    `/v1/sales/quotation-line-texts?${new URLSearchParams({ sku })}`,
    { headers, signal },
    (body): UsedText[] | null => {
      if (!object(body) || !Array.isArray(body['items'])) return null;
      const items: UsedText[] = [];
      for (const item of body['items']) {
        const text = object(item) ? documentText(item['text']) : 'invalid';
        if (
          !object(item) ||
          text === null ||
          text === 'invalid' ||
          typeof item['used_at'] !== 'string'
        )
          return null;
        items.push({
          text,
          party: [item['customer'], item['subject'], ''].find(
            (name) => typeof name === 'string',
          ) as string,
          usedAt: item['used_at'],
          number:
            typeof item['quotation_number'] === 'string'
              ? item['quotation_number']
              : null,
        });
      }
      return items;
    },
  );
