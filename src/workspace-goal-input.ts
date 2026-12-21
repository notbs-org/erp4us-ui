import { orderPurchasingGrants } from './order-purchasing-api';
import { bomReadGrant } from './bom-explorer-api';
import { documentReadGrant } from './documents-api';
import { tagQuery } from './tag-values';
import { readTaggedHits, type TaggedHit } from './tag-search';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  HostListener,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
  TemplateRef,
  afterRenderEffect,
  Injector,
} from '@angular/core';
import { RequiredFields } from './required-fields';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmKbdImports } from '@spartan-ng/helm/kbd';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { HlmCommandImports } from '@spartan-ng/helm/command';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { BrnCommand } from '@spartan-ng/brain/command';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { Overlay } from '@angular/cdk/overlay';
import {
  NavigationEnd,
  NavigationStart,
  Router,
  RouterLink,
} from '@angular/router';
import {
  LucideArrowLeft,
  LucideChevronRight,
  LucideCornerDownLeft,
  LucideFilter,
  LucideListChecks,
  LucidePaperclip,
  LucideRotateCcw,
  LucideSearch,
  LucideSend,
  LucideShieldCheck,
  LucideSparkles,
  LucideTrash2,
  LucideX,
} from '@lucide/angular';
import { filter, map, startWith } from 'rxjs';
import { ArticleApi } from './article-api';
import { type CatalogArticle, readArticleCatalog } from './article-catalog-api';
import { lifecycleLabels } from './article-pim';
import { bomExplorerRoute } from './bom-explorer-api';
import {
  listPartners,
  partnerSearchQuery,
  partnersRoute,
  type PartnerReference,
} from './partner-api';
import { SearchCenter, type AssistantAbout } from './search-center';
import { WorkspaceConversation } from './workspace-assistant';
import { exactArticleName } from './article-query';
import { ArticleSearchEvidence } from './article-search-evidence';
import { BrowserIdentity } from './browser-identity';
import type { Message } from './messages';
import {
  classificationRoute,
  resolveClassification,
  validClassificationName,
  type ClassificationCandidate,
} from './article-classification-api';
import { PageSearch } from './page-search';
import type { ModuleManifest } from './navigation';
import { SearchHabits, searchDestinations } from './search-habits';
import { SearchRanking } from './search-ranking';
import { Values } from './values';
import { Preferences } from './preferences';
import { recordLinkScope, recordScopeQuery } from './record-links';
import {
  inboundMailRoute,
  mailGrants,
  searchMails,
  type MailHit,
} from './mail-api';
import {
  readRecordHits,
  recordNumberQuery,
  recordNumberTitles,
  type RecordHit,
} from './record-number-search';
import { quotationGrants } from './sales-quotation-api';
import { stockThresholdRoute } from './stock-threshold-api';
import { importAccept, importGrants } from './master-data-import-api';
import { documentGrants } from './documents-api';
import { inboxAccept, uploadToInbox } from './documents-inbox-upload';
import { RecordIcon } from './record-icon';
import { WorkspaceAssistant } from './workspace-assistant';
import { WorkspaceAttentionFeed } from './workspace-attention';
import { WorkspaceRecords } from './workspace-records';
import {
  deliveredUnitRead,
  deliveredUnitsRoute,
  readDeliveredUnits,
  serialSearchTerm,
} from './delivered-unit-api';
import { validAssistantQuestion } from './workspace-assistant-api';
import {
  missingWorkspaceField,
  parseWorkspaceGoal,
  type WorkspaceGoal,
} from './workspace-goal';
import type { MissingWorkspaceField } from './workspace-goal';
import { WorkspaceGoalNavigation } from './workspace-goal-navigation';
import { pilotQuote, pilotRead } from './workspace-intent-api';
import {
  bookmarkSearchTerm,
  catalogSearchTerm,
  extendedSearchRoute,
  parseSearchOptions,
} from './workspace-search-state';

// Only complete a typed command. Business identifiers and quantities must
// come from the user or a scoped owner read, never from a translated example.
const commands = [
  ['article-classes', 'browseArticleClasses'],
  ['compose-class', 'classCompose'],
  ['classified-articles', 'findArticlesByClassification'],
  ['assign-classification', 'assignmentGoal'],
  ['partners', 'partnerGoal'],
  ['sales-orders', 'salesWorkspaceGoal'],
  ['sales-quotations', 'quotationWorkspaceGoal'],
  ['confirmation', 'workspaceGoalConfirmationExample'],
  ['supplier-prices', 'supplierPricesGoal'],
  ['shortages', 'workspaceGoalShortagesExample'],
  ['saved-offers', 'workspaceSavedOffersExample'],
  ['bom-revision', 'bomGoal'],
  ['bom-explorer', 'bomFindGoal'],
  ['documents', 'documentsGoal'],
  ['kanban', 'kanbanGoal'],
  ['warehouses', 'warehouseGoalExample'],
] as const satisfies readonly (readonly [WorkspaceGoal['kind'], Message])[];

const clarifications = {
  'article-sku': { kind: 'article', message: 'workspaceGoalMissingSku' },
  'article-name': { kind: 'article', message: 'workspaceGoalMissingName' },
  'partner-query': { kind: 'partners', message: 'partnerSearchInvalid' },
  'stock-threshold': {
    kind: 'stock',
    message: 'workspaceGoalMissingThreshold',
  },
} as const satisfies Record<
  MissingWorkspaceField,
  {
    kind: WorkspaceGoal['kind'];
    message: Message;
  }
>;
type Clarification = (typeof clarifications)[MissingWorkspaceField];
// A business reference: one word of letters, digits and hyphens with a digit.
const mailReference = /^(?=.*\d)(?=.*[A-Za-z])[A-Za-z0-9][A-Za-z0-9-]{3,63}$/u;

interface SearchItem {
  index: number;
  kind:
    | 'page'
    | 'article'
    | 'partner'
    | 'record'
    | 'action'
    | 'ask'
    | 'task'
    | 'keyword';
  title: string;
  detail?: string;
  article?: CatalogArticle;
  partner?: PartnerReference;
  route?: unknown[];
  query?: Record<string, string>;
}
interface SearchGroup {
  key: string;
  title: string;
  more: boolean;
  items: SearchItem[];
}
interface PreviewLink {
  label: Message;
  route: unknown[];
  query: Record<string, string>;
}
type LiteralResult = Awaited<ReturnType<typeof readArticleCatalog>>;
// Verb-first goals in English and German, plus the German noun-first goals
// ("Lager finden …"), so an invalid goal never becomes a page search.
const goalPrefix =
  /^(?:find|show|browse|compose|assign|record|explain|open|(?:re)?order|which|check supplier confirmation for|prüfe die auftragsbestätigung für|finde|zeige|durchsuche|erfasse|erkläre|bestell(?:e)?|welche|(?:kundenaufträge|angebote|bestellungen|lager|stücklisten|dokumente) finden|kanban-nachschub öffnen)(?:\s|$)/iu;
// A sentence about one Sales order ("The customer no longer wants the rest of
// order SO-00000043") is for the assistant, not a catalog search.
const orderSentence = /^(?=.*\bSO-\d{8}\b)(?:\S+\s+){3,}\S+$/iu;
// The assistant's assembly commands name a bare order or assembly number
// ("Montage für Auftrag 42 anlegen", "Complete assembly 7", core#854).
const assemblySentence =
  /^(?=.*\b(?:montage\w*|assembl\w*)\b)(?=.*\d)(?:\S+\s+){2,}\S+$/iu;
const accountChange =
  /^(?:add .+ as |grant .+ to |(?:set|change) roles for .+ to |füge .+ als |gib .+ die rolle |ändere die rollen von .+ auf )/iu;

function requestedArticleTerm(text: string) {
  const command = /^([\p{L}\d][\p{L}\d .-]{0,80}) suchen[.!]?$/iu.exec(
    text.trim(),
  );
  if (!command) return null;
  const term = command[1].trim();
  return catalogSearchTerm(/^motoren$/iu.test(term) ? 'motor' : term);
}

