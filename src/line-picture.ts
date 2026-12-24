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
import type { ArticleKind } from './article-commercial-api';
import { ArticleKindIcon } from './article-kind';
import { articleImageRead } from './article-management-api';
import { ArticlePicture } from './article-picture';

interface Found {
  article: string;
  /** Null without a picture; the symbol of its kind stands there instead. */
  image: { id: string; alt: string } | null;
  kind: ArticleKind | null;
}

/** The primary picture of each SKU, read once per company and organization
 * from the article catalog: a document with ten lines of one article asks
 * once. A failed read is not kept, so the next page asks again. */
@Injectable({ providedIn: 'root' })
export class LinePictures {
  private readonly api = inject(ArticleApi);
  private readonly found = new Map<string, Promise<Found | null>>();

  read(sku: string): Promise<Found | null> {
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
  ): Promise<Found | null> {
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
    return article
      ? {
          article: article.id,
          image: article.picture ?? null,
          kind: article.kind ?? null,
        }
      : null;
  }
}

/** A small picture of a document line's article, or the symbol of its kind. */
@Component({
  selector: 'nabs-line-picture',
  imports: [ArticleKindIcon, ArticlePicture],
  host: { style: 'display: contents' },
  template: `@if (picture(); as found) {
    @if (pictures() && found.image; as image) {
      <nabs-article-picture
        [articleId]="found.article"
        [imageId]="image.id"
        [alt]="image.alt"
        [label]="sku()"
      />
    } @else if (found.kind) {
      <span class="inline-grid size-10 flex-none place-items-center">
        <nabs-article-kind
          [kind]="found.kind"
          style="--action-icon-size: 1.5rem"
        />
      </span>
    }
  }`,
})
export class LinePicture {
  readonly sku = input.required<string>();
  private readonly api = inject(ArticleApi);
  private readonly lines = inject(LinePictures);
  protected readonly picture = signal<Found | null>(null);
  private readonly has = (permission: string) =>
    !!this.api.grant()?.permissions.includes(permission);
  protected readonly pictures = computed(() => this.has(articleImageRead));
  private readonly allowed = computed(() =>
    this.has('master-data.article.read'),
  );

  constructor() {
    effect((onCleanup) => {
      const sku = this.sku();
      this.api.scopedContext();
      this.picture.set(null);
      // A free line is no article.
      if (!sku || !this.allowed() || !this.api.credentialStillCurrent()) return;
      let current = true;
      onCleanup(() => (current = false));
      this.lines.read(sku).then(
        (found) => current && this.picture.set(found),
        () => undefined,
      );
    });
  }
}
