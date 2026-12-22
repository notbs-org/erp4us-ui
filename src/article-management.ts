import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { HlmButton } from '@spartan-ng/helm/button';
import { LucideChevronRight } from '@lucide/angular';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { ActionIcon } from './action-icon';
import { RequiredFields } from './required-fields';
import {
  Component,
  afterNextRender,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ArticleApi, type Article } from './article-api';
import { readArticleManagement } from './article-management-api';
import {
  lifecycleLabels,
  standardKinds,
  standardLabels,
  type Lifecycle,
  type StandardKind,
} from './article-pim';
import { pimEditor } from './article-pim-editor';
import { ArticlePimReview } from './article-pim-review';
import { ArticleSubstitutions } from './article-substitutions';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback, StatusLabel } from './ui';

const useLabels = {
  allowed: 'pimUseAllowed',
  discouraged: 'pimUseDiscouraged',
  denied: 'pimUseDenied',
} as const satisfies Record<string, Message>;
const transitions: Record<Lifecycle, readonly Lifecycle[]> = {
  draft: ['active', 'blocked', 'obsolete'],
  active: ['phase_out', 'blocked', 'obsolete'],
  phase_out: ['active', 'blocked', 'obsolete'],
  blocked: ['active', 'phase_out', 'obsolete'],
  obsolete: [],
};

