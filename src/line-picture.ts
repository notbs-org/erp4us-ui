import {
  Component,
  computed,
  effect,
  inject,
  Injectable,
  input,
  signal,
} from '@angular/core';
import { ArticleApi } from './article-api';
import { readPimCatalog } from './article-catalog-api';
import { articleImageRead } from './article-management-api';
import { ArticlePicture } from './article-picture';

type Found = { article: string; image: string; alt: string } | null;

/** The primary picture of each SKU, read once per company and organization
 * from the article catalog: a document with ten lines of one article asks
 * once. A failed read is not kept, so the next page asks again. */
@Injectable({ providedIn: 'root' })
export class LinePictures {
  private readonly api = inject(ArticleApi);
  private readonly found = new Map<string, Promise<Found>>();

  read(sku: string): Promise<Found> {
    const headers = this.api.requestHeaders();
    const key = [
      headers['X-Nabs-Tenant'],
      headers['X-Nabs-Organization'],
      sku,
    ].join(' ');
    let read = this.found.get(key);
    if (!read) {
      read = this.lookup(sku, headers);
      this.found.set(key, read);
      void read.catch(() => this.found.delete(key));
    }
    return read;
  }

  private async lookup(
    sku: string,
    headers: Record<string, string>,
  ): Promise<Found> {
    const read = await readPimCatalog(
      sku,
      {},
      null,
      'relevance',
      headers,
      AbortSignal.timeout(10000),
      undefined,
      5,
    );
    if ('error' in read) throw new Error(read.error);
    const article = read.page.items.find((item) => item.sku === sku);
    return article?.picture
      ? {
          article: article.id,
          image: article.picture.id,
          alt: article.picture.alt,
        }
      : null;
  }
}

/** A small picture of a document line's article, when it has one. */
@Component({
  selector: 'nabs-line-picture',
  imports: [ArticlePicture],
  host: { style: 'display: contents' },
  template: `@if (picture(); as found) {
    <nabs-article-picture
      [articleId]="found.article"
      [imageId]="found.image"
      [alt]="found.alt"
      [label]="sku()"
    />
  }`,
})
export class LinePicture {
  readonly sku = input.required<string>();
  private readonly api = inject(ArticleApi);
  private readonly pictures = inject(LinePictures);
  protected readonly picture = signal<Found>(null);
  private readonly allowed = computed(() => {
    const permissions = this.api.grant()?.permissions ?? [];
    return (
      permissions.includes(articleImageRead) &&
      permissions.includes('master-data.article.read')
    );
  });

  constructor() {
    effect((onCleanup) => {
      const sku = this.sku();
      this.api.scopedContext();
      this.picture.set(null);
      // A free line is no article.
      if (!sku || !this.allowed() || !this.api.credentialStillCurrent()) return;
      let current = true;
      onCleanup(() => (current = false));
      this.pictures.read(sku).then(
        (found) => current && this.picture.set(found),
        () => undefined,
      );
    });
  }
}
