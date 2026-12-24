import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArticleApi, type Article } from './article-api';
import type { ArticleQuery } from './article-query';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';

@Component({
  selector: 'nabs-article-search-evidence',
  imports: [RouterLink],
  template: `
    @if (matches().length) {
      <ul class="result-links">
        @for (article of matches(); track article.id) {
          <li>
            <a [routerLink]="['/products', article.id]" [queryParams]="scope()">
              {{ article.sku }} — {{ article.name }}
            </a>
          </li>
        }
      </ul>
    }
    @if (hasMore()) {
      <p>{{ t()('articleSearchMore') }}</p>
    }
    @if (filter(); as query) {
      <dl class="entity-details">
        <dt>{{ t()('articleSearchFilter') }}</dt>
        <dd>{{ t()(query.kind === 'sku' ? 'sku' : 'name') }}</dd>
        <dt>{{ t()('articleSearchValue') }}</dt>
        <dd>{{ query.value }}</dd>
        <dt>{{ t()('articleSearchScope') }}</dt>
        <dd>{{ scopeLabel() }}</dd>
      </dl>
    }
  `,
  styles: `
    .result-links {
      padding-inline-start: var(--space-4);
      font-weight: 600;
      overflow-wrap: anywhere;
    }

    .entity-details {
      overflow-wrap: anywhere;
    }
  `,
})
export class ArticleSearchEvidence {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  readonly matches = input.required<readonly Article[]>();
  readonly hasMore = input.required<boolean>();
  readonly filter = input.required<ArticleQuery | null>();
  readonly scopeLabel = input.required<string>();
  protected readonly scope = computed(() => recordScopeQuery(this.api.grant()));
}
