import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { LucideSparkles } from '@lucide/angular';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import {
  askAssistant,
  calculationInput,
  readCalculation,
  saveCalculation,
  writeOffer,
} from './calculation-api';
import { assistantReason } from './calculation-assistant';
import { DocumentTextEditor } from './document-text-editor';
import { canonicalText, textProblem } from './document-text';
import { FormattedText } from './formatted-text';
import { Preferences } from './preferences';
import type { Quotation } from './sales-quotation-api';
import { Feedback } from './ui';

interface Draft {
  packageId: string;
  title: string;
  text: FormControl<string>;
  editing: boolean;
}

/** Customer texts the assistant writes from the package titles. Each one is
 * taken over, changed first or dropped by a person. */
@Component({
  selector: 'nabs-calculation-texts',
  imports: [
    ActionIcon,
    DocumentTextEditor,
    Feedback,
    FormattedText,
    HlmButtonImports,
    HlmCardImports,
    LucideSparkles,
  ],
  template: `
    @if (usable()) {
      <section hlmCard aria-labelledby="calculation-texts">
        <div hlmCardHeader>
          <h2
            hlmCardTitle
            id="calculation-texts"
            class="flex items-center gap-2"
          >
            <svg lucideSparkles class="size-4" aria-hidden="true"></svg>
            {{ t()('calcTexts') }}
          </h2>
          <p hlmCardDescription>{{ t()('calcTextsHelp') }}</p>
        </div>
        <div hlmCardContent class="grid gap-3">
          @for (draft of drafts(); track draft.packageId; let i = $index) {
            <article class="grid gap-2 rounded-md border p-3 text-sm">
              <strong class="font-medium">{{ draft.title }}</strong>
              @if (draft.editing) {
                <nabs-document-text-editor
                  [control]="draft.text"
                  [inputId]="'calculation-text-' + i"
                  label="calcPackageText"
                  [removable]="false"
                />
              } @else {
                <nabs-formatted-text [text]="draft.text.value" />
              }
              <div class="flex flex-wrap gap-2">
                <button
                  hlmBtn
                  type="button"
                  size="sm"
                  [disabled]="busy()"
                  (click)="take(draft)"
                >
                  <nabs-action-icon action="confirm" />
                  {{ t()('calcTextTake') }}
                </button>
                @if (!draft.editing) {
                  <button
                    hlmBtn
                    type="button"
                    size="sm"
                    variant="outline"
                    (click)="edit(draft)"
                  >
                    <nabs-action-icon action="edit" />
                    {{ t()('calcTextEdit') }}
                  </button>
                }
                <button
                  hlmBtn
                  type="button"
                  size="sm"
                  variant="ghost"
                  (click)="drop(draft)"
                >
                  <nabs-action-icon action="cancel" />
                  {{ t()('calcDismiss') }}
                </button>
              </div>
            </article>
          }
          <button
            hlmBtn
            type="button"
            variant="outline"
            class="justify-self-start"
            [disabled]="busy()"
            (click)="ask()"
          >
            <nabs-action-icon action="prepare" />
            {{ t()('calcSuggestTexts') }}
          </button>
          <nabs-feedback
            [tone]="failed() ? 'error' : 'neutral'"
            [message]="busy() ? t()('calcAsking') : notice()"
          />
        </div>
      </section>
    }
  `,
})
export class CalculationTexts {
  /** A quotation whose working version has a calculation. */
  readonly quotation = input.required<Quotation>();
  /** The offer got the text. */
  readonly offered = output<Quotation>();

  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly usable = signal(false);
  protected readonly drafts = signal<Draft[]>([]);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly notice = signal('');
  private readonly lifetime = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
    effect((onCleanup) => {
      const { id } = this.quotation();
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      untracked(() => {
        void readCalculation(
          id,
          this.api.requestHeaders(),
          controller.signal,
        ).then((read) => {
          if (!controller.signal.aborted)
            this.usable.set(
              read.kind === 'ok' &&
                !read.value.frozen &&
                read.value.packages.length > 0,
            );
        });
      });
    });
  }

  private say(notice: string, failed = false) {
    this.notice.set(notice);
    this.failed.set(failed);
  }

  protected async ask() {
    this.busy.set(true);
    this.say('');
    const headers = this.api.requestHeaders();
    const { signal } = this.lifetime;
    const { id } = this.quotation();
    const [answer, saved] = await Promise.all([
      askAssistant({ task: 'texts', quotation_id: id }, headers, signal),
      readCalculation(id, headers, signal),
    ]);
    if (signal.aborted) return;
    this.busy.set(false);
    if (answer.kind !== 'ok' || saved.kind !== 'ok') {
      this.say(this.t()('calcAssistantBusy'), true);
      return;
    }
    if (answer.value.reason) {
      this.say(this.t()(assistantReason(answer.value.reason)));
      return;
    }
    const titles = new Map(
      saved.value.packages.map((item) => [item.id, item.title]),
    );
    this.drafts.set(
      answer.value.texts.flatMap(({ packageId, text }) => {
        const title = titles.get(packageId);
        return title
          ? [
              {
                packageId,
                title,
                text: new FormControl(text, { nonNullable: true }),
                editing: false,
              },
            ]
          : [];
      }),
    );
  }

  protected edit(draft: Draft) {
    this.drafts.update((all) =>
      all.map((other) =>
        other === draft ? { ...draft, editing: true } : other,
      ),
    );
  }

  protected drop(draft: Draft) {
    this.drafts.update((all) => all.filter((other) => other !== draft));
  }

  /** Keeps the text with the package, and on the offer when that shows the
   * calculation already. Lines written by hand are never replaced. */
  protected async take(draft: Draft) {
    const text = canonicalText(draft.text.value);
    if (!text || textProblem(draft.text.value)) {
      this.say(this.t()('quotationTextInvalid'), true);
      return;
    }
    this.busy.set(true);
    this.say('');
    const headers = this.api.requestHeaders();
    const { signal } = this.lifetime;
    const quotation = this.quotation();
    const read = await readCalculation(quotation.id, headers, signal);
    const done = (notice: string, failed = false) => {
      this.busy.set(false);
      if (!signal.aborted) this.say(notice, failed);
    };
    if (read.kind !== 'ok') return done(this.t()('calcUnavailable'), true);
    const input = calculationInput(read.value);
    input.packages = input.packages.map((item) =>
      item.id === draft.packageId ? { ...item, text } : item,
    );
    const saved = await saveCalculation(
      quotation.id,
      read.value.revision,
      input,
      headers,
      signal,
    );
    if (saved.kind !== 'ok') return done(this.t()('calcStale'), true);
    this.drop(draft);
    const name = (key: 'calcTextTaken' | 'calcTextTakenLater') =>
      this.t()(key).replace('{package}', draft.title);
    if (!saved.value.offer?.matches) return done(name('calcTextTakenLater'));
    const offer = await writeOffer(saved.value, quotation, headers, signal);
    if (offer.kind !== 'ok') return done(name('calcTextTakenLater'));
    done(name('calcTextTaken'));
    this.offered.emit(offer.value);
  }
}
