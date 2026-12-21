import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Pictures of a few NovaMotion articles: drawn sketches from the core repo's
// demo seed (tools/seed/draw_images.py), read-only in the sandbox.
const pictures = {
  'NM-MOTOR-24': 'part-motor',
  'NM-MOTOR-48': 'part-servo',
  'NM-SENSOR': 'part-sensor',
  'NM-PACKER': 'machine-02',
  'NM-DRIVE': 'part-drive',
  'NM-GEARBOX': 'part-gearbox',
  'NM-BEARING': 'part-bearing',
  'NM-VALVE': 'part-valve',
};
const bytes = new Map(
  Object.values(pictures).map((name) => [
    name,
    // From the repository root: the sandbox and the tests both run there.
    readFileSync(resolve('scripts/mock/article-images', `${name}.png`)),
  ]),
);
const imageId = (articleId) => `aaaaaaaa${articleId.slice(8)}`;

/** The article's one image, as the image list and catalog describe it. */
function image(article) {
  const name = pictures[article.sku];
  if (!name) return null;
  const data = bytes.get(name);
  const id = imageId(article.id);
  const content = `/v1/articles/${article.id}/images/${id}/content`;
  return {
    id,
    data,
    item: {
      id,
      position: 0,
      is_primary: true,
      alt_text: article.name,
      content_type: 'image/png',
      size_bytes: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
      width: 400,
      height: 300,
      uploaded_by: '77ced91e-b988-4121-a4ed-f77055df87f5',
      uploaded_at: '2026-11-02T08:00:00Z',
      content_url: content,
      thumbnail: {
        url: `/v1/articles/${article.id}/images/${id}/thumbnail`,
        content_type: 'image/png',
        width: 256,
        height: 192,
      },
    },
  };
}

/** `primary_image` of an article catalog row. */
export function primaryImage(article) {
  const found = image(article);
  if (!found) return null;
  const { id, alt_text, width, height, content_url, thumbnail } = found.item;
  return { id, alt_text, width, height, content_url, thumbnail };
}

export const articleImagesPath =
  /^\/v1\/articles\/([a-f0-9-]{36})\/images(?:\/([a-f0-9-]{36})\/(content|thumbnail))?$/;

/** GET of the image list or one image's bytes; null when not found. */
export function articleImages(article, match) {
  const found = image(article);
  if (!match[2])
    return {
      json: {
        article_id: article.id,
        images_revision: found ? 1 : 0,
        primary_image_id: found?.id ?? null,
        items: found ? [found.item] : [],
        storage: {
          configured: true,
          max_image_bytes: 5 * 1024 * 1024,
          max_images_per_article: 12,
          accepted_content_types: ['image/png', 'image/jpeg', 'image/webp'],
        },
      },
    };
  return found?.id === match[2] ? { png: found.data } : null;
}
