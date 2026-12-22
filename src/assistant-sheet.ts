import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import {
  LucideMessageCircleQuestion,
  LucidePaperclip,
  LucideSend,
  LucideSparkles,
  LucideTrash2,
  LucideUpload,
  LucideX,
} from '@lucide/angular';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { ArticleApi } from './article-api';
import {
  AssistantPanel,
  starterQuestions,
  type AssistantRequest,
} from './assistant-panel';
import { uploadToInbox } from './documents-inbox-upload';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { RecordIcon } from './record-icon';
import { validAssistantQuestion } from './workspace-assistant-api';
import {
  WorkspaceAssistant,
  WorkspaceConversation,
} from './workspace-assistant';
import { readProposal } from './workspace-proposal-api';

/**
 * The assistant chat: a sheet on the right, opened from the central search,
 * page actions and the start page. The record the page shows is the
 * question's context until the person removes it; files dropped here go to
 * the person's documents inbox and the assistant proposes from them.
 */
const isTable = (file: File) => /\.(csv|xlsx)$/iu.test(file.name.trim());

@Component({
  selector: 'nabs-assistant-sheet',
  imports: [
    HlmTooltip,
    HlmTextarea,
    HlmButton,
    HlmSheetImports,
    LucideMessageCircleQuestion,
    LucidePaperclip,
    LucideSend,
    LucideSparkles,
    LucideTrash2,
    LucideUpload,
    LucideX,
    ReactiveFormsModule,
    RecordIcon,
    WorkspaceAssistant,
  ],
  template: `
    <hlm-sheet
      side="right"
      [state]="panel.opened() ? 'open' : 'closed'"
      (closed)="panel.close()"
    >
      <hlm-sheet-content
        *hlmSheetPortal="let ctx"
        class="assistant-sheet gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[34rem]"
        aria-labelledby="assistant-sheet-title"
        [closeLabel]="t()('shellClose')"
        (dragenter)="dragOver($event)"
        (dragover)="dragOver($event)"
        (dragleave)="dragLeave($event)"
        (drop)="drop($event)"
      >
        <hlm-sheet-header class="sheet-head">
          <h2 hlmSheetTitle id="assistant-sheet-title" class="title">
            <svg lucideSparkles aria-hidden="true"></svg>
            {{ t()('assistantTitle') }}
          </h2>
          @if (assistant()?.hasConversation()) {
            <button
              type="button"
              hlmBtn
              variant="ghost"
              size="sm"
              [title]="t()('assistantClear')"
              (click)="assistant()?.clear()"
            >
              <svg lucideTrash2 aria-hidden="true"></svg>
              <span class="sr-only sm:not-sr-only">{{
                t()('assistantClear')
              }}</span>
            </button>
          }
        </hlm-sheet-header>
        <section
          #body
          class="sheet-body"
          [attr.aria-label]="t()('workspaceConversation')"
        >
          <nabs-workspace-assistant
            [open]="true"
            (focusPrompt)="focusPrompt()"
            (draft)="prompt.setValue($event); focusPrompt()"
            (cleared)="prompt.reset(); focusPrompt()"
          />
          @if (!assistant()?.hasConversation()) {
            <div class="starters">
              <p class="hint">{{ t()('assistantSheetIntro') }}</p>
              @if (starters().length) {
                <ul
                  class="starter-list"
                  [attr.aria-label]="t()('assistantStarters')"
                >
                  @for (question of starters(); track question) {
                    <li>
                      <button
                        type="button"
                        hlmBtn
                        variant="outline"
                        size="sm"
                        class="starter"
                        (click)="send(t()(question))"
                      >
                        <svg
                          lucideMessageCircleQuestion
                          aria-hidden="true"
                        ></svg>
                        {{ t()(question) }}
                      </button>
                    </li>
                  }
                </ul>
              }
            </div>
          }
          @if (filing(); as name) {
            <p class="filing" role="status">
              {{ t()('assistantSheetFiling').replace('{name}', name) }}
            </p>
          }
          @if (notice(); as message) {
            <p class="notice" role="alert">{{ t()(message) }}</p>
          }
        </section>
        @if (dragging()) {
          <div class="drop-overlay" aria-hidden="true">
            <svg lucideUpload></svg>
            {{ t()('assistantSheetDrop') }}
          </div>
        }
        <form class="composer" (submit)="$event.preventDefault(); send()">
          @if (context(); as record) {
            <span class="context" [title]="t()('assistantContextHint')">
              <nabs-record-icon [kind]="record.kind" />
              <span class="sr-only">{{ t()('assistantContext') }}:</span>
              <bdi class="code">{{ record.code }}</bdi>
              @if (record.name && record.name !== record.code) {
                <bdi class="name">{{ record.name }}</bdi>
              }
              <button
                hlmBtn
                variant="outline"
                size="icon-sm"
                type="button"
                [attr.aria-label]="t()('assistantContextRemove')"
                [hlmTooltip]="t()('assistantContextRemove')"
                (click)="dismissed.set(true); focusPrompt()"
              >
                <svg lucideX aria-hidden="true"></svg>
              </button>
            </span>
          }
          @if (attached(); as file) {
            <span class="context">
              <svg lucidePaperclip aria-hidden="true"></svg>
              <bdi class="name">{{ file.name }}</bdi>
              <button
                hlmBtn
                variant="outline"
                size="icon-sm"
                type="button"
                [attr.aria-label]="t()('assistantFileRemove')"
                [hlmTooltip]="t()('assistantFileRemove')"
                (click)="attached.set(null); focusPrompt()"
              >
                <svg lucideX aria-hidden="true"></svg>
              </button>
            </span>
          }
          <div class="field">
            <textarea
              hlmTextarea
              #promptInput
              id="assistant-prompt"
              [formControl]="prompt"
              [attr.aria-label]="t()('searchFollowUp')"
              [placeholder]="
                t()(attached() ? 'assistantFileAsk' : 'searchFollowUp')
              "
              [readOnly]="assistant()?.working()"
              rows="2"
              maxlength="600"
              enterkeyhint="send"
              (input)="notice.set(null)"
              (keydown)="key($event)"
            ></textarea>
            @if (panel.canImport() || panel.canFile()) {
              <input
                #fileInput
                class="sr-only"
                type="file"
                tabindex="-1"
                aria-hidden="true"
                [accept]="panel.attachAccept()"
                (change)="picked(fileInput)"
              />
              <button
                type="button"
                hlmBtn
                variant="ghost"
                size="icon"
                [hlmTooltip]="t()(panel.attachLabel())"
                [disabled]="busy()"
                (click)="fileInput.click()"
              >
                <svg lucidePaperclip aria-hidden="true"></svg>
                <span class="sr-only">{{ t()(panel.attachLabel()) }}</span>
              </button>
            }
            <button
              type="submit"
              hlmBtn
              size="icon"
              [attr.aria-label]="t()('assistantSend')"
              [hlmTooltip]="t()('assistantSend')"
              [disabled]="(!question().trim() && !attached()) || busy()"
            >
              <svg lucideSend aria-hidden="true"></svg>
            </button>
          </div>
        </form>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
  styles: `
    .sheet-head {
      min-block-size: 4.125rem;
      flex-direction: row;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-3) calc(var(--space-6) + var(--space-5))
        var(--space-3) var(--space-4);
      border-block-end: var(--border-width) solid var(--edge);
    }
    .title {
      display: flex;
      flex: 1;
      align-items: center;
      gap: var(--space-2);
      margin: 0;
      font-size: 1.05rem;
    }
    .title svg {
      color: var(--accent);
    }
    .sheet-body {
      flex: 1;
      min-block-size: 0;
      overflow: auto;
      overscroll-behavior: contain;
      padding: var(--space-4);
    }
    .starters {
      display: grid;
      gap: var(--space-3);
    }
    .hint {
      margin: 0;
      color: var(--muted);
    }
    .starter-list {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .starter {
      justify-content: start;
      inline-size: 100%;
      block-size: auto;
      min-block-size: 2.25rem;
      white-space: normal;
      text-align: start;
    }
    .filing,
    .notice {
      margin: var(--space-3) 0 0;
    }
    .notice {
      color: var(--error);
    }
    .drop-overlay {
      position: absolute;
      inset: 0;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--space-2);
      padding: var(--space-6);
      text-align: center;
      border: 2px dashed var(--accent);
      background: color-mix(in srgb, var(--accent-soft) 85%, transparent);
      color: var(--accent);
      font-weight: 600;
      pointer-events: none;
    }
    .drop-overlay svg {
      inline-size: 2rem;
      block-size: 2rem;
    }
    .composer {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-3) var(--space-4);
      padding-block-end: max(var(--space-3), env(safe-area-inset-bottom));
      border-block-start: var(--border-width) solid var(--edge);
    }
    .context {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      justify-self: start;
      max-inline-size: 100%;
      padding: 0.125rem 0.25rem 0.125rem var(--space-2);
      border: var(--border-width) solid var(--edge);
      border-radius: 999px;
      background: var(--accent-soft);
      font-size: 0.8rem;
    }
    .context .code {
      font-weight: 600;
      white-space: nowrap;
    }
    .context .name {
      overflow: hidden;
      color: var(--muted);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .context button {
      display: inline-flex;
      flex: none;
      padding: 0.125rem;
      border: 0;
      border-radius: 999px;
      background: none;
      color: inherit;
      cursor: pointer;
    }
    .context button:hover {
      background: var(--edge);
    }
    .context button svg {
      inline-size: 0.875rem;
      block-size: 0.875rem;
    }
    .field {
      display: flex;
      align-items: end;
      gap: var(--space-1);
      padding: var(--space-2);
      border: var(--border-width) solid var(--edge-strong);
      border-radius: var(--radius-lg);
      background: var(--nav);
    }
    .field:focus-within {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--accent-soft);
    }
    textarea {
      flex: 1;
      field-sizing: content;
      min-inline-size: 0;
      min-block-size: 2.75rem;
      max-block-size: 30dvh;
      padding: var(--space-1);
      border: 0;
      resize: none;
      color: var(--ink);
      background: transparent;
      font: inherit;
      font-size: max(1rem, 16px);
    }
    textarea:focus-visible {
      outline: none;
    }
    @media (any-pointer: coarse) {
      .field button,
      .context button {
        min-inline-size: 44px;
        min-block-size: 44px;
      }
    }
  `,
})
export class AssistantSheet {
  protected readonly panel = inject(AssistantPanel);
  private readonly api = inject(ArticleApi);
  private readonly conversation = inject(WorkspaceConversation);
  private readonly router = inject(Router);
  protected readonly t = inject(Preferences).t;
  protected readonly assistant = viewChild(WorkspaceAssistant);
  private readonly promptInput =
    viewChild<ElementRef<HTMLTextAreaElement>>('promptInput');
  private readonly body = viewChild<ElementRef<HTMLElement>>('body');
  protected readonly attached = signal<File | null>(null);
  protected readonly prompt = new FormControl('', { nonNullable: true });
  protected readonly question = toSignal(this.prompt.valueChanges, {
    initialValue: '',
  });
  protected readonly notice = signal<Message | null>(null);
  protected readonly filing = signal<string | null>(null);
  protected readonly dragging = signal(false);
  protected readonly busy = computed(
    () => !!this.filing() || !!this.assistant()?.working(),
  );
  // Removing the context lasts until the page shows another record.
  protected readonly dismissed = linkedSignal(() => {
    this.panel.record();
    return false;
  });
  protected readonly context = computed(() =>
    this.dismissed() ? null : this.panel.record(),
  );
  private readonly path = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
      map((url) => url.split(/[?#]/u)[0]),
    ),
    { initialValue: '/' },
  );
  protected readonly starters = computed(() =>
    starterQuestions(this.context(), this.path()),
  );

  constructor() {
    // A request waits until the sheet has drawn the conversation.
    effect(() => {
      const request = this.panel.request();
      const assistant = this.assistant();
      if (!request || !assistant) return;
      untracked(() => {
        this.panel.request.set(null);
        void this.run(request);
      });
    });
    effect(() => {
      if (this.panel.opened() && this.assistant())
        untracked(() => this.focusPrompt());
    });
    effect(() => {
      this.api.scopedContext();
      untracked(() => {
        this.prompt.reset();
        this.notice.set(null);
      });
    });
    // Opening another page closes the sheet, like any other overlay.
    this.router.events
      .pipe(filter((event) => event instanceof NavigationStart))
      .subscribe(() => this.panel.close());
  }

  protected focusPrompt() {
    setTimeout(() => this.promptInput()?.nativeElement.focus());
  }

  protected key(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    this.send();
  }

  /** Sends the typed (or a starter) question with the page's record. */
  protected send(asked?: string) {
    const file = this.attached();
    if (file && asked === undefined) {
      void this.file(file, this.prompt.value);
      return;
    }
    // The assistant contract accepts one line; keep pasted paragraphs readable.
    const text = (asked ?? this.prompt.value).replace(/[\r\n]+/g, ' ').trim();
    if (!text || this.busy()) return;
    if (!validAssistantQuestion(text)) {
      this.notice.set('assistantInputInvalid');
      this.focusPrompt();
      return;
    }
    this.notice.set(null);
    if (asked === undefined) this.prompt.reset();
    this.focusPrompt();
    void this.ask(text);
  }

  // The record's number goes with the question, unless it already names it.
  private ask(text: string) {
    const record = this.context();
    const withContext =
      record && !text.toLowerCase().includes(record.code.toLowerCase())
        ? `${text} (${record.code})`
        : text;
    const sent = validAssistantQuestion(withContext) ? withContext : text;
    return this.assistant()?.ask(
      sent,
      undefined,
      sent === text ? undefined : text,
    );
  }

  private async run(request: AssistantRequest) {
    switch (request.kind) {
      case 'ask':
        if (request.label || request.about)
          await this.assistant()?.ask(
            request.text,
            undefined,
            request.label,
            request.about,
          );
        else await this.ask(request.text);
        return;
      case 'file':
        if (request.text.trim()) await this.file(request.file, request.text);
        else this.attach(request.file);
        return;
      case 'proposal':
        await this.proposal(request.id);
    }
  }

  protected picked(picker: HTMLInputElement) {
    const file = picker.files?.[0];
    picker.value = '';
    if (file) this.attach(file);
  }

  // The file waits beside the prompt, so people can say what to do with it. A
  // spreadsheet says that itself: it is checked as an import.
  private attach(file: File) {
    this.notice.set(null);
    if (this.panel.canFile() && !(this.panel.canImport() && isTable(file))) {
      this.attached.set(file);
      this.focusPrompt();
    } else void this.file(file, this.prompt.value);
  }

  protected dragOver(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return;
    if (!this.panel.canFile() && !this.panel.canImport()) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    this.dragging.set(true);
  }

  protected dragLeave(event: DragEvent) {
    const into = event.relatedTarget;
    const host = event.currentTarget;
    if (!(into instanceof Node && host instanceof Node && host.contains(into)))
      this.dragging.set(false);
  }

  protected drop(event: DragEvent) {
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    event.preventDefault();
    this.attach(file);
  }

  // A spreadsheet is checked as an import; any other file is stored in the
  // person's inbox, and the assistant proposes from it.
  private async file(file: File, typed: string) {
    if (this.busy()) return;
    this.notice.set(null);
    if (isTable(file) && this.panel.canImport()) {
      await this.assistant()?.ask(this.t()('assistantImportQuestion'), file);
      return;
    }
    if (!this.panel.canFile()) {
      this.notice.set('assistantSheetFileDenied');
      return;
    }
    const words = typed.replace(/[\r\n]+/g, ' ').trim();
    const question =
      words && validAssistantQuestion(words)
        ? words
        : this.t()('assistantFromDocumentAsk');
    const signal = AbortSignal.timeout(120_000);
    this.filing.set(file.name);
    const stored = await uploadToInbox(file, {
      headers: () => this.api.requestHeaders(),
      current: () => !signal.aborted && this.api.credentialStillCurrent(),
      signal,
    });
    this.filing.set(null);
    if (!('documentId' in stored)) {
      this.notice.set(
        stored.message === 'documentsUnavailable'
          ? 'assistantInboxUploadFailed'
          : stored.message,
      );
      return;
    }
    this.prompt.reset();
    this.attached.set(null);
    await this.assistant()?.ask(
      question,
      undefined,
      `${question}: ${file.name}`,
      { document_id: stored.documentId },
    );
  }

  // An open proposal from "Today": shown once in the conversation.
  private async proposal(id: string) {
    const turns = this.conversation.transcript()?.turns ?? [];
    const index = turns.findIndex(
      ({ result }) => result.kind === 'answer' && result.proposal?.id === id,
    );
    if (index >= 0) {
      this.reveal(index);
      return;
    }
    const read = await readProposal(
      id,
      this.api.requestHeaders(),
      AbortSignal.timeout(30_000),
    );
    if (typeof read === 'string') {
      this.notice.set(
        read === 'gone'
          ? 'assistantProposalGone'
          : 'assistantProposalReadFailed',
      );
      return;
    }
    this.conversation.add({
      question: this.t()('assistantOpenProposal'),
      result: {
        kind: 'answer',
        answer: read.summary,
        evidence: [],
        sources: [],
        documents: [],
        documentsIncomplete: false,
        documentsRanking: null,
        missingPermissions: [],
        proposal: read,
        candidates: [],
        table: null,
      },
      steps: [],
    });
    this.reveal(-1);
  }

  private reveal(index: number) {
    setTimeout(() => {
      const items = this.body()?.nativeElement.querySelectorAll(
        '.assistant-turns > li',
      );
      const item = items?.[index < 0 ? items.length - 1 : index];
      item?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  }
}
