// Tags as the services keep them; shared by the API clients.

export const maxTags = 20;

/** The tag as the services keep it, or null when they would refuse it. */
export function normalizeTag(value: string): string | null {
  if (/\p{Cc}/u.test(value)) return null;
  const tag = value.trim().replace(/^#+/, '').trim().split(/\s+/).join(' ');
  return [...tag].length >= 1 && [...tag].length <= 40 && !/[,#]/.test(tag)
    ? tag
    : null;
}

export function sameTag(left: string, right: string) {
  return left.toLowerCase() === right.toLowerCase();
}

/** A search for "#Ersatzteil" asks for one tag instead of text. */
export function tagQuery(text: string): string | null {
  const value = text.trim();
  return value.startsWith('#') ? normalizeTag(value) : null;
}

/** The record's tags from a read model; a service without tags sends none. */
export function decodeTags(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > maxTags) return [];
  const tags: string[] = [];
  for (const raw of value)
    if (typeof raw === 'string' && normalizeTag(raw) === raw) tags.push(raw);
  return tags;
}
