import { ActionIcon } from './action-icon';
import { blank, RequiredFields } from './required-fields';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmLabel } from '@spartan-ng/helm/label';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ArticleApi } from './article-api';
import {
  boundedManualPurchaseText,
  shortPurchaseInput,
} from './manual-purchase-input';
import {
  isManualDraftId,
  manualDraftRead,
  manualDraftRoute,
  manualDraftWrite,
  ManualPurchaseFailure,
  previewManualPurchase,
  reopenManualPurchase,
  saveManualPurchase,
  type Preview,
  type PreviewInput,
  type SavedDraft,
} from './manual-purchase-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import {
  recordLinkScope,
  recordScopeQuery,
  recordScopeStatus,
} from './record-links';
import { Feedback, PageHeading } from './ui';
import { WorkspaceGoalNavigation } from './workspace-goal-navigation';
import { UnitPipe } from './unit-pipe';

type Review = Extract<Preview, { proposal: unknown }>;

/** An order sentence the Procurement parser reads, such as "Bestelle 20 neue …". */
const orderSentence = /^(?:Order |Bestelle |Bestell mir bitte )/u;
const articleNumber = /^[A-Z0-9-]{1,32}(?![\s\S])/;

@Component({
  imports: [
    UnitPipe,
    RequiredFields,
    ActionIcon,
    HlmInputImports,
    HlmButtonImports,
    HlmCardImports,
    HlmLabel,
    PageHeading,
    Feedback,
    RouterLink,
    ReactiveFormsModule,
  ],
  templateUrl: './manual-purchase.html',
  styleUrl: './record-new.css',
})
export class ManualPurchase {
  private readonly api = inject(ArticleApi);
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  private readonly injector = inject(Injector);
  private readonly outcomeHeading =
    viewChild<ElementRef<HTMLElement>>('outcomeHeading');
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly params = toSignal(this.activatedRoute.paramMap, {
    requireSync: true,
  });
  private readonly query = toSignal(this.activatedRoute.queryParamMap, {
    requireSync: true,
  });
  readonly t = inject(Preferences).t;
  readonly draftId = computed(() => this.params().get('id'));
  private readonly linkedScope = computed<ReturnType<typeof recordLinkScope>>(
    () => (this.draftId() ? recordLinkScope(this.query()) : null),
  );
  protected readonly linkedScopeLabel = computed(() => {
    const scope = this.linkedScope();
    return scope && scope !== 'invalid' ? this.api.scopeLabel(scope) : null;
  });
  readonly route = manualDraftRoute;
  /** One field for what is needed; without a quantity it is one piece. */
  readonly form = new FormGroup({
    text: new FormControl('', { nonNullable: true }),
    quantity: new FormControl<number | null>(null),
  });
  private readonly context = computed(
    () =>
      ({
        scope: this.api.scopedContext(),
        grant: this.api.freshCredential() ? this.api.grant() : undefined,
        id: this.draftId(),
        linkedScope: this.linkedScope(),
      }) as const,
  );
  readonly canWrite = computed(
    () => this.context().grant?.permissions.includes(manualDraftWrite) ?? false,
  );
  protected readonly canRead = computed(
    () => this.context().grant?.permissions.includes(manualDraftRead) ?? false,
  );
  protected readonly accessError = computed<Message | null>(() => {
    const { id, grant, linkedScope } = this.context();
    if (id === null) return this.canWrite() ? null : 'manualPurchaseDenied';
    if (!isManualDraftId(id)) return 'manualPurchaseNotFound';
    if (!this.api.freshCredential()) return 'manualPurchaseSignInRequired';
    return (
      recordScopeStatus(
        linkedScope,
        grant,
        this.api.grants(),
        manualDraftRead,
      ) ?? (this.canRead() ? null : 'manualPurchaseDenied')
    );
  });
  readonly canResolveArticle = computed(
    () =>
      this.context().grant?.permissions.includes('master-data.article.read') ??
      false,
  );
  readonly scope = computed(() => {
    const { grant } = this.context();
    return grant ? this.api.scopeLabel(grant) : '';
  });
  readonly preview = signal<Preview | null>(null);
  /** The preview that can be saved as it stands. */
  protected readonly review = computed(() => {
    const preview = this.preview();
    return preview && 'proposal' in preview ? preview : null;
  });
  private readonly savedResult = signal<{
    context: ReturnType<ManualPurchase['context']>;
    draft: SavedDraft;
  } | null>(null);
  protected readonly saved = computed(() => {
    const result = this.savedResult();
    return result?.context === this.context() ? result.draft : null;
  });
  readonly busy = signal(false);
  readonly uncertain = signal(false);
  readonly notice = signal<Message | null>(null);
  readonly detailLabels = {
    quantity: 'manualPurchaseQuantity',
    unit: 'manualPurchaseUnit',
    supplier: 'supplier',
    price: 'manualPurchasePrice',
  } as const;
  private pending?: AbortController;
  private reviewContext?: ReturnType<typeof this.context>;

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.cancel();
      this.preview.set(null);
      this.notice.set(null);
    });
    let previousContext: ReturnType<typeof this.context> | undefined;
    effect(() => {
      const context = this.context();
      const previous = previousContext;
      previousContext = context;
      untracked(() => {
        if (previous) {
          this.cancel();
          this.preview.set(null);
          this.savedResult.set(null);
          this.notice.set(null);
          this.uncertain.set(false);
          this.form.reset({}, { emitEvent: false });
        }
        if (context.id === null) return;
        if (
          !previous ||
          previous.id !== context.id ||
          previous.linkedScope ||
          context.linkedScope
        )
          void this.reopen();
        else this.notice.set('manualPurchaseScopeChanged');
      });
    });
    inject(WorkspaceGoalNavigation)
      .incoming.pipe(takeUntilDestroyed())
      .subscribe((goal) => {
        if (
          goal?.kind !== 'purchase' ||
          this.draftId() ||
          !this.canWrite() ||
          !this.canResolveArticle() ||
          this.busy() ||
          this.uncertain()
        )
          return;
        this.savedResult.set(null);
        this.form.reset({ text: goal.text });
      });
    inject(DestroyRef).onDestroy(() => this.cancel());
  }

  previewRequest() {
    const { text, quantity } = this.form.getRawValue();
    // Empty required fields are marked and counted by the form.
    if (blank(text)) {
      this.notice.set(null);
      return;
    }
    const wanted = text.trim();
    const pieces = quantity ?? 1;
    if (
      !boundedManualPurchaseText(text) ||
      !Number.isInteger(pieces) ||
      pieces < 1 ||
      pieces > 999999
    ) {
      this.notice.set('manualPurchaseInputInvalid');
      return;
    }
    // A known article first (by its number or exact name, or a short order
    // sentence); without one the same text becomes an unverified description.
    const description = Array.from(wanted).length <= 240 ? wanted : undefined;
    if (this.canResolveArticle()) {
      const sentence =
        quantity === null
          ? (shortPurchaseInput(wanted) ??
            (orderSentence.test(wanted)
              ? ({ kind: 'text', text } as const)
              : null))
          : null;
      const input: PreviewInput | null =
        sentence ??
        (articleNumber.test(wanted)
          ? { kind: 'exact_sku', sku: wanted, quantity: pieces }
          : Array.from(wanted).length <= 120
            ? { kind: 'exact_name', name: wanted, quantity: pieces }
            : null);
      if (input) return this.loadPreview(input, description);
    }
    if (description)
      return this.loadPreview({
        kind: 'free_text',
        description,
        quantity: pieces,
      });
    this.notice.set('manualPurchaseInputInvalid');
  }

  async loadPreview(input: PreviewInput, fallback?: string) {
    if (
      this.draftId() ||
      !this.canWrite() ||
      (input.kind !== 'free_text' && !this.canResolveArticle()) ||
      this.busy() ||
      this.uncertain() ||
      this.saved()
    )
      return;
    this.preview.set(null);
    await this.run(
      'manualPurchasePreviewing',
      (headers, signal) => previewManualPurchase(input, headers, signal),
      (preview) => {
        this.reviewContext = this.context();
        this.preview.set(preview);
        this.notice.set(
          preview.status === 'ambiguous'
            ? 'manualPurchaseAmbiguous'
            : preview.status === 'no_match'
              ? 'manualPurchaseNoMatch'
              : 'manualPurchaseReviewReady',
        );
      },
    );
    // No article found: keep the text as an unverified description.
    const found = this.preview();
    if (
      fallback &&
      (found?.status === 'no_match' ||
        (input.kind === 'text' &&
          this.notice() === 'manualPurchaseInputInvalid'))
    )
      await this.loadPreview({
        kind: 'free_text',
        description: fallback,
        quantity: found ? Number(found.quantity) : 1,
      });
  }

  async save(review: Review) {
    const context = this.context();
    if (
      context.id !== null ||
      !this.canWrite() ||
      this.busy() ||
      this.saved() ||
      this.preview() !== review ||
      context !== this.reviewContext
    )
      return;
    await this.run(
      'manualPurchaseSaving',
      (headers, signal) => saveManualPurchase(review.proposal, headers, signal),
      (draft) => {
        this.savedResult.set({ context, draft });
        this.preview.set(null);
        this.uncertain.set(false);
        this.notice.set('manualPurchaseSaved');
      },
    );
  }

  async reopen() {
    const context = this.context();
    const { id } = context;
    if (this.accessError() || this.busy() || !isManualDraftId(id)) return;
    this.savedResult.set(null);
    await this.run(
      'manualPurchaseOpening',
      (headers, signal) => reopenManualPurchase(id, headers, signal),
      (draft) => {
        this.savedResult.set({ context, draft });
        this.notice.set('manualPurchaseOpened');
      },
    );
  }

  startNew() {
    this.savedResult.set(null);
    this.form.reset();
  }

  private cancel() {
    this.pending?.abort();
    this.pending = undefined;
    this.busy.set(false);
  }

  private async run<T>(
    progress:
      | 'manualPurchasePreviewing'
      | 'manualPurchaseSaving'
      | 'manualPurchaseOpening',
    operation: (
      headers: Record<string, string>,
      signal: AbortSignal,
    ) => Promise<T>,
    accept: (result: T) => void,
  ) {
    const context = this.context();
    if (!context.grant || !this.api.credentialStillCurrent()) return;
    const controller = new AbortController();
    this.pending = controller;
    const current = () =>
      this.pending === controller &&
      this.context() === context &&
      this.api.credentialStillCurrent();
    this.busy.set(true);
    this.notice.set(progress);
    try {
      const data = await operation(
        this.api.requestHeaders(),
        controller.signal,
      );
      if (current()) {
        accept(data);
        afterNextRender(
          () => {
            if (
              this.context() === context &&
              this.api.credentialStillCurrent() &&
              !this.busy()
            )
              this.outcomeHeading()?.nativeElement.focus();
          },
          { injector: this.injector },
        );
      }
    } catch (error) {
      if (!current()) return;
      const status = error instanceof ManualPurchaseFailure ? error.status : 0;
      if (status === 401 || status === 403) {
        if (!this.uncertain()) this.preview.set(null);
        this.notice.set(
          this.uncertain() ? 'manualPurchaseUncertain' : 'manualPurchaseDenied',
        );
      } else if (progress === 'manualPurchaseSaving') {
        if (status === 409 || status === 400 || status === 404) {
          this.preview.set(null);
          this.uncertain.set(false);
          this.notice.set(
            status === 409
              ? 'manualPurchaseConflict'
              : 'manualPurchaseRejected',
          );
        } else {
          this.uncertain.set(true);
          this.notice.set('manualPurchaseUncertain');
        }
      } else if (progress === 'manualPurchaseOpening' && status === 404) {
        this.notice.set('manualPurchaseNotFound');
      } else {
        this.notice.set(
          status === 400
            ? 'manualPurchaseInputInvalid'
            : 'manualPurchaseUnavailable',
        );
      }
    } finally {
      if (this.pending === controller) {
        this.pending = undefined;
        this.busy.set(false);
      }
    }
  }
}
