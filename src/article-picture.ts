import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { ArticleApi } from './article-api';
import {
  articleImageRead,
  readArticleThumbnail,
} from './article-management-api';

/** The primary picture of an article as a small thumbnail: in catalog rows
 * and next to the article's key facts. Shows nothing when there is no picture
 * or it cannot be read; the gallery explains why. */
@Component({
  selector: 'nabs-article-picture',
  host: {
    '[class]': "'picture ' + size()",
    '[hidden]': '!url() && size() === "header"',
  },
  template: `@if (url(); as src) {
    <img [src]="src" [alt]="alt() || label()" (error)="url.set(null)" />
  }`,
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      flex: none;
      overflow: hidden;
      border-radius: var(--radius-md, 6px);
      background: var(--nav);
    }
    :host([hidden]) {
      display: none;
    }
    :host(.row) {
      inline-size: 2.5rem;
      block-size: 2.5rem;
    }
    :host(.header) {
      inline-size: 6.5rem;
      block-size: 100%;
      min-block-size: 4rem;
      border: var(--border-width, 1px) solid var(--edge);
    }
    img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: contain;
    }
  `,
})
export class ArticlePicture {
  readonly articleId = input.required<string>();
  readonly imageId = input.required<string | null>();
  readonly alt = input('');
  readonly label = input('');
  readonly size = input<'row' | 'header'>('row');
  private readonly api = inject(ArticleApi);
  protected readonly url = signal<string | null>(null);
  private readonly source = computed(() => ({
    article: this.articleId(),
    image: this.imageId(),
    context: this.api.scopedContext(),
    allowed: !!this.api.grant()?.permissions.includes(articleImageRead),
  }));

  constructor() {
    effect((onCleanup) => {
      const { article, image, allowed } = this.source();
      this.url.set(null);
      if (!allowed || image === null || !this.api.credentialStillCurrent())
        return;
      const controller = new AbortController();
      let url: string | undefined;
      onCleanup(() => {
        controller.abort();
        if (url) URL.revokeObjectURL(url);
      });
      void readArticleThumbnail(
        article,
        image,
        this.api.requestHeaders(),
        controller.signal,
      ).then((bytes) => {
        if (controller.signal.aborted || bytes.kind !== 'ready') return;
        url = URL.createObjectURL(bytes.value);
        this.url.set(url);
      });
    });
  }
}