@Component({
  selector: 'nabs-article-management',
  imports: [
    HlmLabel,
    HlmTextarea,
    HlmButton,
    LucideChevronRight,
    HlmCollapsibleImports,
    HlmNativeSelectImports,
    HlmCheckbox,
    RequiredFields,
    ActionIcon,
    ArticleSubstitutions,
    ArticlePimReview,
    Feedback,
    ReactiveFormsModule,
    StatusLabel,
  ],
  template: `
    <div
      hlmCollapsible
      class="card"
      [expanded]="startOpen()"
      (expandedChange)="expanded.set($event)"
    >
      <button hlmCollapsibleTrigger type="button" class="fold-trigger">
        <svg lucideChevronRight aria-hidden="true"></svg>{{ t()('pimHeading') }}
      </button>
      <hlm-collapsible-content>
        @if (expanded()) {
          <div class="pim-facts">
            <section aria-labelledby="pim-policy">
              <h2 id="pim-policy" #heading tabindex="-1">
                {{ t()('pimPolicy') }}
              </h2>
              @if (facts(); as facts) {
                <dl class="entity-details">
                  <dt>{{ t()('pimLifecycle') }}</dt>
                  <dd>
                    <nabs-status-label
                      [tone]="
                        facts.documentUse === 'denied'
                          ? 'error'
                          : facts.documentUse === 'discouraged'
                            ? 'warning'
                            : 'neutral'
                      "
                    >
                      {{ t()(lifecycleLabels[facts.lifecycle]) }}
                    </nabs-status-label>
                    @if (facts.reason) {
                      <small
                        ><bdi>{{ facts.reason }}</bdi></small
                      >
                    }
                  </dd>
                  <dt>{{ t()('pimPreferred') }}</dt>
                  <dd>
                    {{
                      t()(
                        facts.preferred ? 'pimPreferredYes' : 'pimPreferredNo'
                      )
                    }}
                  </dd>
                  <dt>{{ t()('pimStandardKind') }}</dt>
                  <dd>
                    {{ t()(standardLabels[facts.standardKind]) }}
                    @if (facts.references.length) {
                      <small
                        ><bdi>{{ facts.references.join(' · ') }}</bdi></small
                      >
                    }
                  </dd>
                  <dt>{{ t()('pimDocumentUse') }}</dt>
                  <dd>{{ t()(useLabels[facts.documentUse]) }}</dd>
                </dl>
                @if (editor.draft(); as draft) {
                  <nabs-article-pim-review
                    [label]="draft.label"
                    [details]="draft.details"
                    (confirm)="save(heading)"
                    (cancel)="cancelEdit(heading)"
                  />
                } @else if (editor.canWrite() && !syncing()) {
                  @if (mode(); as mode) {
                    <form [formGroup]="form" (ngSubmit)="review()">
                      @if (mode === 'lifecycle') {
                        <label
                          hlmLabel
                          class="mt-3 mb-1 first:mt-0"
                          for="pim-lifecycle"
                          >{{ t()('pimLifecycle') }}</label
                        >
                        <hlm-native-select
                          #editField
                          selectId="pim-lifecycle"
                          formControlName="lifecycle"
                        >
                          <option
                            hlmNativeSelectOption
                            [value]="facts.lifecycle"
                            disabled
                          >
                            {{ t()(lifecycleLabels[facts.lifecycle]) }}
                          </option>
                          @for (
                            value of transitions[facts.lifecycle];
                            track value
                          ) {
                            <option hlmNativeSelectOption [value]="value">
                              {{ t()(lifecycleLabels[value]) }}
                            </option>
                          }
                        </hlm-native-select>
                        <p>{{ t()('pimLifecycleHint') }}</p>
                      } @else {
                        <label
                          hlmLabel
                          class="mt-3 mb-1 first:mt-0"
                          for="pim-standard"
                          >{{ t()('pimStandardKind') }}</label
                        >
                        <hlm-native-select
                          #editField
                          selectId="pim-standard"
                          formControlName="standardKind"
                        >
                          @for (value of standardKinds; track value) {
                            <option hlmNativeSelectOption [value]="value">
                              {{ t()(standardLabels[value]) }}
                            </option>
                          }
                        </hlm-native-select>
                        <label
                          hlmLabel
                          class="mt-3 mb-1 first:mt-0"
                          for="pim-references"
                          >{{ t()('pimReferences') }}</label
                        >
                        <textarea
                          hlmTextarea
                          id="pim-references"
                          rows="3"
                          maxlength="245"
                          formControlName="references"
                        ></textarea>
                        @if (facts.lifecycle === 'active') {
                          <label hlmLabel class="leading-normal"
                            ><hlm-checkbox formControlName="preferred" />{{
                              t()('pimPreferred')
                            }}</label
                          >
                        }
                      }
                      <label
                        hlmLabel
                        class="mt-3 mb-1 first:mt-0"
                        for="pim-reason"
                        >{{ t()('pimReason') }}</label
                      >
                      <textarea
                        hlmTextarea
                        id="pim-reason"
                        rows="2"
                        maxlength="500"
                        formControlName="reason"
                      ></textarea>
                      <div class="actions">
                        <button hlmBtn type="submit">
                          <nabs-action-icon action="review" />
                          {{ t()('pimReview') }}
                        </button>
                        <button
                          hlmBtn
                          variant="outline"
                          type="button"
                          (click)="cancelEdit(heading)"
                        >
                          <nabs-action-icon action="cancel" />
                          {{ t()('cancel') }}
                        </button>
                      </div>
                      @if (invalid()) {
                        <nabs-feedback
                          tone="error"
                          [message]="t()('pimInvalid')"
                        />
                      }
                    </form>
                  } @else {
                    <div class="actions">
                      @if (canLifecycle() && facts.lifecycle !== 'obsolete') {
                        <button
                          hlmBtn
                          variant="outline"
                          type="button"
                          (click)="edit('lifecycle')"
                        >
                          <nabs-action-icon action="edit" />
                          {{ t()('pimEditLifecycle') }}
                        </button>
                      }
                      @if (canPolicy()) {
                        <button
                          hlmBtn
                          variant="outline"
                          type="button"
                          (click)="edit('policy')"
                        >
                          <nabs-action-icon action="edit" />
                          {{ t()('pimEditPolicy') }}
                        </button>
                      }
                    </div>
                  }
                }
              } @else {
                <nabs-feedback [message]="t()(policyMessage())" />
                @if (policyMessage() === 'pimRevisionChanged') {
                  <button
                    hlmBtn
                    variant="outline"
                    type="button"
                    (click)="reloadArticle.emit()"
                  >
                    <nabs-action-icon action="retry" />
                    {{ t()('retryArticle') }}
                  </button>
                } @else if (policyMessage() === 'pimPolicyUnavailable') {
                  <button
                    hlmBtn
                    variant="outline"
                    type="button"
                    (click)="editor.refresh()"
                  >
                    <nabs-action-icon action="retry" />
                    {{ t()('retryArticle') }}
                  </button>
                }
              }
              @if (editor.outcome(); as message) {
                <nabs-feedback [message]="t()(message)" />
              }
            </section>
            <nabs-article-substitutions [article]="article()" />
          </div>
        }
      </hlm-collapsible-content>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    [data-slot='collapsible-trigger'] {
      font-weight: 600;
      cursor: pointer;
      min-block-size: 24px;
    }
    .pim-facts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--content-gap);
      margin-block-start: var(--section-gap);
    }
    .pim-facts > section {
      flex: 1 1 19rem;
      min-inline-size: 0;
    }
    .pim-facts > nabs-article-substitutions {
      flex: 0 0 100%;
      min-inline-size: 0;
    }
    .pim-facts section .entity-details {
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    }
  `,
})
export class ArticleManagement {
  readonly article = input.required<Article>();
  readonly reloadArticle = output<void>();
  readonly refreshedArticle = output<Article>();
  /** Opened from a link to this section. */
  readonly startOpen = input(false, { alias: 'open' });
  protected readonly expanded = signal(false);
  protected readonly t = inject(Preferences).t;
  protected readonly lifecycleLabels = lifecycleLabels;
  protected readonly standardLabels = standardLabels;
  protected readonly standardKinds = standardKinds;
  protected readonly transitions = transitions;
  protected readonly useLabels = useLabels;
  private readonly api = inject(ArticleApi);
  private readonly injector = inject(Injector);
  private readonly editField = viewChild('editField', { read: ElementRef });
  private readonly id = computed(() =>
    this.expanded() ? this.article().id : '',
  );
  protected readonly canLifecycle = computed(
    () =>
      !!this.api
        .grant()
        ?.permissions.includes('master-data.article-lifecycle.write'),
  );
  protected readonly canPolicy = computed(
    () =>
      !!this.api
        .grant()
        ?.permissions.includes('master-data.article-policy.write'),
  );
  // The two owner commands have independent grants, checked again at review and confirm.
  protected readonly editor = pimEditor(
    this.id,
    'master-data.article.read',
    () => this.canLifecycle() || this.canPolicy(),
    readArticleManagement,
  );
  protected readonly mode = linkedSignal({
    source: () => [this.id(), this.api.scopedContext()],
    computation: (): 'lifecycle' | 'policy' | null => null,
  });
  protected readonly syncing = linkedSignal({
    source: () => [this.expanded(), this.article(), this.api.scopedContext()],
    computation: () => false,
  });
  protected readonly invalid = signal(false);
  protected readonly form = new FormGroup({
    lifecycle: new FormControl<Lifecycle>('active', { nonNullable: true }),
    standardKind: new FormControl<StandardKind>('regular', {
      nonNullable: true,
    }),
    preferred: new FormControl(false, { nonNullable: true }),
    references: new FormControl('', { nonNullable: true }),
    reason: new FormControl('', { nonNullable: true }),
  });
  protected readonly facts = computed(() => {
    const value = this.editor.value();
    return value?.revision === this.article().revision ? value : null;
  });
  protected readonly policyMessage = computed<Message>(() => {
    if (this.syncing()) return 'busy';
    switch (this.editor.result()?.kind) {
      case 'ready':
        return 'pimRevisionChanged';
      case 'denied':
        return 'pimPolicyDenied';
      case 'unavailable':
        return 'pimPolicyUnavailable';
      default:
        return 'busy';
    }
  });

