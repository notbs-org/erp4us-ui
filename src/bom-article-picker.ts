import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import type { Article } from './article-api';
import { readBomArticle } from './bom-authoring-api';
import type { BomOwner, BomResult } from './bom-explorer-api';
import { validSku } from './bom-pin';
import { Lookup, type LookupHit, type LookupSearch } from './lookup';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { suggestArticles } from './sales-quotation-api';
import { Feedback } from './ui';

// An Article chosen while typing, by its exact number or, with `byName`, also
// by part of its name: the output of a new
// BOM, a BOM component, or the Article a document links to.
@Component({
  selector: 'nabs-bom-article-picker',
  imports: [Feedback, HlmLabelImports, Lookup],
  template: `
    <label hlmLabel class="mb-1.5 block" [for]="fieldId()">{{
      t()('bomChooseArticle')
    }}</label>
    <nabs-lookup
      [inputId]="fieldId()"
      [mono]="true"
      [placeholder]="t()(byName() ? 'bomFindArticleName' : 'bomFindArticle')"
      [search]="byName() ? suggest : find"
      [empty]="t()('articleSearchEmpty')"
      [value]="shown()"
      [disabled]="disabled()"
      (valueChange)="choose($event)"
      (edited)="clear()"
    />
    @if (failure(); as message) {
      <nabs-feedback tone="error" [message]="t()(message)" />
    }
  `,
})
export class BomArticlePicker {
  readonly fieldId = input.required<string>();
  readonly connect = input.required<(signal: AbortSignal) => BomOwner>();
  // Another owner context may read the Article with its own messages.
  readonly read =
    input<(owner: BomOwner, sku: string) => Promise<BomResult<Article>>>(
      readBomArticle,
    );
  readonly byName = input(false);
  /** The article the field shows, for example the line being edited. */
  readonly article = input<{ sku: string; name: string } | null>(null);
  readonly disabled = input(false);
  readonly selected = output<Article | null>();
  protected readonly t = inject(Preferences).t;
  protected readonly failure = signal<Message | null>(null);
  private request?: AbortController;
  protected readonly shown = computed<LookupHit<Article> | null>(() => {
    const article = this.article();
    return article
      ? {
          key: article.sku,
          label: article.sku,
          detail: article.name,
          value: article as Article,
        }
      : null;
  });

  protected readonly suggest: LookupSearch<Article> = async (text, signal) => {
    const owner = this.connect()(signal);
    if (!owner.current()) return [];
    const found = await suggestArticles(text, owner.headers, signal);
    if (!owner.current()) return [];
    if (found.kind !== 'found')
      return {
        note: this.t()(found.kind === 'denied' ? 'bomDenied' : 'unavailable'),
      };
    // The choice is read again by its exact number before it is used.
    return found.articles.map((article) => ({
      key: article.sku,
      label: article.sku,
      detail: article.name,
      value: article as Article,
    }));
  };

  protected readonly find: LookupSearch<Article> = async (text, signal) => {
    const sku = text.trim();
    if (!validSku(sku)) return { note: this.t()('bomSkuInvalid') };
    const owner = this.connect()(signal);
    if (!owner.current()) return [];
    const result = await this.read()(owner, sku);
    if (!owner.current()) return [];
    if (!('value' in result)) return { note: this.t()(result.message) };
    const article = result.value;
    return [
      {
        key: article.sku,
        label: article.sku,
        detail: article.name,
        value: article,
      },
    ];
  };

  protected clear() {
    this.request?.abort();
    this.failure.set(null);
    this.selected.emit(null);
  }

  protected async choose(hit: LookupHit<Article> | null) {
    if (this.disabled()) return;
    this.request?.abort();
    this.failure.set(null);
    // A cleared choice is passed on too, so nobody keeps the old Article.
    if (!hit || !this.byName()) return this.selected.emit(hit?.value ?? null);
    const request = new AbortController();
    this.request = request;
    const owner = this.connect()(request.signal);
    if (!owner.current()) return;
    const result = await this.read()(owner, hit.value.sku);
    if (request.signal.aborted || !owner.current()) return;
    if ('value' in result) this.selected.emit(result.value);
    else {
      this.failure.set(result.message);
      this.selected.emit(null);
    }
  }
}
