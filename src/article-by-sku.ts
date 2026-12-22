import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { readBomArticle } from './bom-authoring-api';
import { ArticleApi } from './article-api';
import { validSku } from './bom-pin';
import { bomTrail, bomTrailState } from './bom-trail';
import type { Message } from './messages';
import { Preferences } from './preferences';
import {
  recordLinkScope,
  recordReturnTarget,
  recordScopeQuery,
  recordScopeStatus,
} from './record-links';
import { Feedback, PageHeading } from './ui';

/** Orders, stock and bills of materials name an article by its number; this
 * address finds the article and opens its page. */
@Component({
  imports: [Feedback, PageHeading, RouterLink],
  template: `
    <nabs-page-heading
      [title]="t()('bomOpenArticle')"
      [subtitle]="sku() ?? undefined"
    />
    <nabs-feedback [message]="t()(error() ?? message())" />
    @if (error() === 'bomExplorerSignIn') {
      <a routerLink="/local-access" [queryParams]="returnQuery()">{{
        t()('access')
      }}</a>
    }
  `,
})
export class ArticleBySku {
  private readonly api = inject(ArticleApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly t = inject(Preferences).t;
  private readonly path = toSignal(this.route.paramMap, { requireSync: true });
  private readonly query = toSignal(this.route.queryParamMap, {
    requireSync: true,
  });
  protected readonly sku = computed(() => this.path().get('sku'));
  private readonly scope = computed(() => {
    const params = this.query();
    return validSku(this.sku()) && params.keys.length === 2
      ? (recordLinkScope(params) ?? 'invalid')
      : 'invalid';
  });
  protected readonly error = computed((): Message | null => {
    if (this.scope() === 'invalid') return 'recordScopeDenied';
    if (!this.api.freshCredential()) return 'bomExplorerSignIn';
    return recordScopeStatus(
      this.scope(),
      this.api.grant(),
      this.api.grants(),
      'master-data.article.read',
    );
  });
  protected readonly returnQuery = computed(() => ({
    returnTo: recordReturnTarget(
      this.router.lastSuccessfulNavigation()?.finalUrl?.toString(),
    ),
  }));
  protected readonly message = signal<Message>('busy');
  private readonly trail = bomTrail();

  constructor() {
    effect((onCleanup) => {
      const sku = this.sku();
      const context = this.error() ? null : this.api.scopedContext();
      if (!validSku(sku) || !context) return;
      this.message.set('busy');
      const active = new AbortController();
      onCleanup(() => active.abort());
      const owner = {
        headers: this.api.requestHeaders(),
        signal: active.signal,
        current: () =>
          !active.signal.aborted &&
          context === this.api.scopedContext() &&
          this.api.credentialStillCurrent(),
      };
      void readBomArticle(owner, sku).then((result) => {
        if (!owner.current() || sku !== this.sku()) return;
        if ('value' in result) {
          void this.router.navigate(['/products', result.value.id], {
            queryParams: recordScopeQuery(this.api.grant()),
            fragment: this.route.snapshot.fragment ?? undefined,
            state: bomTrailState(this.trail()),
            replaceUrl: true,
          });
        } else {
          this.message.set(result.message);
        }
      });
    });
  }
}
