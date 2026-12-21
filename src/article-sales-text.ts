import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { ArticleApi, type Article } from './article-api';
import { articleCommercialWrite } from './article-commercial-api';
import { readSalesText, saveSalesText } from './document-text-api';
import { DocumentTextEditor } from './document-text-editor';
import { canonicalText, textProblem } from './document-text';
import { FormattedText } from './formatted-text';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback, Section } from './ui';

const failures = {
  denied: 'articleSalesTextDenied',
  missing: 'missing',
  conflict: 'articleCommercialConflict',
  invalid: 'articleSalesTextInvalid',
  unknown: 'unavailable',
} as const satisfies Record<string, Message>;

/** The Article's sales text: the template a quotation line's text can start
 * from. Quotations keep their own copy. */
@Component({
  selector: 'nabs-article-sales-text',
  imports: [
    ActionIcon,
    DocumentTextEditor,
    Feedback,
    FormattedText,
    HlmButtonImports,
    Section,
  ],
  template: `
    @if (state() === 'ready') {
      <nabs-section id="article-sales-text" [title]="t()('articleSalesText')">
        <p>{{ t()('articleSalesTextIntro') }}</p>
        @if (editing()) {
          <form
            class="mt-3 grid gap-4"
            (submit)="$event.preventDefault(); save()"
          >
            <nabs-document-text-editor
              inputId="article-sales-text-input"
              label="articleSalesText"
              [control]="control"
              [removable]="false"
            />
            <div class="flex flex-wrap gap-2">
              <button hlmBtn type="submit" [disabled]="busy()">
                <nabs-action-icon action="save" />
                {{ t()('save') }}
              </button>
              <button
                hlmBtn
                variant="outline"
                type="button"
                [disabled]="busy()"
                (click)="cancel()"
              >
                <nabs-action-icon action="cancel" />
                {{ t()('cancel') }}
              </button>
            </div>
          </form>
        } @else {
          @if (text(); as saved) {
            <nabs-formatted-text class="mt-3" [text]="saved" />
          } @else {
            <p class="mt-3 text-muted-foreground">
              {{ t()('articleSalesTextNone') }}
            </p>
          }
          @if (canWrite()) {
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="mt-4"
              (click)="edit()"
            >
              <nabs-action-icon [action]="text() ? 'edit' : 'create'" />
              {{ t()(text() ? 'articleSalesTextEdit' : 'documentTextAdd') }}
            </button>
          }
        }
        @if (message(); as notice) {
          <nabs-feedback
            class="mt-3 block"
            [tone]="notice === 'articleSalesTextSaved' ? 'neutral' : 'error'"
            [message]="t()(notice)"
          />
        }
      </nabs-section>
    }
  `,
})
export class ArticleSalesText {
  readonly article = input.required<Article>();
  readonly refreshedArticle = output<Article>();
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  // Without an answer the section stays away: the article reads fine alone.
  protected readonly state = signal<'loading' | 'ready'>('loading');
  protected readonly text = signal<string | null>(null);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  protected readonly control = new FormControl('', { nonNullable: true });
  protected readonly canWrite = computed(
    () =>
      this.api.freshCredential() &&
      (this.api.grant()?.permissions.includes(articleCommercialWrite) ?? false),
  );
  private readonly id = computed(() => this.article().id.toLowerCase());
  private lifetime = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
    effect(() => {
      const id = this.id();
      this.api.scopedContext();
      untracked(() => void this.load(id));
    });
  }

  private async load(id: string) {
    this.lifetime.abort();
    this.lifetime = new AbortController();
    const { signal } = this.lifetime;
    this.state.set('loading');
    this.editing.set(false);
    this.busy.set(false);
    this.message.set(null);
    const read = await readSalesText(id, this.api.requestHeaders(), signal);
    if (signal.aborted || read.kind !== 'ok') return;
    this.text.set(read.value.text);
    this.state.set('ready');
  }

  protected edit() {
    this.control.setValue(this.text() ?? '');
    this.message.set(null);
    this.editing.set(true);
  }

  protected cancel() {
    this.message.set(null);
    this.editing.set(false);
  }

  protected async save() {
    if (this.busy() || !this.canWrite() || !this.api.credentialStillCurrent())
      return;
    const text = canonicalText(this.control.value);
    if (textProblem(text)) {
      this.message.set('articleSalesTextInvalid');
      return;
    }
    const { signal } = this.lifetime;
    const article = this.article();
    this.busy.set(true);
    this.message.set(null);
    const saved = await saveSalesText(
      article,
      text,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (saved.kind !== 'ok') {
      this.message.set(failures[saved.kind]);
      return;
    }
    this.text.set(saved.value.text);
    this.editing.set(false);
    this.message.set('articleSalesTextSaved');
    this.refreshedArticle.emit({ ...article, revision: saved.value.revision });
  }
}