  protected edit(mode: 'lifecycle' | 'policy') {
    const facts = this.facts();
    if (!facts || !this.editor.canWrite()) return;
    this.form.reset({
      lifecycle: facts.lifecycle,
      standardKind: facts.standardKind,
      preferred: facts.preferred,
      references: facts.references.join('\n'),
    });
    this.invalid.set(false);
    this.mode.set(mode);
    afterNextRender(
      () => this.editField()?.nativeElement.querySelector('select')?.focus(),
      {
        injector: this.injector,
      },
    );
  }

  protected cancelEdit(heading: HTMLElement) {
    this.editor.draft.set(null);
    this.clearEdit();
    heading.focus();
  }

  private clearEdit() {
    this.form.reset();
    this.mode.set(null);
  }

  protected review() {
    const facts = this.facts();
    const mode = this.mode();
    if (!facts || !this.editor.canWrite() || !mode) return;
    const { lifecycle, standardKind, preferred, references, reason } =
      this.form.getRawValue();
    const note = reason.trim();
    const expected_revision = facts.revision;
    const revision = `${this.t()('revision')}: ${expected_revision}`;
    const codes = references
      .split('\n')
      .map((code) => code.trim().toUpperCase().replace(/ +/g, ' '))
      .filter(Boolean);
    this.invalid.set(true);
    if (mode === 'lifecycle') {
      if (
        !this.canLifecycle() ||
        !transitions[facts.lifecycle].includes(lifecycle) ||
        (['phase_out', 'obsolete', 'blocked'].includes(lifecycle) && !note)
      )
        return;
      this.editor.draft.set({
        label: 'pimEditLifecycle',
        details: [
          this.article().sku,
          revision,
          this.t()(lifecycleLabels[lifecycle]),
          note,
          this.t()('pimLifecycleHint'),
        ].filter(Boolean),
        method: 'POST',
        suffix: '/change-lifecycle',
        json: { expected_revision, lifecycle, reason: note || undefined },
        matches: (value) =>
          value.revision === expected_revision + 1 &&
          value.lifecycle === lifecycle &&
          (value.reason ?? '') === note &&
          (lifecycle === 'active' || !value.preferred),
      });
    } else {
      const desiredPreferred = facts.lifecycle === 'active' && preferred;
      if (
        !this.canPolicy() ||
        codes.length > 5 ||
        new Set(codes).size !== codes.length ||
        codes.some(
          (code) => !/^[A-Z]{2,10} [A-Z0-9 .:/_+-]{1,32}$/.test(code),
        ) ||
        (standardKind === 'regular' && codes.length) ||
        (standardKind === 'standard_part' && !codes.length)
      )
        return;
      this.editor.draft.set({
        label: 'pimEditPolicy',
        details: [
          this.article().sku,
          revision,
          this.t()(standardLabels[standardKind]),
          ...codes,
          this.t()(desiredPreferred ? 'pimPreferredYes' : 'pimPreferredNo'),
          note,
        ].filter(Boolean),
        method: 'POST',
        suffix: '/set-policy',
        json: {
          expected_revision,
          standard_kind: standardKind,
          standard_references: codes,
          preferred: desiredPreferred,
          reason: note || undefined,
        },
        matches: (value) =>
          value.revision === expected_revision + 1 &&
          value.standardKind === standardKind &&
          value.preferred === desiredPreferred &&
          value.references.length === codes.length &&
          codes.every((code) => value.references.includes(code)),
      });
    }
    this.invalid.set(false);
  }

  protected async save(heading: HTMLElement) {
    const draft = this.editor.draft();
    const article = this.article();
    const context = this.api.scopedContext();
    if (
      !draft ||
      !this.facts() ||
      this.syncing() ||
      !(draft.label === 'pimEditLifecycle'
        ? this.canLifecycle()
        : this.canPolicy())
    )
      return;
    this.syncing.set(true);
    this.clearEdit();
    heading.focus();
    const refreshed = await this.editor.save();
    if (
      this.api.scopedContext() !== context ||
      !this.expanded() ||
      this.article() !== article
    )
      return;
    if (refreshed && refreshed.revision !== article.revision) {
      const exact = await this.api.get(article.id);
      if (
        this.api.scopedContext() !== context ||
        !this.expanded() ||
        this.article() !== article
      )
        return;
      if ('article' in exact && exact.article.revision === refreshed.revision)
        this.refreshedArticle.emit(exact.article);
      else if (this.editor.outcome() === 'pimWriteSaved')
        this.editor.outcome.set('pimWriteUnconfirmed');
    }
    this.syncing.set(false);
  }
}
