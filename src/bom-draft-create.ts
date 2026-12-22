import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmButton } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { blank, RequiredFields } from './required-fields';
import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink, type Params } from '@angular/router';
import type { Article } from './article-api';
import { BomArticlePicker } from './bom-article-picker';
import { createDraft } from './bom-authoring-api';
import { bomExplorerRoute, type BomOwner } from './bom-explorer-api';
import { validRevision, type RevisionPin } from './bom-pin';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';

@Component({
  selector: 'nabs-bom-draft-create',
  imports: [
    HlmLabel,
    HlmInput,
    HlmButton,
    RequiredFields,
    ActionIcon,
    BomArticlePicker,
    Feedback,
    RouterLink,
    ReactiveFormsModule,
  ],
  template: `
    @if (source(); as pin) {
      <p>{{ t()('bomBasedOn') }}: {{ pin.sku }}/{{ pin.revision }}</p>
    } @else {
      <nabs-bom-article-picker
        fieldId="draft-output"
        [byName]="true"
        [article]="article()"
        [connect]="connect()"
        [disabled]="busy()"
        (selected)="article.set($event)"
      />
      @if (article(); as output) {
        <p>{{ output.sku }} · {{ output.name }}</p>
      }
    }
    <form class="stack" (submit)="$event.preventDefault(); save()">
      <div class="field">
        <label hlmLabel for="new-draft-revision">{{
          t()('bomNewDraftRevision')
        }}</label>
        <input
          hlmInput
          id="new-draft-revision"
          [formControl]="revision"
          maxlength="32"
          (input)="attempt.set(null)"
          required
        />
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button
          hlmBtn
          type="submit"
          [disabled]="busy() || !!attempt() || (!source() && !article())"
        >
          <nabs-action-icon action="create" />
          {{ t()('bomCreateDraft') }}
        </button>
      </div>
    </form>
    @if (notice(); as message) {
      <nabs-feedback [message]="t()(message)" />
    }
    @if (attempt(); as pin) {
      <a [routerLink]="[base, pin.sku, pin.revision]" [queryParams]="scope()"
        >{{ t()('bomReadAgain') }} · {{ pin.sku }}/{{ pin.revision }}</a
      >
    }
  `,
  styleUrl: './record-new.css',
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
      max-inline-size: 42rem;
    }
  `,
})
export class BomDraftCreate {
  readonly source = input<RevisionPin>();
  readonly connect = input.required<(signal: AbortSignal) => BomOwner>();
  readonly scope = input<Params>();
  private readonly router = inject(Router);
  protected readonly t = inject(Preferences).t;
  protected readonly base = bomExplorerRoute;
  protected readonly article = signal<Article | null>(null);
  protected readonly revision = new FormControl('', { nonNullable: true });
  protected readonly busy = signal(false);
  protected readonly notice = signal<Message | null>(null);
  protected readonly attempt = signal<RevisionPin | null>(null);
  private readonly active = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.active.abort());
  }

  protected async save() {
    if (this.busy() || this.attempt()) return;
    const source = this.source();
    const sku = source?.sku ?? this.article()?.sku;
    const revision = this.revision.value;
    // An empty required field is marked and counted by the form.
    if (sku && blank(revision)) {
      this.notice.set(null);
      return;
    }
    if (!sku || !validRevision(revision)) {
      this.notice.set('bomInvalidNewDraft');
      return;
    }
    const owner = this.connect()(this.active.signal);
    if (!owner.current()) return;
    this.busy.set(true);
    this.notice.set('busy');
    const pin = { sku, revision };
    const result = await createDraft(owner, pin, source?.revision);
    if (!owner.current()) return;
    this.busy.set(false);
    if ('value' in result) {
      await this.router.navigate([this.base, sku, revision], {
        queryParams: this.scope(),
      });
    } else {
      if (result.message === 'bomUnknown' || result.code === 'pin_exists')
        this.attempt.set(pin);
      this.notice.set(
        result.code === 'pin_exists' ? 'bomDuplicate' : result.message,
      );
    }
  }
}
