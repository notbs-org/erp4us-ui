import { Component, inject, input, output } from '@angular/core';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import type { Article } from './article-api';
import { readBomArticle } from './bom-authoring-api';
import type { BomOwner, BomResult } from './bom-explorer-api';
import { validSku } from './bom-pin';
import { Lookup, type LookupHit, type LookupSearch } from './lookup';
import { Preferences } from './preferences';

// An Article by its exact number, chosen while typing: the output of a new
// BOM, a BOM component, or the Article a document links to.
@Component({
  selector: 'nabs-bom-article-picker',
  imports: [HlmLabelImports, Lookup],
  template: `
    <label hlmLabel class="mb-1.5 block" [for]="fieldId()">{{
      t()('bomChooseArticle')
    }}</label>
    <nabs-lookup
      [inputId]="fieldId()"
      [mono]="true"
      [placeholder]="t()('bomFindArticle')"
      [search]="find"
      [disabled]="disabled()"
      (valueChange)="choose($event)"
      (edited)="selected.emit(null)"
    />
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
  readonly disabled = input(false);
  readonly selected = output<Article | null>();
  protected readonly t = inject(Preferences).t;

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
        key: article.id,
        label: article.sku,
        detail: article.name,
        value: article,
      },
    ];
  };

  protected choose(hit: LookupHit<Article> | null) {
    // A cleared choice is passed on too, so nobody keeps the old Article.
    if (!this.disabled()) this.selected.emit(hit?.value ?? null);
  }
}
