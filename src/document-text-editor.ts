import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import {
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { type FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  LucideBold,
  LucideItalic,
  LucideList,
  LucideListOrdered,
} from '@lucide/angular';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { startWith, switchMap } from 'rxjs';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import { readSalesText, readUsedTexts } from './document-text-api';
import {
  canonicalText,
  maxTextLength,
  textBlocks,
  textProblem,
} from './document-text';
import { FormattedText } from './formatted-text';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { findSellableArticle } from './sales-quotation-api';
import { Values } from './values';

const problems = {
  tooLong: 'documentTextTooLong',
  html: 'documentTextHtml',
  link: 'documentTextLink',
  control: 'documentTextControl',
} as const satisfies Record<string, Message>;

interface Suggestion {
  text: string;
  start: string;
  source: string;
}

/** Writes a formatted text for a document line or an article: a text area
 * with a small format bar, a preview, and for a line the article's template
 * and the texts used last. */
@Component({
  selector: 'nabs-document-text-editor',
  imports: [
    HlmTooltip,
    ActionIcon,
    FormattedText,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmLabelImports,
    HlmTextarea,
    LucideBold,
    LucideItalic,
    LucideList,
    LucideListOrdered,
    ReactiveFormsModule,
  ],
  host: { class: 'block min-w-0' },
  template: `
    @if (!shown()) {
      <button
        hlmBtn
        size="sm"
        variant="ghost"
        type="button"
        [disabled]="control().disabled"
        [attr.aria-label]="t()('documentTextAdd') + suffix()"
        (click)="show()"
      >
        <nabs-action-icon action="create" />
        {{ t()('documentTextAdd') }}
      </button>
    } @else {
      <div class="grid gap-2">
        <div class="flex flex-wrap items-center gap-x-1 gap-y-2">
          <label hlmLabel class="me-auto" [for]="inputId()">{{
            t()(label())
          }}</label>
          <div
            role="toolbar"
            class="flex flex-wrap items-center gap-1"
            [attr.aria-label]="t()('documentTextFormat')"
          >
            <button
              hlmBtn
              size="icon-sm"
              variant="ghost"
              type="button"
              [disabled]="control().disabled"
              [attr.aria-label]="t()('documentTextBold')"
              [hlmTooltip]="t()('documentTextBold')"
              (click)="wrap('**')"
            >
              <svg lucideBold aria-hidden="true"></svg>
            </button>
            <button
              hlmBtn
              size="icon-sm"
              variant="ghost"
              type="button"
              [disabled]="control().disabled"
              [attr.aria-label]="t()('documentTextItalic')"
              [hlmTooltip]="t()('documentTextItalic')"
              (click)="wrap('*')"
            >
              <svg lucideItalic aria-hidden="true"></svg>
            </button>
            <button
              hlmBtn
              size="icon-sm"
              variant="ghost"
              type="button"
              [disabled]="control().disabled"
              [attr.aria-label]="t()('documentTextBullets')"
              [hlmTooltip]="t()('documentTextBullets')"
              (click)="list('bullets')"
            >
              <svg lucideList aria-hidden="true"></svg>
            </button>
            <button
              hlmBtn
              size="icon-sm"
              variant="ghost"
              type="button"
              [disabled]="control().disabled"
              [attr.aria-label]="t()('documentTextNumbers')"
              [hlmTooltip]="t()('documentTextNumbers')"
              (click)="list('numbers')"
            >
              <svg lucideListOrdered aria-hidden="true"></svg>
            </button>
          </div>
          @if (suggestions().length) {
            <button
              hlmBtn
              size="sm"
              variant="outline"
              type="button"
              align="end"
              [disabled]="control().disabled"
              [hlmDropdownMenuTrigger]="texts"
            >
              <nabs-action-icon action="copy" />
              {{ t()('documentTextUse') }}
            </button>
            <ng-template #texts>
              <div
                hlmDropdownMenu
                class="w-96 max-w-[calc(100vw-1rem)] min-w-0"
              >
                @for (item of suggestions(); track $index) {
                  <button
                    hlmDropdownMenuItem
                    type="button"
                    class="grid gap-0.5"
                    (click)="use(item.text)"
                  >
                    <span class="line-clamp-2 text-start">{{
                      item.start
                    }}</span>
                    <span class="text-start text-xs text-muted-foreground">{{
                      item.source
                    }}</span>
                  </button>
                }
              </div>
            </ng-template>
          }
          @if (removable()) {
            <button
              hlmBtn
              size="icon-sm"
              variant="ghost"
              type="button"
              [disabled]="control().disabled"
              [attr.aria-label]="t()('documentTextRemove') + suffix()"
              [hlmTooltip]="t()('documentTextRemove')"
              (click)="remove()"
            >
              <nabs-action-icon action="delete" />
            </button>
          }
        </div>
        <textarea
          #area
          hlmTextarea
          class="min-h-20"
          rows="3"
          [id]="inputId()"
          [formControl]="control()"
          [aria-describedby]="inputId() + '-note'"
          [attr.aria-invalid]="problem() ? 'true' : null"
          (keydown)="shortcut($event)"
        ></textarea>
        <small
          class="text-sm"
          [class.text-destructive]="problem()"
          [class.text-muted-foreground]="!problem()"
          [id]="inputId() + '-note'"
        >
          @if (problem(); as message) {
            {{ t()(message) }}
          } @else {
            {{ t()('documentTextHelp') }}
          }
          @if (length() > limit * 0.8) {
            {{ length() }} / {{ limit }}
          }
        </small>
        @if (formatted()) {
          <section
            class="rounded-md border bg-muted/40 px-3 py-2"
            [attr.aria-label]="t()('documentTextPreview')"
          >
            <p class="mt-0 mb-1 text-xs font-medium text-muted-foreground">
              {{ t()('documentTextPreview') }}
            </p>
            <nabs-formatted-text [text]="value()" />
          </section>
        }
      </div>
    }
  `,
})
export class DocumentTextEditor {
  readonly control = input.required<FormControl<string>>();
  readonly inputId = input.required<string>();
  readonly label = input<Message>('documentText');
  /** The article whose template and last texts are offered. */
  readonly sku = input<string | null>(null);
  /** Added to button names where several editors are on one page. */
  readonly suffix = input('');
  /** Starts with a button and can be taken away again. */
  readonly removable = input(true);

  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  private readonly format = inject(Values).format;
  private readonly area = viewChild<ElementRef<HTMLTextAreaElement>>('area');
  private readonly opened = signal(false);
  protected readonly limit = maxTextLength;
  protected readonly value = toSignal(
    toObservable(this.control).pipe(
      switchMap((control) =>
        control.valueChanges.pipe(startWith(control.value)),
      ),
    ),
    { initialValue: '' },
  );
  protected readonly shown = computed(
    () => !this.removable() || this.opened() || !!this.value(),
  );
  protected readonly length = computed(
    () => [...canonicalText(this.value())].length,
  );
  protected readonly problem = computed(() => {
    const found = textProblem(this.value());
    return found ? problems[found] : null;
  });
  // The preview only helps once the text has marks.
  protected readonly formatted = computed(
    () =>
      !this.problem() &&
      textBlocks(this.value()).some(
        (block) =>
          block.kind !== 'paragraph' ||
          block.lines.flat().some((span) => span.bold || span.italic),
      ),
  );
  private readonly found = signal<{ sku: string; items: Suggestion[] } | null>(
    null,
  );
  protected readonly suggestions = computed(() => {
    const found = this.found();
    return found && found.sku === this.sku() ? found.items : [];
  });
  private readonly lifetime = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  protected show() {
    this.opened.set(true);
    void this.suggest();
    setTimeout(() => this.area()?.nativeElement.focus());
  }

  protected remove() {
    this.control().setValue('');
    this.control().markAsDirty();
    this.opened.set(false);
  }

  /** Reads what the line could start from; without it the person types. */
  private async suggest() {
    const sku = this.sku();
    if (!sku || !this.api.credentialStillCurrent()) return;
    const headers = this.api.requestHeaders();
    const { signal } = this.lifetime;
    const template = async () => {
      const found = await findSellableArticle(sku, headers, signal);
      if (found.kind !== 'found') return null;
      const read = await readSalesText(found.article.id, headers, signal);
      return read.kind === 'ok' ? read.value.text : null;
    };
    const [own, used] = await Promise.all([
      template(),
      readUsedTexts(sku, headers, signal),
    ]);
    if (signal.aborted) return;
    const start = (text: string) =>
      textBlocks(text)
        .flatMap((block) =>
          block.kind === 'paragraph' ? block.lines : block.items,
        )
        .map((line) => line.map((span) => span.text).join(''))
        .join(' ');
    const items: Suggestion[] = own
      ? [
          {
            text: own,
            start: start(own),
            source: this.t()('documentTextTemplate'),
          },
        ]
      : [];
    for (const item of used.kind === 'ok' ? used.value : [])
      if (item.text !== own)
        items.push({
          text: item.text,
          start: start(item.text),
          source: [
            item.number,
            item.party,
            this.format().date(item.usedAt.slice(0, 10)),
          ]
            .filter(Boolean)
            .join(' · '),
        });
    this.found.set({ sku, items });
  }

  protected use(text: string) {
    this.write(text, text.length, text.length);
    // The menu gives the focus back to its button when it closes.
    setTimeout(() => this.area()?.nativeElement.focus());
  }

  protected shortcut(event: KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const mark = { b: '**', i: '*' }[event.key.toLowerCase()];
    if (!mark) return;
    event.preventDefault();
    this.wrap(mark);
  }

  /** Puts the mark around the selection, or takes it away again. */
  protected wrap(mark: string) {
    const { text, from, to } = this.selection();
    const inside = text.slice(from, to);
    const before = text.slice(0, from);
    const after = text.slice(to);
    const marked = (value: string, end: boolean) => {
      const run = (end ? /\*+$/ : /^\*+/).exec(value)?.[0].length ?? 0;
      return mark.length === 2 ? run >= 2 : run % 2 === 1;
    };
    if (inside && marked(before, true) && marked(after, false)) {
      const start = from - mark.length;
      this.write(
        before.slice(0, start) + inside + after.slice(mark.length),
        start,
        start + inside.length,
      );
      return;
    }
    const content = inside || this.t()('documentTextSample');
    const start = from + mark.length;
    this.write(
      before + mark + content + mark + after,
      start,
      start + content.length,
    );
  }

  /** Makes the selected lines a list, or plain lines again. */
  protected list(kind: 'bullets' | 'numbers') {
    const { text, from, to } = this.selection();
    const start = text.lastIndexOf('\n', from - 1) + 1;
    const stop = text.indexOf('\n', to);
    const end = stop < 0 ? text.length : stop;
    const lines = text.slice(start, end).split('\n');
    const own = kind === 'bullets' ? /^\s*[-*] / : /^\s*\d{1,3}\. /;
    const all = lines.every((line) => own.test(line));
    const changed = lines
      .map((line, index) => {
        const plain = line.replace(/^\s*(?:[-*]|\d{1,3}\.) /, '');
        if (all) return plain;
        return (kind === 'bullets' ? '- ' : `${index + 1}. `) + plain;
      })
      .join('\n');
    this.write(
      text.slice(0, start) + changed + text.slice(end),
      lines.length > 1 ? start : start + changed.length,
      start + changed.length,
    );
  }

  private selection() {
    const area = this.area()?.nativeElement;
    const text = this.control().value;
    return {
      text,
      from: area?.selectionStart ?? text.length,
      to: area?.selectionEnd ?? text.length,
    };
  }

  private write(text: string, from: number, to: number) {
    this.control().setValue(text);
    this.control().markAsDirty();
    const area = this.area()?.nativeElement;
    area?.focus();
    area?.setSelectionRange(from, to);
  }
}
