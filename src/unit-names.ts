import { inject, signal } from '@angular/core';
import { ArticleApi } from './article-api';
import { readPartner } from './partner-api';

type Row = { customerId: string | null; articleId: string | null };

/** Customer and article names of delivered products, from Master Data. */
export class UnitNames {
  private readonly api = inject(ArticleApi);
  readonly customers = signal<ReadonlyMap<string, string>>(new Map());
  private readonly articles = signal<ReadonlyMap<string, string>>(new Map());

  articleText(row: { articleId: string | null; sku: string }) {
    const name = row.articleId && this.articles().get(row.articleId);
    return name ? `${row.sku} · ${name}` : row.sku;
  }

  async read(rows: readonly Row[], signal: AbortSignal) {
    const headers = this.api.requestHeaders();
    const fresh = (
      ids: (string | null)[],
      known: ReadonlyMap<string, string>,
    ) => [...new Set(ids.filter((id): id is string => !!id && !known.has(id)))];
    const add = (
      names: typeof this.customers,
      id: string,
      name: string | undefined,
    ) => {
      if (name && !signal.aborted)
        names.update((known) => new Map(known).set(id, name));
    };
    await Promise.all([
      ...(this.api.canReadPartners()
        ? fresh(
            rows.map((row) => row.customerId),
            this.customers(),
          )
        : []
      ).map(async (id) => {
        const read = await readPartner(headers, signal, id);
        if (read.kind === 'ready') add(this.customers, id, read.partner.name);
      }),
      ...(this.api.canSearchArticles()
        ? fresh(
            rows.map((row) => row.articleId),
            this.articles(),
          )
        : []
      ).map(async (id) => {
        const read = await this.api.get(id, signal);
        if ('article' in read) add(this.articles, id, read.article.name);
      }),
    ]);
  }
}