@Component({
  selector: 'nabs-workspace-goal',
  providers: [WorkspaceConversation],
  imports: [
    RequiredFields,
    HlmButton,
    ReactiveFormsModule,
    NgTemplateOutlet,
    RouterLink,
    HlmKbdImports,
    HlmBadge,
    HlmCollapsibleImports,
    HlmCommandImports,
    HlmDialogImports,
    LucideChevronRight,
    LucideShieldCheck,
    LucideArrowLeft,
    LucideCornerDownLeft,
    LucideFilter,
    LucideListChecks,
    LucidePaperclip,
    LucideRotateCcw,
    LucideSearch,
    LucideSend,
    LucideSparkles,
    LucideTrash2,
    LucideX,
    ArticleSearchEvidence,
    RecordIcon,
    WorkspaceAssistant,
  ],
  template: `
    <button
      type="button"
      class="search-trigger"
      [hidden]="onHome()"
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K"
      (click)="openCenter()"
    >
      <svg class="search-icon" lucideSearch aria-hidden="true"></svg>
      <!-- The current search text stays visible while the dialog is closed. -->
      @if (question().trim(); as term) {
        <span class="trigger-text term"
          ><span class="sr-only">{{ placeholder() }}: </span
          ><bdi>{{ term }}</bdi></span
        >
      } @else {
        <span class="trigger-text">{{ placeholder() }}</span>
      }
      @if (assistantEnabled()) {
        <span class="trigger-ask" aria-hidden="true">
          <svg lucideSparkles></svg>{{ t()('searchTriggerAsk') }}
        </span>
      }
      <kbd hlmKbd class="shortcut" aria-hidden="true">{{
        t()('searchShortcut')
      }}</kbd>
    </button>
    <hlm-dialog
      [state]="dialogState()"
      [positionStrategy]="dialogPosition()"
      [aria-label]="t()('shellWorkspaceGoal')"
      (stateChanged)="dialogState.set($event)"
      (closed)="closed()"
    >
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="search-center"
        [class.conversing]="expanded()"
        [showCloseButton]="false"
        (keydown.escape)="$event.preventDefault(); back()"
      >
        <div hlmCommand class="palette" [filter]="keepAll">
          <div class="center-head">
            @if (canGoBack() && !picker()) {
              <button
                type="button"
                hlmBtn
                variant="ghost"
                size="icon"
                [attr.aria-label]="t()('searchBack')"
                [title]="t()('searchBack')"
                (click)="back()"
              >
                <svg lucideArrowLeft aria-hidden="true"></svg>
              </button>
            } @else {
              <svg class="lead" lucideSearch aria-hidden="true"></svg>
            }
            @if (expanded()) {
              <span class="chat-title">
                <svg lucideSparkles aria-hidden="true"></svg>
                {{ t()('assistantTitle') }}
              </span>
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
                  {{ t()('assistantClear') }}
                </button>
              }
            } @else if (pageScoped() && !picker()) {
              <span
                hlmBadge
                variant="secondary"
                class="scope-chip"
                [title]="pageLabel()"
              >
                <span class="scope-label">{{ pageLabel() }}</span>
                <button
                  type="button"
                  [attr.aria-label]="t()('searchLeaveScope')"
                  [title]="t()('searchLeaveScope')"
                  (click)="leaveScope()"
                >
                  <svg lucideX aria-hidden="true"></svg>
                </button>
              </span>
            }
            @if (picker(); as selection) {
              <form
                role="search"
                class="reference-picker"
                (submit)="
                  $event.preventDefault(); selection.search(goalInput.value)
                "
              >
                <input
                  #goalInput
                  type="text"
                  class="goal-input"
                  autocomplete="off"
                  required
                  [placeholder]="t()(selection.label)"
                  [attr.aria-label]="t()(selection.label)"
                  (input)="selection.reset()"
                />
                <button
                  type="submit"
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  [attr.aria-label]="t()('articleSearchSubmit')"
                >
                  <svg lucideSearch aria-hidden="true"></svg>
                </button>
              </form>
            } @else if (!expanded()) {
              <form
                role="search"
                [attr.aria-label]="t()('shellWorkspaceGoal')"
                (submit)="$event.preventDefault(); enter()"
              >
                <label class="sr-only" for="workspace-goal">{{
                  t()('workspaceGoalLabel')
                }}</label>
                <input
                  #goalInput
                  id="workspace-goal"
                  class="goal-input"
                  [formControl]="input"
                  [attr.maxlength]="assistantEnabled() ? 600 : 560"
                  autocomplete="off"
                  spellcheck="false"
                  enterkeyhint="go"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-controls="search-results"
                  [attr.aria-expanded]="items().length > 0"
                  [attr.aria-activedescendant]="
                    active() >= 0 ? 'search-item-' + active() : null
                  "
                  [placeholder]="
                    pageScoped()
                      ? t()('searchPagePlaceholder')
                      : t()('workspaceGoalPlaceholder')
                  "
                  [readOnly]="busy()"
                  [attr.aria-describedby]="
                    noticeMessage()
                      ? 'workspace-goal-instructions workspace-goal-notice'
                      : 'workspace-goal-instructions'
                  "
                  [attr.aria-invalid]="invalidInput() || null"
                  (keydown)="navigate($event)"
                  (input)="editQuery()"
                />
                <span class="sr-only" id="workspace-goal-instructions">{{
                  t()(
                    literalSearchEnabled()
                      ? 'articleSearchLiteralHint'
                      : 'catalogQuery'
                  )
                }}</span>
              </form>
              <ng-container [ngTemplateOutlet]="attachment" />
            }
            <ng-template #attachment>
              @if (canImport() || canFile()) {
                <input
                  #importFile
                  class="sr-only"
                  type="file"
                  tabindex="-1"
                  aria-hidden="true"
                  [accept]="attachAccept()"
                  (change)="attach(importFile)"
                />
                <button
                  type="button"
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  [title]="t()(attachLabel())"
                  [disabled]="busy() || filing() || assistant()?.working()"
                  (click)="importFile.click()"
                >
                  <svg lucidePaperclip aria-hidden="true"></svg>
                  <span class="sr-only">{{ t()(attachLabel()) }}</span>
                </button>
              }
            </ng-template>
            <button
              type="button"
              class="close-key"
              [title]="t()('shellClose')"
              (click)="closeCenter()"
            >
              <span class="sr-only">{{ t()('shellClose') }}</span><kbd
                hlmKbd
                aria-hidden="true"
                >Esc</kbd
              >
            </button>
          </div>
          <div class="center-body" [class.with-preview]="hasPreviewResults()">
            @if (
              !picker() && !expanded() && pageScoped() && pageFilters();
              as filters
            ) {
              <form
                class="page-filters"
                [attr.aria-label]="t()('searchFilterPage')"
                (submit)="$event.preventDefault(); applyPage()"
              >
                <ng-container [ngTemplateOutlet]="filters" />
                <div class="actions">
                  <button hlmBtn type="submit" [disabled]="busy()">
                    <svg lucideFilter aria-hidden="true"></svg>
                    {{ t()('applyFilters') }}
                  </button>
                  <button
                    hlmBtn
                    variant="outline"
                    type="button"
                    [disabled]="busy()"
                    (click)="clearPage()"
                  >
                    <svg lucideRotateCcw aria-hidden="true"></svg>
                    {{ t()('catalogClear') }}
                  </button>
                </div>
              </form>
            }
            <div class="results">
              <p
                id="workspace-goal-notice"
                class="feedback"
                [class.error]="invalidInput()"
                aria-live="polite"
                aria-atomic="true"
              >
                @if (noticeMessage(); as message) {
                  {{ t()(message) }}
                }
              </p>
              <section
                class="conversation"
                aria-labelledby="workspace-conversation-heading"
                [hidden]="!expanded()"
              >
                <h2 id="workspace-conversation-heading" class="sr-only">
                  {{ t()('workspaceConversation') }}
                </h2>
                @if (assistantEnabled()) {
                  <nabs-workspace-assistant
                    [open]="expanded()"
                    (focusPrompt)="focusInput()"
                    (draft)="input.setValue($event); focusInput()"
                    (cleared)="input.reset(); startAssistance(); focusInput()"
                  />
                }
              </section>
              @if (picker(); as selection) {
                <ng-container [ngTemplateOutlet]="selection.results" />
              } @else if (!expanded()) {
                @if (literalAnswer(); as answer) {
                  <section aria-labelledby="workspace-article-results">
                    <h3 id="workspace-article-results" class="group-title">
                      {{ t()('articleSearchResults') }}
                    </h3>
                    <nabs-article-search-evidence
                      [matches]="answer.matches"
                      [hasMore]="false"
                      [filter]="null"
                      [literalQuery]="answer.query"
                      [scopeLabel]="answer.scopeLabel"
                      [evidenceCurrent]="literalEvidenceCurrent"
                    />
                  </section>
                }
                @if (currentLiteralAttempt(); as attempt) {
                  <a
                    hlmBtn
                    variant="outline"
                    class="full-search"
                    [routerLink]="searchRoute"
                    [queryParams]="navigation.searchParams(attempt.query)"
                    [info]="navigation.searchInfo(attempt.query)"
                  >
                    {{ t()('showAllSearchResults') }}
                  </a>
                }
                @if (clarification()?.kind === 'stock') {
                  <a hlmBtn variant="outline" [routerLink]="stockRoute">
                    {{ t()('workspaceGoalStockForm') }}
                  </a>
                }
                <div
                  hlmCommandList
                  id="search-results"
                  class="max-h-none"
                  [attr.aria-label]="t()('searchSuggestions')"
                >
                  @for (group of groups(); track group.key) {
                    <div
                      hlmCommandGroup
                      class="group"
                      [attr.aria-labelledby]="'group-' + group.key"
                    >
                      <div class="group-heading">
                        <span
                          hlmCommandGroupLabel
                          class="group-title"
                          [id]="'group-' + group.key"
                        >
                          {{ group.title }}
                          @if (group.more) {
                            · {{ t()('searchMore') }}
                          }
                        </span>
                        @if (group.key === 'frequentSearch') {
                          <button
                            type="button"
                            hlmBtn
                            variant="ghost"
                            size="icon-xs"
                            [attr.aria-label]="t()('resetFrequentSearch')"
                            [title]="t()('resetFrequentSearch')"
                            (click)="resetFrequent()"
                          >
                            <svg lucideRotateCcw aria-hidden="true"></svg>
                          </button>
                        }
                      </div>
                      @for (item of group.items; track item.index) {
                        <button
                          hlmCommandItem
                          class="item"
                          [id]="'search-item-' + item.index"
                          [value]="'' + item.index"
                          (mousemove)="active.set(item.index)"
                          (mousedown)="$event.preventDefault()"
                          (click)="run(item)"
                        >
                          <span class="item-icon" aria-hidden="true">
                            @switch (item.kind) {
                              @case ('keyword') {
                                <svg lucideSearch></svg>
                              }
                              @case ('article') {
                                <nabs-record-icon kind="article" />
                              }
                              @case ('partner') {
                                <nabs-record-icon kind="partner" />
                              }
                              @case ('record') {
                                <nabs-record-icon [kind]="recordRoute(item)" />
                              }
                              @case ('task') {
                                <svg lucideListChecks></svg>
                              }
                              @case ('ask') {
                                <svg lucideSparkles></svg>
                              }
                              @case ('page') {
                                <svg lucideFilter></svg>
                              }
                              @default {
                                <svg lucideCornerDownLeft></svg>
                              }
                            }
                          </span>
                          <span class="item-text">
                            <bdi>{{ item.title }}</bdi>
                            @if (item.detail) {
                              <small
                                ><bdi>{{ item.detail }}</bdi></small
                              >
                            }
                          </span>
                          <kbd hlmKbd class="item-hint" aria-hidden="true"
                            >↵</kbd
                          >
                        </button>
                      }
                    </div>
                  }
                </div>
                @if (!input.value.trim() && !pageScoped() && shortcuts()) {
                  <div
                    hlmCollapsible
                    class="group shortcuts"
                    [expanded]="!items().length && !attention.enabled()"
                  >
                    <button
                      hlmCollapsibleTrigger
                      type="button"
                      class="fold-trigger group-title"
                    >
                      <svg lucideChevronRight aria-hidden="true"></svg>
                      {{ t()('workspaceWorkflowLinks') }}
                    </button>
                    <hlm-collapsible-content>
                      <ng-container [ngTemplateOutlet]="shortcuts()!" />
                    </hlm-collapsible-content>
                  </div>
                }
                @if (history().length) {
                  <div hlmCollapsible class="group">
                    <button
                      hlmCollapsibleTrigger
                      type="button"
                      class="fold-trigger group-title"
                    >
                      <svg lucideChevronRight aria-hidden="true"></svg>
                      {{ t()('assistantRecentGoals') }}
                    </button>
                    <hlm-collapsible-content>
                      <ol class="history">
                        @for (entry of history(); track entry) {
                          <li>
                            <bdi>{{ entry.text }}</bdi> —
                            {{ t()(entry.message) }}
                          </li>
                        }
                      </ol>
                    </hlm-collapsible-content>
                  </div>
                }
              }
            </div>
            @if (preview(); as item) {
              <aside class="preview" aria-live="polite">
                <p class="eyebrow">
                  {{
                    t()(item.kind === 'article' ? 'searchArticle' : 'partners')
                  }}
                </p>
                <h2>
                  <bdi>{{ item.name }}</bdi>
                </h2>
                <p class="code">
                  <bdi>{{ item.code }}</bdi>
                </p>
                @if (item.facts.length) {
                  <dl>
                    @for (fact of item.facts; track fact.label) {
                      <dt>{{ t()(fact.label) }}</dt>
                      <dd>{{ fact.value }}</dd>
                    }
                  </dl>
                }
                <div class="actions">
                  @for (
                    link of item.links;
                    track link.label;
                    let first = $first
                  ) {
                    <a
                      hlmBtn
                      size="sm"
                      [variant]="first ? 'default' : 'outline'"
                      [routerLink]="link.route"
                      [queryParams]="link.query"
                      (click)="closeCenter()"
                      >{{ t()(link.label) }}</a
                    >
                  }
                </div>
              </aside>
            }
          </div>
          @if (expanded()) {
            <form
              class="composer"
              (submit)="$event.preventDefault(); sendFollowUp()"
            >
              <textarea
                #goalInput
                id="workspace-goal"
                [formControl]="input"
                [attr.aria-label]="t()('searchFollowUp')"
                [placeholder]="t()('searchFollowUp')"
                [attr.aria-invalid]="invalidInput() || null"
                [attr.aria-describedby]="
                  noticeMessage() ? 'workspace-goal-notice' : null
                "
                [readOnly]="assistant()?.working()"
                rows="2"
                maxlength="600"
                enterkeyhint="send"
                (input)="notice.set(null)"
                (keydown)="composerKey($event)"
              ></textarea>
              <ng-container [ngTemplateOutlet]="attachment" />
              <button
                type="submit"
                hlmBtn
                class="send"
                [attr.aria-label]="t()('assistantSend')"
                [disabled]="!question().trim() || assistant()?.working()"
              >
                <svg lucideSend aria-hidden="true"></svg>
                <span>{{ t()('assistantSend') }}</span>
              </button>
            </form>
          } @else if (!picker()) {
            <div class="center-foot">
              <span hlmKbdGroup
                ><kbd hlmKbd>↑</kbd><kbd hlmKbd>↓</kbd>
                {{ t()('searchKeysSelect') }}</span
              >
              <span hlmKbdGroup
                ><kbd hlmKbd>↵</kbd> {{ t()('searchKeysOpen') }}</span
              >
              @if (assistantEnabled() && assistant()) {
                <span hlmKbdGroup
                  ><kbd hlmKbd>{{ t()('searchCtrl') }}</kbd
                  ><kbd hlmKbd>↵</kbd> {{ t()('searchKeysAsk') }}</span
                >
              }
              <span hlmKbdGroup
                ><kbd hlmKbd>Esc</kbd> {{ t()('searchBack') }}</span
              >
              <span class="foot-scope">
                <svg lucideShieldCheck aria-hidden="true"></svg>
                {{ t()('searchVerifiedScope') }}</span
              >
            </div>
          }
        </div>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
  styleUrl: './workspace-conversation-compact.css',
  styles: `
    :host {
      display: block;
      min-inline-size: 0;
    }

    /* The search entry at the header's right, with the accent on its edge;
       Ctrl+K or a click opens the palette in the middle. */
    .search-trigger {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      inline-size: 100%;
      min-block-size: 38px;
      padding-inline: var(--space-3) var(--space-2);
      border: var(--border-width) solid
        color-mix(in srgb, var(--accent) 45%, var(--edge-strong));
      border-radius: var(--radius-lg);
      color: var(--muted);
      background: var(--surface);
      box-shadow:
        0 1px 2px rgb(16 24 40 / 6%),
        0 0 0 3px color-mix(in srgb, var(--accent) 10%, transparent);
      font-weight: 400;
      text-align: start;
      cursor: text;
      transition:
        border-color 0.15s ease,
        box-shadow 0.15s ease;
    }
    .search-trigger:hover,
    .search-trigger:focus-visible {
      border-color: var(--accent);
      box-shadow:
        0 1px 2px rgb(16 24 40 / 6%),
        0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent);
    }
    .search-trigger:focus-visible {
      outline: var(--focus-width) solid var(--focus);
      outline-offset: 2px;
    }
    .search-icon {
      flex: none;
      inline-size: 1.15rem;
      block-size: 1.15rem;
      color: var(--accent);
    }
    .trigger-text {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .trigger-text.term {
      color: var(--ink);
    }
    .trigger-ask {
      display: inline-flex;
      flex: none;
      align-items: center;
      gap: var(--space-1);
      padding: 0.1rem var(--space-2);
      border-radius: 999px;
      color: var(--accent);
      background: var(--accent-soft);
      font-size: 0.78rem;
      font-weight: 600;
    }
    .trigger-ask svg {
      inline-size: 0.85rem;
      block-size: 0.85rem;
    }
    .search-trigger .shortcut {
      flex: none;
    }
    @container (max-width: 1300px) {
      .trigger-ask {
        display: none;
      }
    }

    /* The palette: a spartan Dialog with a spartan Command inside. */
    .search-center {
      display: flex;
      flex-direction: column;
      gap: 0;
      inline-size: min(60rem, calc(100vw - 2rem));
      max-inline-size: none;
      max-block-size: calc(100dvh - 7rem);
      padding: 0;
      overflow: hidden;
      border-radius: calc(var(--radius-lg) * 1.5);
      box-shadow:
        0 24px 64px rgb(16 24 40 / 28%),
        0 0 0 1px var(--edge);
      font-size: 0.95rem;
    }
    .search-center.conversing {
      block-size: min(46rem, calc(100dvh - 7rem));
    }
    .palette {
      flex: 1;
      min-block-size: 0;
      padding: 0;
      border-radius: 0;
      background: transparent;
    }

    .center-head {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-block-size: 3.75rem;
      padding: var(--space-2) var(--space-3);
      border-block-end: var(--border-width) solid var(--edge);
    }
    .center-head form {
      display: flex;
      flex: 1;
      align-items: center;
      min-inline-size: 0;
    }
    .goal-input {
      flex: 1;
      min-inline-size: 0;
      inline-size: 100%;
      min-block-size: 2.5rem;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--ink);
      font: inherit;
      font-size: 1.2rem;
    }
    .goal-input::placeholder {
      color: var(--muted);
    }
    .goal-input:focus-visible {
      outline: none;
    }
    .lead {
      flex: none;
      inline-size: 1.3rem;
      block-size: 1.3rem;
      margin-inline: var(--space-2);
      color: var(--accent);
    }
    .chat-title {
      display: flex;
      flex: 1;
      align-items: center;
      gap: var(--space-2);
      font-size: 1.1rem;
      font-weight: 600;
    }
    .chat-title svg {
      color: var(--accent);
    }
    .close-key {
      flex: none;
      padding: var(--space-1);
      border: 0;
      background: none;
      cursor: pointer;
    }
    .scope-chip {
      flex: 0 1 auto;
      gap: var(--space-1);
      max-inline-size: 45%;
      min-inline-size: 0;
      padding-inline: var(--space-3) var(--space-1);
      color: var(--accent);
      background: var(--accent-soft);
      font-size: 0.85rem;
      white-space: nowrap;
    }
    .scope-label {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .scope-chip button {
      display: inline-grid;
      place-items: center;
      min-block-size: 1.5rem;
      padding: 0 var(--space-1);
      border: 0;
      color: inherit;
      background: transparent;
      cursor: pointer;
    }
    .scope-chip svg {
      inline-size: 0.9rem;
      block-size: 0.9rem;
    }

    .center-body {
      display: grid;
      flex: 1;
      grid-template-columns: minmax(0, 1fr);
      min-block-size: 0;
      overflow: hidden;
    }
    .center-body:has(.page-filters) {
      grid-template-rows: auto minmax(0, 1fr);
    }
    @media (width > 760px) {
      .center-body.with-preview {
        grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
      }
      .with-preview .results {
        min-block-size: min(18rem, 40dvh);
      }
    }
    .results {
      overflow: auto;
      padding: var(--space-2);
      overflow-wrap: anywhere;
      overscroll-behavior: contain;
    }
    .results .feedback {
      margin: var(--space-2) var(--space-3);
      color: var(--muted);
    }
    .results .feedback.error {
      color: var(--danger);
    }
    .results .feedback:empty {
      display: none;
    }
    .group {
      display: block;
      padding-block: var(--space-1);
    }
    .group-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-inline-end: var(--space-1);
    }
    .group-title,
    .preview .eyebrow {
      display: block;
      margin: var(--space-2) var(--space-3) var(--space-1);
      color: var(--muted);
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .fold-trigger.group-title {
      display: inline-flex;
      min-block-size: 2rem;
      margin-block: var(--space-1) 0;
    }
    .item {
      gap: var(--space-3);
      min-block-size: 2.75rem;
      padding: var(--space-1) var(--space-3);
      border: 0;
      border-radius: var(--radius);
      color: var(--ink);
      background: transparent;
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    .item[data-selected] {
      background: var(--accent-soft);
      box-shadow: inset 3px 0 0 var(--accent);
    }
    .item-icon {
      display: grid;
      flex: none;
      place-items: center;
      inline-size: 2rem;
      block-size: 2rem;
      border: var(--border-width) solid var(--edge);
      border-radius: var(--radius-sm);
      color: var(--accent);
      background: var(--nav);
    }
    .item-icon svg {
      inline-size: 1rem;
      block-size: 1rem;
    }
    .item-text {
      flex: 1;
      min-inline-size: 0;
    }
    .item-text small {
      display: block;
      color: var(--muted);
      font-size: 0.8rem;
    }
    .item:not([data-selected]) .item-hint {
      visibility: hidden;
    }

    .page-filters {
      grid-column: 1 / -1;
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: var(--space-2);
      padding: var(--space-3) var(--space-4);
      border-block-end: var(--border-width) solid var(--edge);
      background: var(--nav);
      font-size: 0.9rem;
    }
    .page-filters .actions {
      display: flex;
      gap: var(--space-2);
      margin: 0;
    }
    .shortcuts:not(:has(a)) {
      display: none;
    }
    .shortcuts hlm-collapsible-content {
      padding: var(--space-1) var(--space-3);
    }
    .conversation {
      padding: var(--space-2);
    }
    .full-search {
      margin: var(--space-2) var(--space-3);
    }
    .history {
      margin: 0;
      padding-inline-start: var(--space-6);
      color: var(--muted);
    }

    .preview {
      contain: size;
      overflow: auto;
      overflow-wrap: anywhere;
      padding: var(--space-5);
      border-inline-start: var(--border-width) solid var(--edge);
      background: var(--nav);
    }
    .preview .eyebrow {
      margin-inline: 0;
    }
    .preview h2 {
      margin: var(--space-1) 0 0;
      font-size: 1.3rem;
      line-height: 1.3;
    }
    .preview .code {
      margin: var(--space-1) 0 var(--space-4);
      color: var(--muted);
      font-family: var(--font-mono);
    }
    .preview dl {
      display: grid;
      grid-template-columns: fit-content(50%) minmax(0, 1fr);
      gap: var(--space-1) var(--space-4);
      margin: 0 0 var(--space-4);
    }
    .preview dt {
      color: var(--muted);
    }
    .preview dd {
      margin: 0;
    }
    .preview .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    .composer {
      display: flex;
      align-items: end;
      gap: var(--space-2);
      margin: var(--space-2) var(--space-4) var(--space-4);
      padding: var(--space-2);
      border: var(--border-width) solid var(--edge-strong);
      border-radius: var(--radius-lg);
      background: var(--nav);
    }
    .composer:focus-within {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--accent-soft);
    }
    .composer textarea {
      flex: 1;
      field-sizing: content;
      min-inline-size: 0;
      min-block-size: 3rem;
      max-block-size: 20dvh;
      padding: var(--space-1);
      border: 0;
      resize: none;
      color: var(--ink);
      background: transparent;
      font: inherit;
      font-size: 1.05rem;
    }
    .composer textarea:focus-visible {
      outline: none;
    }

    .center-foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2) var(--space-4);
      padding: var(--space-2) var(--space-4);
      border-block-start: var(--border-width) solid var(--edge);
      color: var(--muted);
      background: var(--nav);
      font-size: 0.78rem;
    }
    .foot-scope {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      margin-inline-start: auto;
    }
    .foot-scope svg {
      inline-size: 0.9rem;
      block-size: 0.9rem;
      color: var(--accent);
    }

    @media (any-pointer: coarse) {
      .item,
      .fold-trigger.group-title {
        min-block-size: 44px;
      }
      .scope-chip button {
        min-inline-size: 44px;
        min-block-size: 44px;
      }
    }

    @media (max-width: 760px) {
      .search-trigger {
        min-block-size: 44px;
        padding-inline: var(--space-2);
      }
      .search-trigger .shortcut,
      .trigger-ask,
      .center-foot,
      .preview {
        display: none;
      }
      .search-center,
      .search-center.conversing {
        inline-size: 100vw;
        block-size: 100dvh;
        max-block-size: 100dvh;
        border-radius: 0;
      }
      .center-head:has(> .scope-chip) {
        display: grid;
        grid-template-columns: 44px minmax(0, 1fr) auto auto;
        gap: var(--space-1);
      }
      .center-head:has(> .scope-chip) .lead {
        justify-self: center;
      }
      .scope-chip {
        justify-self: start;
        max-inline-size: 100%;
      }
      .scope-chip + form {
        grid-column: 1 / -1;
        grid-row: 2;
      }
      .goal-input {
        font-size: max(1rem, 16px);
      }
      .center-body:has(.page-filters) {
        display: block;
        overflow: auto;
      }
    }

    @media (width > 760px) and (max-height: 34rem) {
      .search-center {
        max-block-size: calc(100dvh - 2 * var(--space-2));
      }
      .center-foot {
        display: none;
      }
      .page-filters {
        max-block-size: 35dvh;
        overflow: auto;
      }
    }
  `,
})
export class WorkspaceGoalInput {
  private readonly api = inject(ArticleApi);
  readonly modules = input.required<readonly ModuleManifest[]>();
  private readonly habits = inject(SearchHabits);
  private readonly ranking = inject(SearchRanking).session;
  private readonly destinations = computed(() =>
    searchDestinations(this.modules()).filter(
      ({ id }) => id !== 'products' || this.api.canSearchArticles(),
    ),
  );
  protected readonly navigation = inject(WorkspaceGoalNavigation);
  /** The record's route names its type for the symbol. */
  protected recordRoute(item: SearchItem) {
    const [route] = item.route ?? [];
    return typeof route === 'string' ? route : null;
  }
  private readonly router = inject(Router);
  private readonly preferences = inject(Preferences);
  private readonly format = inject(Values).format;
  readonly t = this.preferences.t;
  protected readonly expanded = signal(false);
  protected readonly interacting = signal(false);
  /** The workflow links shown while nothing is typed. */
  readonly shortcuts = input<TemplateRef<unknown> | null>(null);
  protected readonly dialogState = signal<BrnDialogState>('closed');
  private readonly overlay = inject(Overlay);
  private readonly phone = signal(false);
  protected readonly dialogPosition = computed(() =>
    this.phone()
      ? this.overlay.position().global().top('0').centerHorizontally()
      : this.overlay.position().global().top('5rem').centerHorizontally(),
  );
  // Results come from the owners; the command list never filters them.
  protected readonly keepAll = () => true;
  private readonly command = viewChild(BrnCommand);
  private readonly goalInput =
    viewChild<ElementRef<HTMLInputElement | HTMLTextAreaElement>>('goalInput');
  private readonly searchCenter = inject(SearchCenter);
  protected readonly attention = inject(WorkspaceAttentionFeed);
  private readonly records = inject(WorkspaceRecords);
  protected readonly picker = this.searchCenter.picker;
  private readonly live = signal<{
    query: string;
    articles: CatalogArticle[];
    articlesMore: boolean;
    partners: PartnerReference[];
    partnersMore: boolean;
    records: RecordHit[];
    recordsMore: boolean;
    classes: ClassificationCandidate[];
    mails: MailHit[];
    tagged?: TaggedHit[];
  } | null>(null);
  private liveTimer?: ReturnType<typeof setTimeout>;
  private liveRequest?: AbortController;
  protected readonly history = signal<
    readonly { text: string; message: Message }[]
  >([]);
  private readonly pageContext = inject(PageSearch).context;
  private readonly pageSearch = computed(() => {
    const context = this.pageContext();
    return context && (context.available?.() ?? true) ? context : null;
  });
  // The page scope can be left for one search; it returns with the next page.
  protected readonly pageScoped = linkedSignal(() => !!this.pageSearch());
  protected readonly pageLabel = computed(() => {
    const context = this.pageSearch();
    return context ? this.t()(context.label) : '';
  });
  protected readonly placeholder = computed(() => {
    const placeholder = this.pageSearch()?.placeholder;
    return this.t()(placeholder ?? 'workspaceGoalPlaceholder');
  });
  protected readonly pageFilters = computed(() =>
    this.pageSearch()?.filters?.(),
  );
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );
  protected readonly onHome = computed(
    () => this.url().split(/[?#]/u)[0] === '/',
  );
  protected readonly canGoBack = computed(
    () => this.expanded() || this.question().trim() !== '',
  );
  private readonly showSuggestions = computed(
    () =>
      this.interacting() &&
      !this.picker() &&
      !this.expanded() &&
      !this.question().trim(),
  );
  protected readonly groups = computed(() => {
    if (this.expanded() || this.picker()) return [];
    const t = this.t();
    const text = this.question().trim();
    const live = this.live();
    const scope = recordScopeQuery(this.api.grant()) ?? {};
    let index = 0;
    const groups: SearchGroup[] = [];
    const add = (
      key: string,
      title: string,
      items: Omit<SearchItem, 'index'>[],
      more = false,
    ) => {
      if (items.length)
        groups.push({
          key,
          title,
          more,
          items: items.map((item) => ({ ...item, index: index++ })),
        });
    };
    if (this.pageScoped() && text && this.isPageQuery(text))
      add('page', t('searchOnThisPage'), [
        {
          kind: 'page',
          title: `${t('searchPageFor')} “${text}”`,
          detail: this.pageLabel(),
        },
      ]);
    if (live && live.query === text) {
      const [record] = live.records;
      if (record)
        add(
          'records',
          t(recordNumberTitles[record.kind]),
          live.records.map((hit) => ({
            kind: 'record',
            title: hit.number,
            detail: hit.detail,
            route: hit.route,
            query: hit.query,
          })),
          live.recordsMore,
        );
      add(
        'articles',
        t('products'),
        live.articles.map((article) => ({
          kind: 'article',
          title: article.sku,
          detail: article.name,
          article,
          route: ['/products', article.id],
          query: scope,
        })),
        live.articlesMore,
      );
      add(
        'partners',
        t('partners'),
        live.partners.map((partner) => ({
          kind: 'partner',
          title: partner.name,
          detail: partner.code,
          partner,
          route: [partnersRoute, partner.id],
          query: scope,
        })),
        live.partnersMore,
      );
      // Canonical names and synonyms find their article classes.
      add(
        'classes',
        t('articleClasses'),
        live.classes.map((candidate) => ({
          kind: 'record',
          title: candidate.label,
          detail: `${t('revision')} ${candidate.revision}`,
          route: [
            classificationRoute,
            candidate.id,
            'revisions',
            String(candidate.revision),
          ],
          query: scope,
        })),
      );
      const tag = tagQuery(live.query);
      if (tag)
        add(
          'tagged',
          `${t('tagSearchGroup')} #${tag}`,
          (live.tagged ?? []).map((hit) => ({
            kind: 'record',
            title: hit.title,
            detail: `${t(hit.kind)} · ${hit.detail}`,
            route: hit.route,
            query: hit.query,
          })),
        );
      add(
        'mails',
        t('searchMails'),
        live.mails.map((mail) => ({
          kind: 'record',
          title: mail.subject,
          detail: `${mail.from} · ${this.format().instant(mail.receivedAt)}`,
          route: [inboundMailRoute, mail.id],
          query: scope,
        })),
      );
    }
    if (this.showSuggestions()) {
      const today = this.pageScoped() ? [] : this.attention.today().items;
      if (today.length)
        add(
          'today',
          t('attentionToday'),
          today.map(({ count, label, route, query }) => ({
            kind: 'task',
            title: `${count.toLocaleString(this.preferences.locale())} ${t(label)}`,
            route: [route],
            query,
          })),
        );
      const path = this.url().split(/[?#]/u)[0];
      const [favorites, recent] = this.records.suggestions(
        path,
        this.pageScoped(),
      );
      const record = (
        entry: (typeof recent.items)[number],
      ): Omit<SearchItem, 'index'> => ({
        kind: 'record',
        title: entry.label,
        detail: t(entry.area),
        route: entry.route,
        query: entry.query,
      });
      const candidates = recent.items.map((entry) => ({
        count: this.habits.recordCounts().get(entry.key) ?? 0,
        item: record(entry),
      }));
      const page = this.pageScoped() ? this.pageSearch() : null;
      if (page || this.navigation.canOpenSearch()) {
        for (const { term, count } of this.habits.terms(page?.label ?? null)) {
          candidates.push({
            count,
            item: { kind: 'keyword', title: term, detail: t('reuseSearch') },
          });
        }
      }
      if (!this.pageScoped()) {
        for (const { id, label, route, area } of this.destinations()) {
          if (route === path) continue;
          candidates.push({
            count: this.habits.areaCounts().get(id) ?? 0,
            item: {
              kind: 'action',
              title: t(label),
              detail: area === label ? undefined : t(area),
              route: [route],
            },
          });
        }
      }
      const ranking = this.ranking();
      const frequent = candidates
        .filter(({ count }) => count >= 2)
        .sort(
          (a, b) =>
            b.count - a.count ||
            (ranking?.weight(b.item.route) ?? 0) -
              (ranking?.weight(a.item.route) ?? 0),
        )
        .slice(0, 2)
        .map(({ item }) => item);
      add(
        favorites.label,
        t(favorites.label),
        favorites.items.slice(0, 6 - index - frequent.length).map(record),
      );
      add('frequentSearch', t('frequentSearch'), frequent);
      add(
        recent.label,
        t(recent.label),
        candidates
          .map(({ item }) => item)
          .filter((item) => item.kind === 'record' && !frequent.includes(item))
          .slice(0, 6 - index),
      );
    } else if (text && !recordNumberQuery(text)) {
      add(
        'actions',
        t('searchActions'),
        this.matchingCommands()
          .slice(0, 4)
          .map(([, message]) => ({ kind: 'action', title: t(message) })),
      );
    }
    const askable =
      this.assistantEnabled() &&
      validAssistantQuestion(text) &&
      !parseWorkspaceGoal(text);
    if (text && askable)
      add('ask', t('searchAsk'), [
        { kind: 'ask', title: `${t('searchAskAssistant')} “${text}”` },
      ]);
    return groups;
  });
  protected readonly items = computed(() =>
    this.groups().flatMap((group) => group.items),
  );
  // A late owner response must never move Enter onto a different option,
  // but one that leaves the chosen option in its place keeps it chosen.
  protected readonly active = linkedSignal<readonly SearchItem[], number>({
    source: this.items,
    computation: (items, previous) => {
      const before = previous?.source[previous.value];
      const now = previous ? items[previous.value] : undefined;
      return before &&
        now &&
        before.kind === now.kind &&
        before.title === now.title &&
        before.detail === now.detail &&
        JSON.stringify([before.route, before.query]) ===
          JSON.stringify([now.route, now.query])
        ? now.index
        : -1;
    },
  });
  protected readonly hasPreviewResults = computed(
    () =>
      !this.expanded() &&
      this.items().some((item) => item.article || item.partner),
  );
  protected readonly preview = computed(() => {
    const item = this.items()[this.active()];
    const scope = recordScopeQuery(this.api.grant()) ?? {};
    if (item?.article) {
      const { article } = item;
      const facts: { label: Message; value: string }[] = [];
      if (article.management)
        facts.push({
          label: 'pimLifecycle',
          value: this.t()(lifecycleLabels[article.management.lifecycle]),
        });
      const links: PreviewLink[] = [
        { label: 'searchOpen', route: ['/products', article.id], query: scope },
      ];
      if (this.navigation.allowsGoal('bom-explorer'))
        links.push(
          {
            label: 'bomDirectory',
            route: [bomExplorerRoute],
            query: { ...scope, sku: article.sku },
          },
          {
            label: 'bomWhereUsed',
            route: [bomExplorerRoute, 'where-used', article.sku],
            query: scope,
          },
        );
      return {
        kind: 'article' as const,
        name: article.name,
        code: article.sku,
        facts,
        links,
      };
    }
    if (item?.partner) {
      const { partner } = item;
      return {
        kind: 'partner' as const,
        name: partner.name,
        code: partner.code,
        facts: partner.roles.length
          ? [
              {
                label: 'partnerRole' as Message,
                value: partner.roles.map((role) => this.t()(role)).join(', '),
              },
            ]
          : [],
        links: [
          {
            label: 'searchOpen' as Message,
            route: [partnersRoute, partner.id],
            query: scope,
          },
        ],
      };
    }
    return null;
  });
  private readonly identity = inject(BrowserIdentity);
  protected readonly assistantEnabled = computed(
    () => this.identity.available()?.workspaceAssistant === true,
  );
  protected readonly assistant = viewChild(WorkspaceAssistant);
  // A spreadsheet of customers, suppliers or articles goes to the assistant,
  // which answers with Master Data's dry run and a proposal to import it.
  protected readonly importAccept = importAccept;
  protected readonly canImport = computed(
    () =>
      this.assistantEnabled() &&
      (this.api.grant()?.permissions.includes(importGrants.check) ?? false),
  );

  // Any other file goes to the person's documents inbox; the assistant then
  // reads it with their rights and prepares an article (or what the typed
  // words ask for). Confirming files the document at the new record.
  protected readonly canFile = computed(
    () =>
      this.assistantEnabled() &&
      (this.api.grant()?.permissions.includes(documentGrants.upload) ??
        false) &&
      (this.api.grant()?.permissions.includes(documentGrants.read) ?? false),
  );
  protected readonly attachAccept = computed(() =>
    [this.canImport() ? importAccept : '', this.canFile() ? inboxAccept : '']
      .filter(Boolean)
      .join(','),
  );
  protected readonly attachLabel = computed(() =>
    this.canFile() ? 'assistantAttachFile' : 'assistantImportFile',
  );
  protected readonly filing = signal(false);

  protected async attach(picker: HTMLInputElement) {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file || this.busy() || this.filing() || this.assistant()?.working())
      return;
    const spreadsheet = /\.(csv|xlsx)$/iu.test(file.name.trim());
    this.startAssistance();
    this.expanded.set(true);
    this.active.set(-1);
    this.focusInput();
    if (spreadsheet && this.canImport()) {
      await this.assistant()?.ask(this.t()('assistantImportQuestion'), file);
      return;
    }
    const typed = this.input.value.replace(/[\r\n]+/g, ' ').trim();
    const question =
      typed && validAssistantQuestion(typed)
        ? typed
        : this.t()('assistantFromDocumentArticleAsk');
    const signal = AbortSignal.timeout(120_000);
    this.filing.set(true);
    const stored = await uploadToInbox(file, {
      headers: () => this.api.requestHeaders(),
      current: () => !signal.aborted && this.api.credentialStillCurrent(),
      signal,
    });
    this.filing.set(false);
    if (!('documentId' in stored)) {
      this.notice.set('assistantInboxUploadFailed');
      return;
    }
    this.input.reset();
    await this.assistant()?.ask(
      question,
      undefined,
      `${question}: ${file.name}`,
      {
        document_id: stored.documentId,
      },
    );
  }
  protected readonly stockRoute = stockThresholdRoute;
  protected readonly searchRoute = extendedSearchRoute;
  protected readonly nameSearch = this.navigation.onArticleNameSearch;
  protected readonly articleSearchAvailable = computed(() =>
    this.navigation.allowsGoal('article'),
  );
  protected readonly literalSearchEnabled = computed(
    () => this.identity.available()?.workspaceArticleSearch === true,
  );
  private readonly literalContext = computed(() => ({
    scope: this.api.scopedContext(),
    allowed: this.articleSearchAvailable(),
    enabled: this.literalSearchEnabled(),
  }));
  private readonly literalAttempt = signal<{
    context: ReturnType<WorkspaceGoalInput['literalContext']>;
    query: string;
    scopeLabel: string;
    result: LiteralResult | null;
  } | null>(null);
  private literalRequest?: AbortController;
  protected readonly currentLiteralAttempt = computed(() => {
    const attempt = this.literalAttempt();
    return attempt?.context === this.literalContext() ? attempt : null;
  });
  protected readonly literalAnswer = computed(() => {
    const attempt = this.currentLiteralAttempt();
    return attempt?.result && 'page' in attempt.result
      ? {
          matches: attempt.result.page.items.slice(0, 5),
          query: attempt.query,
          scopeLabel: attempt.scopeLabel,
          legacy: attempt.result.page.legacy,
        }
      : null;
  });
  protected readonly literalEvidenceCurrent = () =>
    this.literalAnswer() !== null && this.api.credentialStillCurrent();
  readonly input = new FormControl('', { nonNullable: true });
  protected readonly question = toSignal(this.input.valueChanges, {
    initialValue: this.input.value,
  });
  readonly busy = signal(false);
  readonly notice = signal<Message | Clarification | null>(null);
  readonly clarification = computed(() => {
    const notice = this.notice();
    return notice &&
      typeof notice !== 'string' &&
      this.navigation.allowsGoal(notice.kind)
      ? notice
      : null;
  });
  readonly noticeMessage = computed(() => {
    const attempt = this.currentLiteralAttempt();
    if (attempt) {
      const { result } = attempt;
      if (!result) return 'articleSearchPending';
      if ('error' in result) {
        if (result.error === 'denied') return 'articleSearchDenied';
        if (result.error === 'invalid') return 'articleSearchInvalid';
        return 'articleSearchUnavailable';
      }
      if (result.page.truncated) return 'articleSearchIncomplete';
      return result.page.items.length
        ? 'articleSearchFound'
        : 'articleSearchEmpty';
    }
    const notice = this.notice();
    if (typeof notice !== 'object' || notice === null) return notice;
    return this.clarification()?.message ?? 'workspaceGoalDenied';
  });
  readonly invalidInput = computed(() => {
    const notice = this.notice();
    return (
      notice === 'workspaceGoalEmpty' ||
      notice === 'assistantInputInvalid' ||
      notice === 'workspaceGoalClarify' ||
      this.noticeMessage() === 'articleSearchInvalid' ||
      this.clarification() !== null
    );
  });
  private readonly matchingCommands = computed(() => {
    const t = this.t();
    const allowed = commands.filter(
      ([kind]) =>
        this.navigation.allowsGoal(kind) &&
        (kind !== 'article-classes' ||
          !this.navigation.allowsGoal('classified-articles')),
    );
    // A generic verb alone must not match unrelated commands once the
    // user has also supplied a subject.
    const words = this.question()
      .toLocaleLowerCase()
      .split(/[^\p{L}\d]+/u)
      .filter((word) => word.length >= 3);
    if (!words.length) return [];
    return allowed.filter(([, message]) => {
      const label = t(message).toLocaleLowerCase();
      return words.every(
        (word) => label.includes(word) || label.includes(word.slice(0, 5)),
      );
    });
  });

  constructor() {
    // The highlighted option follows the keyboard model here: none is
    // chosen until the person moves to one, so Enter sends the text.
    afterRenderEffect(() => {
      const index = this.active();
      const command = this.command();
      this.items();
      if (command && command.keyManager.activeItemIndex !== index)
        command.keyManager.setActiveItem(index);
    });
    this.attention.watch(() => this.showSuggestions() && !this.pageScoped());
    const activeSearch = toSignal(
      this.router.events.pipe(
        filter(
          (event): event is NavigationEnd => event instanceof NavigationEnd,
        ),
        map((event) => event.urlAfterRedirects),
        startWith(this.router.url),
        map((url) => {
          const tree = this.router.parseUrl(url);
          const path = tree.root.children['primary']?.segments
            .map(({ path }) => path)
            .join('/');
          return path === extendedSearchRoute.slice(1)
            ? tree.queryParamMap
            : null;
        }),
      ),
    );
    const bookmark = computed(() => {
      const params = activeSearch();
      const selected = recordScopeQuery(this.api.grant());
      if (!params || !selected || !this.navigation.canOpenSearch()) return null;
      const scope = recordLinkScope(params);
      return scope &&
        scope !== 'invalid' &&
        scope.tenant_id === selected.tenant.toLowerCase() &&
        scope.organization_id === selected.organization.toLowerCase()
        ? (parseSearchOptions(params)?.query ?? null)
        : null;
    });
    effect(() => {
      this.api.scopedContext();
      this.stopLive();
      this.live.set(null);
      this.input.reset();
      this.notice.set(null);
      this.history.set([]);
      this.expanded.set(false);
      this.interacting.set(false);
    });
    // A page can change its search itself (chips, Clear filters); show its
    // current text whenever the dialog is closed.
    effect(() => {
      const query = this.pageSearch()?.query();
      untracked(() => {
        if (query !== undefined && this.dialogState() === 'closed')
          this.input.setValue(query);
      });
    });
    effect(() => {
      const context = this.pageSearch();
      untracked(() => {
        this.input.setValue(context?.query() ?? '');
        const q = this.router.parseUrl(this.router.url).queryParams['q'];
        // Reopening a shared link replays its keyword once the page has rendered.
        if (
          context?.url === 'shared' &&
          typeof q === 'string' &&
          bookmarkSearchTerm(q) &&
          context.query() !== q
        )
          setTimeout(() => {
            if (this.pageSearch() === context) context.search(q);
          });
      });
    });
    effect(() => {
      const term = bookmark();
      if (term !== null) this.input.setValue(term);
    });
    effect(() => {
      const context = this.literalContext();
      untracked(() => {
        const attempt = this.literalAttempt();
        if (attempt && attempt.context !== context) {
          this.clearLiteralSearch();
          this.notice.set('articleSearchStale');
        }
      });
    });
    let from = this.router.url;
    let context = this.api.scopedContext();
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        from = this.router.url.split(/[?#]/u)[0];
        context = this.api.scopedContext();
        this.clearLiteralSearch();
        this.notice.set(null);
        this.interacting.set(false);
        this.expanded.set(false);
        this.closeCenter();
      } else if (
        event instanceof NavigationEnd &&
        context === this.api.scopedContext()
      ) {
        // Only a move to a known directory counts, never filters, anchors or record URLs.
        const area = this.destinations().find(
          ({ route }) => route === event.urlAfterRedirects,
        );
        if (area && area.route !== from) this.habits.visit(area.id);
      }
    });
    effect(() => {
      const request = this.searchCenter.openRequest();
      if (!request) return;
      untracked(() => {
        this.openCenter(request.ask ? '' : request.text || undefined);
        // A page's action (such as "Prepare" on a mail) asks the assistant
        // once the dialog has rendered it.
        if (request.ask && this.assistantEnabled())
          this.whenAssistant(() =>
            this.sendFollowUp(request.text, request.label, request.about),
          );
      });
    });
    effect((onCleanup) => {
      if (!this.picker()) return;
      untracked(() => this.openCenter());
      onCleanup(() => this.closeCenter());
    });
    inject(DestroyRef).onDestroy(() => {
      this.literalRequest?.abort();
      this.liveRequest?.abort();
      clearTimeout(this.liveTimer);
    });
  }

  private readonly injector = inject(Injector);
  private whenAssistant(then: () => void, tries = 20) {
    if (this.assistant()) then();
    else if (tries > 0 && this.dialogState() === 'open')
      setTimeout(() => this.whenAssistant(then, tries - 1), 25);
  }

  @HostListener('document:keydown', ['$event'])
  protected shortcut(event: KeyboardEvent) {
    const target = event.target;
    const typing =
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
    if (
      ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') ||
      (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey)
    ) {
      event.preventDefault();
      this.openCenter();
    }
  }

  openCenter(text?: string) {
    const open = this.dialogState() === 'open';
    const ranking = this.ranking();
    if (
      !open &&
      !this.picker() &&
      ranking?.value() &&
      ranking.value()?.cadence !== 'off'
    )
      void ranking.load();
    if (text !== undefined) {
      this.input.setValue(text);
      this.editQuery();
    }
    if (!open) {
      this.phone.set(matchMedia('(max-width: 760px)').matches);
      this.dialogState.set('open');
    }
    this.interacting.set(true);
    this.focusInput();
  }

  closeCenter() {
    this.dialogState.set('closed');
  }

  protected closed() {
    this.dialogState.set('closed');
    const picker = this.picker();
    if (picker) this.searchCenter.finish(picker);
    this.assistant()?.cancel();
    this.expanded.set(false);
    this.interacting.set(false);
    this.active.set(-1);
    this.notice.set(null);
    this.clearLiteralSearch();
    this.pageScoped.set(!!this.pageSearch());
    const page = this.pageSearch();
    this.input.setValue(page?.query() ?? '');
  }

  // Back steps out of the conversation, then clears the text, then closes.
  protected back() {
    if (this.picker()) return this.closeCenter();
    if (this.expanded()) {
      this.assistant()?.cancel();
      this.expanded.set(false);
      this.focusInput();
    } else if (this.input.value.trim()) {
      this.input.reset();
      this.editQuery();
      this.focusInput();
    } else this.closeCenter();
  }

  protected focusInput() {
    // The dialog renders its content on open; wait for it.
    setTimeout(() => this.goalInput()?.nativeElement.focus());
  }

  protected leaveScope() {
    this.pageScoped.set(false);
    this.editQuery();
    this.focusInput();
  }

  protected navigate(event: KeyboardEvent) {
    if (
      event.key === 'Enter' &&
      (event.ctrlKey || event.metaKey) &&
      !event.isComposing &&
      this.assistantEnabled() &&
      this.assistant()
    ) {
      // Ctrl/Cmd+Enter asks the assistant directly instead of searching.
      event.preventDefault();
      this.sendFollowUp();
      return;
    }
    const count = this.items().length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!count) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      this.active.update((index) => (index + step + count + 1) % (count + 1));
      if (this.active() === count) this.active.set(-1);
      document
        .getElementById(`search-item-${this.active()}`)
        ?.scrollIntoView({ block: 'nearest' });
    } else if (
      event.key === 'Backspace' &&
      !this.input.value &&
      this.pageScoped()
    ) {
      event.preventDefault();
      this.leaveScope();
    }
  }

  protected enter() {
    const item = this.items()[this.active()];
    if (item) void this.run(item);
    else void this.submit();
  }

  protected resetFrequent() {
    this.habits.reset();
    this.focusInput();
  }

  protected async run(item: SearchItem) {
    if (
      this.busy() ||
      !this.api.credentialStillCurrent() ||
      this.items()[item.index] !== item
    )
      return;
    if (item.route) {
      const text = this.input.value;
      const context = this.api.scopedContext();
      this.searchCenter.remember(text);
      this.closeCenter();
      if (
        (await this.router.navigate(item.route, { queryParams: item.query })) &&
        context === this.api.scopedContext()
      ) {
        if (item.article || item.partner) this.habits.searched(text);
        void this.ranking()?.selected(item.route);
      }
      return;
    }
    if (item.kind === 'keyword') {
      this.input.setValue(item.title);
      this.editQuery();
      this.focusInput();
      return;
    }
    if (item.kind === 'page') {
      this.applyPage();
      return;
    }
    if (item.kind === 'ask') {
      this.sendFollowUp();
      return;
    }
    this.input.setValue(item.title);
    this.active.set(-1);
    await this.submit();
  }

  protected applyPage() {
    const page = this.pageSearch();
    if (!page) return;
    const text = this.input.value.trim();
    this.habits.searched(text, page.label);
    page.search(text);
    this.searchCenter.remember(text);
    // Compact keywords become part of the link; phrases stay in memory.
    const term = text ? bookmarkSearchTerm(text) : null;
    if (
      page.url === 'shared' &&
      (this.router.parseUrl(this.router.url).queryParams['q'] ?? null) !== term
    )
      void this.router.navigate([], {
        queryParams: { q: term },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    this.notice.set(null);
    this.closeCenter();
  }

  editQuery() {
    this.interacting.set(true);
    this.active.set(-1);
    this.clearLiteralSearch();
    this.notice.set(null);
    this.navigation.editArticleQuery();
    this.scheduleLive();
  }

  private stopLive() {
    clearTimeout(this.liveTimer);
    this.liveRequest?.abort();
  }

  // Goals and questions get no live lookups; only plain search terms do.
  private scheduleLive() {
    this.stopLive();
    const text = this.input.value.trim();
    // Business numbers find their records even when they also name a goal;
    // "#Ersatzteil" finds everything with that tag.
    if ((recordNumberQuery(text) || tagQuery(text)) && !this.expanded()) {
      this.liveTimer = setTimeout(() => void this.readLive(text), 220);
      return;
    }
    const query =
      parseWorkspaceGoal(text) ||
      missingWorkspaceField(text) ||
      !this.isCatalogTerm(text)
        ? null
        : catalogSearchTerm(text);
    if (!query || query.length < 2 || this.expanded()) {
      this.live.set(null);
      return;
    }
    this.liveTimer = setTimeout(() => void this.readLive(query), 220);
  }

  // Quick, read-only lookups in the modules this session may read.
  private async readLive(query: string) {
    const request = new AbortController();
    this.liveRequest = request;
    const context = this.api.scopedContext();
    const headers = this.api.requestHeaders();
    const tag = tagQuery(query);
    if (tag) {
      const scope = recordScopeQuery(this.api.grant()) ?? {};
      const permissions = this.api.grant()?.permissions ?? [];
      const [articles, partners, tagged] = await Promise.all([
        this.api.canSearchArticles()
          ? readArticleCatalog(
              { kind: 'search', query: `#${tag}` },
              null,
              'relevance',
              headers,
              request.signal,
            ).catch(() => null)
          : null,
        this.api.canReadPartners()
          ? listPartners(
              headers,
              request.signal,
              { role: '', text: `#${tag}`, sort: 'code' },
              null,
            ).catch(() => null)
          : null,
        readTaggedHits(
          tag,
          {
            quotations: permissions.includes(quotationGrants.read),
            orders: this.api.canReadSales(),
            purchaseOrders: permissions.includes(orderPurchasingGrants.read),
            boms: permissions.includes(bomReadGrant),
            documents: permissions.includes(documentReadGrant),
          },
          scope,
          headers,
          request.signal,
        ).catch(() => []),
      ]);
      if (
        request.signal.aborted ||
        context !== this.api.scopedContext() ||
        !this.api.credentialStillCurrent()
      )
        return;
      const articleItems =
        articles && 'page' in articles ? articles.page.items : [];
      const partnerItems = partners?.kind === 'ready' ? partners.items : [];
      this.live.set({
        query,
        articles: articleItems.slice(0, 4),
        articlesMore: articleItems.length > 4,
        partners: partnerItems.slice(0, 4),
        partnersMore: partnerItems.length > 4,
        records: [],
        recordsMore: false,
        classes: [],
        mails: [],
        tagged,
      });
      return;
    }
    const number = recordNumberQuery(query);
    if (number) {
      const records = await readRecordHits(
        number,
        {
          quotation:
            this.api.grant()?.permissions.includes(quotationGrants.read) ??
            false,
          'sales-order': this.api.canReadSales(),
          'purchase-order': this.api.canReadPurchaseOrders(),
        },
        recordScopeQuery(this.api.grant()) ?? {},
        headers,
        request.signal,
      ).catch(() => ({ items: [], more: false }));
      if (
        request.signal.aborted ||
        context !== this.api.scopedContext() ||
        !this.api.credentialStillCurrent()
      )
        return;
      this.live.set({
        query,
        articles: [],
        articlesMore: false,
        partners: [],
        partnersMore: false,
        records: records.items,
        recordsMore: records.more,
        classes: [],
        mails: [],
      });
      return;
    }
    const serial = this.api.grant()?.permissions.includes(deliveredUnitRead)
      ? serialSearchTerm(query)
      : null;
    const [articles, partners, classes, units, mails] = await Promise.all([
      this.api.canSearchArticles()
        ? readArticleCatalog(
            { kind: 'search', query },
            null,
            'relevance',
            headers,
            request.signal,
          ).catch(() => null)
        : null,
      this.api.canReadPartners() && partnerSearchQuery(query)
        ? listPartners(
            headers,
            request.signal,
            { role: '', text: query, sort: 'code' },
            null,
          ).catch(() => null)
        : null,
      // On the classes page the page search answers the same question.
      this.api.canReadClassification() &&
      validClassificationName(query) &&
      !(this.pageScoped() && this.pageSearch()?.label === 'articleClasses')
        ? resolveClassification(
            headers,
            request.signal,
            'classes',
            this.preferences.locale(),
            query,
          ).catch(() => null)
        : null,
      // A serial number opens its delivered unit; Inventory matches exactly.
      serial
        ? readDeliveredUnits(serial, { headers, signal: request.signal })
        : null,
      // A reference such as SIM-663AD5F5 finds the received mail naming it.
      this.canSearchMail() && mailReference.test(query)
        ? searchMails(query, headers, request.signal).catch(() => [])
        : [],
    ]);
    if (
      request.signal.aborted ||
      context !== this.api.scopedContext() ||
      !this.api.credentialStillCurrent()
    )
      return;
    const unitScope = recordScopeQuery(this.api.grant()) ?? {};
    const unitHits: RecordHit[] =
      units?.kind === 'ok'
        ? units.value.slice(0, 4).map((unit) => ({
            kind: 'delivered-unit',
            number: this.t()('unitSerial').replace('{serial}', unit.serial),
            detail: [unit.sku, unit.version?.label].filter(Boolean).join(' · '),
            route: [deliveredUnitsRoute, unit.serial],
            query:
              units.value.length > 1
                ? { ...unitScope, unit: unit.id }
                : unitScope,
          }))
        : [];
    const articleItems =
      articles && 'page' in articles ? articles.page.items : [];
    const partnerItems = partners?.kind === 'ready' ? partners.items : [];
    this.live.set({
      query,
      articles: articleItems.slice(0, 4),
      articlesMore: articleItems.length > 4,
      partners: partnerItems.slice(0, 4),
      partnersMore: partnerItems.length > 4,
      records: unitHits,
      recordsMore: units?.kind === 'ok' && units.value.length > 4,
      classes: classes?.kind === 'ready' ? classes.value.matches : [],
      mails,
    });
  }

  private canSearchMail() {
    const permissions = this.api.grant()?.permissions ?? [];
    return (
      permissions.includes(mailGrants.read) &&
      permissions.includes('documents.version.read')
    );
  }

  protected startAssistance() {
    this.notice.set(null);
    this.clearLiteralSearch();
  }

  protected composerKey(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    this.sendFollowUp();
  }

  // A page's action passes its own question and the label shown for it.
  protected sendFollowUp(
    asked?: string,
    label?: string,
    about?: AssistantAbout,
  ) {
    const assistant = this.assistant();
    if (!assistant || assistant.working() || this.busy()) return;
    // The assistant contract accepts one line; keep pasted paragraphs readable.
    const text = (asked ?? this.input.value).replace(/[\r\n]+/g, ' ').trim();
    if (!text) return;
    if (!validAssistantQuestion(text)) {
      this.notice.set('assistantInputInvalid');
      this.focusInput();
      return;
    }
    this.stopLive();
    this.startAssistance();
    this.active.set(-1);
    this.live.set(null);
    this.expanded.set(true);
    this.input.reset();
    this.focusInput();
    void assistant.ask(text, undefined, label, about);
  }

  protected remember(entry: { text: string; message: Message }) {
    if (!this.api.credentialStillCurrent()) return;
    this.history.update((history) => [entry, ...history].slice(0, 10));
    this.searchCenter.remember(entry.text);
  }

  async submit() {
    if (this.busy() || this.assistant()?.working()) return;
    this.stopLive();
    const preview = this.currentLiteralAttempt();
    const text = this.input.value;
    const requestedTerm = requestedArticleTerm(text);
    if (preview && preview.query === (requestedTerm ?? text.trim())) {
      await this.openSearch(preview.query);
      return;
    }
    if (this.literalRequest) return;
    if (this.pageSearch() && this.pageScoped() && this.isPageQuery(text)) {
      this.applyPage();
      return;
    }
    if (!text.trim()) {
      this.notice.set('workspaceGoalEmpty');
      return;
    }
    const literal = this.literalSearchEnabled();
    const nameSearch = this.nameSearch();
    let goal = parseWorkspaceGoal(text, {
      allowBareSku:
        !literal &&
        !nameSearch &&
        /^(?=.*\d)[a-z\d]+-[a-z\d-]+$/i.test(text.trim()),
    });
    const missing = goal ? null : missingWorkspaceField(text);
    if (!goal && !missing && requestedTerm) {
      await this.searchLiteral(requestedTerm);
      return;
    }
    const catalogTerm = !goal && !missing && this.isCatalogTerm(text);
    if (
      literal &&
      catalogTerm &&
      (this.articleSearchAvailable() || !this.navigation.canOpenSearch())
    ) {
      await this.searchLiteral(text.trim());
      return;
    }
    if (!literal && !goal && !missing && nameSearch) {
      const filter = exactArticleName(text);
      if (filter) goal = { kind: 'article', filter };
    }
    if (!goal && catalogTerm) {
      const query = catalogSearchTerm(text);
      if (query) {
        await this.openSearch(query);
        return;
      }
    }
    if (!goal) {
      if (
        !missing &&
        !pilotQuote(text) &&
        this.assistantEnabled() &&
        validAssistantQuestion(text)
      ) {
        this.sendFollowUp();
        return;
      }
      this.notice.set(
        missing ? clarifications[missing] : 'workspaceGoalClarify',
      );
      return;
    }
    await this.openGoal(goal, text);
  }

  // Plain words search the open page; goals and questions keep the Workspace flow.
  private isPageQuery(text: string) {
    const trimmed = text.trim();
    return (
      !trimmed ||
      (!parseWorkspaceGoal(trimmed) &&
        !missingWorkspaceField(trimmed) &&
        !goalPrefix.test(trimmed) &&
        !accountChange.test(trimmed) &&
        !assemblySentence.test(trimmed) &&
        !trimmed.endsWith('?') &&
        trimmed.split(/\s+/u).length <= 4)
    );
  }

  protected clearPage() {
    const page = this.pageSearch();
    this.input.reset();
    if (page?.clear) page.clear();
    else page?.search('');
    this.closeCenter();
  }

  private isCatalogTerm(text: string) {
    return (
      !goalPrefix.test(text.trim()) &&
      !orderSentence.test(text.trim()) &&
      !assemblySentence.test(text.trim()) &&
      !accountChange.test(text.trim()) &&
      !text.trimEnd().endsWith('?') &&
      !pilotQuote(text) &&
      pilotRead(text)?.source !== 'model'
    );
  }

  private async openSearch(query: string) {
    if (
      !this.navigation.canOpenSearch() ||
      !this.api.credentialStillCurrent()
    ) {
      this.notice.set('workspaceGoalDenied');
      return;
    }
    const scope = this.api.scopedContext();
    this.busy.set(true);
    try {
      if (await this.navigation.openSearch(query)) {
        if (scope === this.api.scopedContext()) {
          this.habits.searched(query);
          this.remember({ text: query, message: 'workspaceHistoryOpened' });
        }
        return;
      }
    } catch {
      // Route failures must not expose the request.
    } finally {
      this.busy.set(false);
    }
    if (scope === this.api.scopedContext())
      this.notice.set('workspaceGoalNotOpened');
  }

  protected async openGoal(goal: WorkspaceGoal, text: string) {
    if (this.busy()) return;
    if (!this.navigation.allowsGoal(goal.kind)) {
      this.notice.set('workspaceGoalDenied');
      return;
    }
    const scope = this.api.scopedContext();
    this.notice.set(null);
    this.busy.set(true);
    let opened = false;
    try {
      opened = await this.navigation.open(goal);
    } catch {
      // Route failures must not expose the request.
    } finally {
      this.busy.set(false);
    }
    if (scope !== this.api.scopedContext()) return;
    if (!opened) this.notice.set('workspaceGoalNotOpened');
    else {
      this.remember({ text, message: 'workspaceHistoryOpened' });
      this.expanded.set(false);
      if (goal.kind !== 'article') this.input.reset();
      // A goal for the page already open does not navigate, so the modal
      // search would stay open over the page it just prepared.
      this.closeCenter();
    }
  }

  private clearLiteralSearch() {
    this.literalRequest?.abort();
    this.literalRequest = undefined;
    this.literalAttempt.set(null);
  }

  private async searchLiteral(query: string) {
    this.clearLiteralSearch();
    this.notice.set(null);
    const context = this.literalContext();
    const grant = this.api.grant();
    if (!context.allowed || !grant) {
      this.notice.set('articleSearchDenied');
      return;
    }
    if (!catalogSearchTerm(query)) {
      this.notice.set('articleSearchInvalid');
      return;
    }

    const controller = new AbortController();
    this.literalRequest = controller;
    const attempt = { context, query, scopeLabel: this.api.scopeLabel(grant) };
    const isCurrent = () =>
      this.literalRequest === controller &&
      context === this.literalContext() &&
      this.api.credentialStillCurrent();
    this.literalAttempt.set({ ...attempt, result: null });
    try {
      const result = await readArticleCatalog(
        { kind: 'search', query },
        null,
        'relevance',
        this.api.requestHeaders(),
        controller.signal,
      );
      if (isCurrent()) {
        this.literalAttempt.set({
          ...attempt,
          result,
        });
        const message = this.noticeMessage();
        if (message) this.remember({ text: query, message });
      }
    } finally {
      if (this.literalRequest === controller) this.literalRequest = undefined;
    }
  }
}
