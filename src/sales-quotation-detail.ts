import { DateField } from './date-field';
import { AssistantPanel } from './assistant-panel';
import { RecordTags } from './record-tags';
import { MailConversation } from './mail-conversation';
import { RequiredFields } from './required-fields';
import { PriceBreakNote } from './price-break-note';
import { ActionIcon } from './action-icon';
import { deliveryDateGrants } from './delivery-date-api';
import { DeliveryDateProposal } from './delivery-date-proposal';
import {
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { partnerRead, partnersRoute } from './partner-api';
import { LucideFiles, LucideSend, LucideUserCheck } from '@lucide/angular';
import { ArticleApi, isArticleId } from './article-api';
import { BusinessDocuments } from './business-documents';
import { documentReadGrant } from './documents-api';
import type { Message } from './messages';
import { refusalText, type Refusal } from './refusal';
import { Preferences } from './preferences';
import { statuses, Values } from './values';
import { ProcessStrip } from './process-strip';
import { salesDefinitions, salesProcess } from './process-stages';
import { RecordLayout } from './record-layout';
import { RecordCell, RecordList, type RecordColumn } from './record-list';
import {
  TaskNavigator,
  type StepAction,
  type WorkTask,
} from './task-navigator';
import { QuotationOfferForm } from './quotation-offer-form';
import {
  recordLinkScope,
  recordScopeQuery,
  recordScopeStatus,
} from './record-links';
import { LinePicture } from './line-picture';
import { salesArticle, salesOrdersRoute } from './sales-api';
import {
  convertQuotation,
  decideQuotation,
  issueQuotation,
  isQuotationNumber,
  quotationGrants,
  readQuotationPdf,
  quotationOpen,
  readQuotation,
  salesQuotationsRoute,
  updateQuotation,
  type Quotation,
  type QuotationCommand,
  type QuotationLine,
  type QuotationOfferInput,
  type QuotationRead,
} from './sales-quotation-api';
import { quotationValidity } from './sales-quotations';
import { openPdfBlob } from './owner-pdf';
import { RecordMail } from './record-mail';
import { Feedback, PageHeading, parentCrumbs, StatusLabel } from './ui';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { DocumentTitle } from './document-title';
import { FormattedText } from './formatted-text';
import { WorkspaceRecords } from './workspace-records';

type Pending = 'issue' | 'accept' | 'decline' | 'convert' | null;

@Component({
  imports: [
    DateField,
    LinePicture,
    RecordTags,
    RequiredFields,
    MailConversation,
    ActionIcon,
    PriceBreakNote,
    RecordMail,
    BusinessDocuments,
    DeliveryDateProposal,
    Feedback,
    FormattedText,
    HlmButtonImports,
    HlmInputImports,
    HlmLabelImports,
    PageHeading,
    ProcessStrip,
    QuotationOfferForm,
    ReactiveFormsModule,
    RecordLayout,
    RouterLink,
    StatusLabel,
    RecordCell,
    RecordList,
    TaskNavigator,
  ],
  template: `
    <nabs-page-heading
      [title]="reference()"
      [crumbs]="crumbs()"
      [subtitle]="quotation()?.offer?.customer?.name"
      [description]="t()('quotationDetailIntro')"
    />
    <nabs-process-strip
      [label]="t()('quotationNavigation')"
      [stages]="stages()"
      current="quotation"
    />
    @if (message(); as status) {
      <nabs-feedback [message]="t()(status)" />
      @if (status === 'recordScopeSelect' && scopeLabel(); as label) {
        <p>{{ label }}</p>
      }
      @if (status === 'quotationUnavailable') {
        <button hlmBtn variant="outline" type="button" (click)="retryRead()">
          <nabs-action-icon action="retry" />
          {{ t()('quotationRetry') }}
        </button>
      }
    }
    @if (quotation(); as saved) {
      <nabs-record-layout>
        <nabs-task-navigator
          aside
          id="quotation-tasks"
          [label]="t()('recordTasks')"
          [tasks]="tasks()"
          [current]="nextTask()"
          [expanded]="wide()"
          (act)="onStep($event)"
        >
          @switch (pending()) {
            @case ('issue') {
              <form
                class="grid max-w-xl gap-2"
                [formGroup]="issueForm"
                (ngSubmit)="issue(saved)"
              >
                <label hlmLabel for="quotation-valid-through">{{
                  t()('quotationValidThrough')
                }}</label>
                <nabs-date-field
                  inputId="quotation-valid-through"
                  formControlName="validThrough"
                  [min]="today()"
                  aria-describedby="quotation-valid-through-help"
                />
                <small
                  id="quotation-valid-through-help"
                  class="text-muted-foreground"
                  >{{ t()('quotationValidThroughHelp') }}</small
                >
                <p class="my-1">{{ t()('quotationIssueNote') }}</p>
                <div class="flex flex-wrap gap-2">
                  <button hlmBtn type="submit" [disabled]="busy()">
                    <nabs-action-icon action="confirm" />
                    {{ t()('quotationIssueConfirm') }}
                  </button>
                  <button
                    hlmBtn
                    variant="ghost"
                    type="button"
                    (click)="pending.set(null)"
                    [disabled]="busy()"
                  >
                    <nabs-action-icon action="cancel" />
                    {{ t()('cancel') }}
                  </button>
                </div>
              </form>
            }
            @case ('accept') {
              <p class="mt-0 mb-3">{{ t()('quotationAcceptNote') }}</p>
              <div class="flex flex-wrap gap-2">
                <button
                  hlmBtn
                  type="button"
                  (click)="decide(saved, 'accept')"
                  [disabled]="busy()"
                >
                  <nabs-action-icon action="confirm" />
                  {{ t()('quotationAcceptConfirm') }}
                </button>
                <button
                  hlmBtn
                  variant="ghost"
                  type="button"
                  (click)="pending.set(null)"
                  [disabled]="busy()"
                >
                  <nabs-action-icon action="cancel" />
                  {{ t()('cancel') }}
                </button>
              </div>
            }
            @case ('decline') {
              <p class="mt-0 mb-3">{{ t()('quotationDeclineNote') }}</p>
              <div class="flex flex-wrap gap-2">
                <button
                  hlmBtn
                  type="button"
                  (click)="decide(saved, 'decline')"
                  [disabled]="busy()"
                >
                  <nabs-action-icon action="stop" />
                  {{ t()('quotationDeclineConfirm') }}
                </button>
                <button
                  hlmBtn
                  variant="ghost"
                  type="button"
                  (click)="pending.set(null)"
                  [disabled]="busy()"
                >
                  <nabs-action-icon action="cancel" />
                  {{ t()('cancel') }}
                </button>
              </div>
            }
            @case ('convert') {
              <p class="mt-0 mb-3">
                {{
                  t()(
                    saved.status === 'issued'
                      ? 'quotationAcceptConvertNote'
                      : 'quotationConvertNote'
                  )
                }}
              </p>
              <label hlmLabel class="mb-3 grid justify-items-start gap-2">
                {{ t()('quotationConvertDeliveryDate') }}
                <nabs-date-field [formControl]="deliveryDate" [min]="today()" />
              </label>
              <div class="flex flex-wrap gap-2">
                <button
                  hlmBtn
                  type="button"
                  (click)="convert(saved)"
                  [disabled]="busy()"
                >
                  <nabs-action-icon action="confirm" />
                  {{ t()('quotationConvertConfirm') }}
                </button>
                <button
                  hlmBtn
                  variant="ghost"
                  type="button"
                  (click)="pending.set(null)"
                  [disabled]="busy()"
                >
                  <nabs-action-icon action="cancel" />
                  {{ t()('cancel') }}
                </button>
              </div>
            }
          }
        </nabs-task-navigator>
        <section
          class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground [overflow-wrap:anywhere]"
          id="quotation-offer"
          aria-labelledby="quotation-status"
        >
          <h2
            id="quotation-status"
            class="mt-0 mb-3 text-base font-semibold flex items-center gap-2"
          >
            {{ t()('salesOrderStatus') }}:
            <nabs-status-label
              [tone]="quotations[saved.status].tone"
              [icon]="quotations[saved.status].icon"
              >{{ t()(quotations[saved.status].label) }}</nabs-status-label
            >
          </h2>
          <dl
            class="m-0 grid grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-4 gap-y-2 [&_dt]:text-muted-foreground"
          >
            <dt>{{ t()('customer') }}</dt>
            <dd>
              @if (partnerScope(); as partnerQuery) {
                <a
                  [routerLink]="[partnersRoute, saved.offer.customer.id]"
                  [queryParams]="partnerQuery"
                  ><bdi>{{ saved.offer.customer.name }}</bdi></a
                >
              } @else {
                <bdi>{{ saved.offer.customer.name }}</bdi>
              }
              ·
              <bdi class="font-mono text-muted-foreground">{{
                saved.offer.customer.code
              }}</bdi>
            </dd>
            <dt>{{ t()('quotationTotal') }}</dt>
            <dd>
              {{ format().money(saved.offer.total, saved.offer.currency) }}
            </dd>
            <dt>{{ t()('quotationValidUntil') }}</dt>
            <dd>
              @if (saved.issuance) {
                <time [attr.datetime]="saved.issuance.validUntil">{{
                  validity(saved.issuance.validUntil)
                }}</time>
              } @else {
                {{ t()('quotationValidityOnIssue') }}
              }
            </dd>
            @if (saved.offer.deliveryDate; as requested) {
              <dt>{{ t()('quotationRequestedDate') }}</dt>
              <dd>
                <time [attr.datetime]="requested">{{
                  format().date(requested)
                }}</time>
              </dd>
            }
            <dt>{{ t()('tags') }}</dt>
            <dd>
              <nabs-record-tags
                kind="quotation"
                [id]="saved.id"
                [tags]="saved.tags"
              />
            </dd>
          </dl>
          @if (saved.status === 'draft') {
            <p class="mt-3 mb-0 text-muted-foreground">
              {{ t()('quotationDraftNote') }}
            </p>
          }
          @if (saved.status === 'expired') {
            <p class="mt-3 mb-0 text-muted-foreground">
              {{ t()('quotationExpiredNote') }}
            </p>
          }
          @if (saved.issuance) {
            <nabs-record-mail
              class="mt-3 block"
              [record]="{ kind: 'sales-quotation', id: saved.id }"
              [number]="saved.issuance.number"
              [partnerId]="saved.offer.customer.id"
              audience="customer"
            >
              <button
                hlmBtn
                variant="outline"
                type="button"
                (click)="openPdf(saved)"
                [disabled]="pdfBusy()"
              >
                <nabs-action-icon action="file" />
                {{ t()('quotationOpenPdf') }}
              </button>
            </nabs-record-mail>
            <nabs-feedback
              [tone]="pdfMessage() === 'busy' ? 'neutral' : 'error'"
              [message]="pdfMessage() ? t()(pdfMessage()!) : ''"
            />
          }
        </section>
        <section
          class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground"
          aria-labelledby="quotation-lines"
        >
          <h2 id="quotation-lines" class="mt-0 mb-3 text-base font-semibold">
            {{ t()('quotationLines') }}
          </h2>
          <nabs-record-list
            listId="sales-quotations.lines"
            [caption]="t()('quotationLines')"
            [hideCaption]="true"
            [columns]="lineColumns()"
            [rows]="saved.offer.lines"
            [key]="lineKey"
          >
            <ng-template
              [nabsCellOf]="saved.offer.lines"
              nabsCell="product"
              let-line
            >
              <div class="flex items-center gap-3">
                <nabs-line-picture [sku]="line.sku" />
                <div class="min-w-0">
                  {{ line.name }}
                  <span class="block font-mono text-xs text-muted-foreground">{{
                    salesArticle(line)
                  }}</span>
                  @if (line.text; as text) {
                    <nabs-formatted-text
                      class="mt-1 text-muted-foreground"
                      [text]="text"
                    />
                  }
                </div>
              </div>
            </ng-template>
            <ng-template
              [nabsCellOf]="saved.offer.lines"
              nabsCell="price"
              let-line
            >
              {{
                format().unitPrice(
                  line.unit_price,
                  line.price_per,
                  line.unit,
                  saved.offer.currency
                )
              }}
              <nabs-price-break-note
                [from]="line.price_break_from"
                [unit]="line.unit"
                [manual]="line.manual_price"
              />
            </ng-template>
          </nabs-record-list>
          <dl
            class="mt-3 mb-0 ml-auto grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-1 text-end"
          >
            @if (saved.offer.discount || saved.offer.lines.length > 1) {
              <dt>{{ t()('quotationSubtotal') }}</dt>
              <dd>
                {{ format().money(saved.offer.subtotal, saved.offer.currency) }}
              </dd>
            }
            @if (saved.offer.discount; as discount) {
              <dt>
                {{ t()('quotationDocumentDiscount') }}
                ({{ format().percent(discount.percent) }})
              </dt>
              <dd>
                − {{ format().money(discount.amount, saved.offer.currency) }}
              </dd>
            }
            <dt>{{ t()('quotationTotal') }}</dt>
            <dd class="font-semibold">
              {{ format().money(saved.offer.total, saved.offer.currency) }}
            </dd>
          </dl>
          @if (deliveryLines(); as lines) {
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <button
                hlmBtn
                variant="outline"
                type="button"
                [attr.aria-expanded]="deliveryOpen()"
                (click)="deliveryOpen.set(!deliveryOpen())"
              >
                <nabs-action-icon action="search" />
                {{ t()('deliveryAsk') }}
              </button>
            </div>
            @if (deliveryOpen()) {
              <nabs-delivery-date-proposal
                [question]="{ kind: 'lines', lines }"
              />
            }
          }
        </section>

        @if (actionMessage(); as notice) {
          <nabs-feedback
            [tone]="notice === 'busy' ? 'neutral' : 'error'"
            [message]="actionNotice()"
          />
          @if (notice === 'quotationStale') {
            <button
              hlmBtn
              variant="outline"
              type="button"
              (click)="retryRead()"
            >
              <nabs-action-icon action="retry" />
              {{ t()('quotationReload') }}
            </button>
          }
        }

        @if (editing()) {
          <nabs-quotation-offer-form
            headingId="quotation-edit"
            [title]="t()('quotationEdit')"
            [submitLabel]="t()('quotationSaveChanges')"
            [initial]="saved.offer"
            [busy]="busy()"
            [status]="formMessage()"
            [detail]="formDetail()"
            (submitted)="update(saved, $event)"
            (cancelled)="editing.set(false)"
          />
        }

        <nabs-mail-conversation
          id="quotation-mail"
          sectionId="quotation-mail"
          [reference]="{ kind: 'sales-quotation', id: saved.id }"
          [partnerId]="saved.offer.customer.id"
        />
        @if (canReadDocuments()) {
          <nabs-business-documents
            id="quotation-documents"
            kind="sales-quotation"
            [entityId]="saved.id"
            [scope]="documentScope()"
          />
        }
      </nabs-record-layout>
    }
  `,
})
export class SalesQuotationDetail {
  protected readonly salesArticle = salesArticle;
  // "When can we deliver?" for the goods lines (core#714): a read only;
  // the date is typed into the quotation or order as usual.
  protected readonly deliveryOpen = signal(false);
  protected readonly deliveryLines = computed(() => {
    const permissions = this.api.grant()?.permissions ?? [];
    const lines = (this.quotation()?.offer.lines ?? [])
      .filter((line) => line.unit === 'EA')
      .map((line) => ({
        sku: line.sku,
        name: line.name,
        revision: line.product_revision,
        quantity: line.pieces,
      }));
    return lines.length &&
      lines.length <= 50 &&
      deliveryDateGrants.every((grant) => permissions.includes(grant))
      ? lines
      : null;
  });
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly quotations = statuses.quotation;
  protected readonly ordersRoute = salesOrdersRoute;
  // Documents check the owner read again; the grant only hides the section.
  protected readonly documentScope = computed(() => this.api.grant());
  private readonly has = (permission: string) =>
    this.api.grant()?.permissions.includes(permission) ?? false;
  protected readonly canReadDocuments = computed(() =>
    this.has(documentReadGrant),
  );
  protected readonly canReadOrders = computed(() => this.api.canReadSales());
  protected readonly partnersRoute = partnersRoute;
  // The customer opens as a partner record only for partner readers.
  protected readonly partnerScope = computed(() =>
    this.api.grant()?.permissions.includes(partnerRead)
      ? this.scopeQuery()
      : undefined,
  );
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  private readonly route = inject(ActivatedRoute);
  private readonly path = toSignal(this.route.url, { requireSync: true });
  private readonly query = toSignal(this.route.queryParamMap, {
    requireSync: true,
  });
  private readonly scope = computed(() => {
    // A bare quotation number (a bookmark, core#855) opens in the selected
    // company.
    const grant = this.api.grant();
    if (!this.query().keys.length && isQuotationNumber(this.path()[2]?.path))
      return grant
        ? {
            tenant_id: grant.tenant_id.toLowerCase(),
            organization_id: grant.organization_id.toLowerCase(),
          }
        : null;
    return this.query().keys.length === 2
      ? recordLinkScope(this.query())
      : 'invalid';
  });
  protected readonly scopeLabel = computed(() => {
    const scope = this.scope();
    return scope && scope !== 'invalid' ? this.api.scopeLabel(scope) : null;
  });
  private readonly access = computed(() => {
    const id = this.path()[2]?.path;
    const scope = this.scope();
    if (
      !id ||
      (!isArticleId(id) && !isQuotationNumber(id)) ||
      !scope ||
      scope === 'invalid' ||
      this.path().some((segment) => Object.keys(segment.parameters).length > 0)
    )
      return { error: 'recordScopeDenied' } as const;
    if (!this.api.freshCredential())
      return { error: 'quotationSignIn' } as const;
    const error = recordScopeStatus(
      scope,
      this.api.grant(),
      this.api.grants(),
      quotationGrants.read,
    );
    if (error) return { error };
    const reference: string = id;
    return {
      id: isQuotationNumber(reference) ? reference : reference.toLowerCase(),
      context: this.api.scopedContext(),
    };
  });
  private readonly retry = signal(0);
  private readonly result = linkedSignal<
    ReturnType<SalesQuotationDetail['access']>,
    QuotationRead | null
  >({ source: this.access, computation: () => null });
  protected readonly quotation = computed(() => {
    const result = this.result();
    return result?.kind === 'found' ? result.quotation : null;
  });
  protected readonly editing = signal(false);
  protected readonly pending = signal<Pending>(null);
  protected readonly busy = signal(false);
  protected readonly actionMessage = signal<Message | null>(null);
  protected readonly formMessage = signal<Message | null>(null);
  // Why Sales refused the changed offer, in words naming the customer.
  private readonly formRefusal = linkedSignal<Message | null, Refusal | null>({
    source: this.formMessage,
    computation: () => null,
  });
  protected readonly formDetail = computed(() =>
    refusalText(this.t(), this.formRefusal()),
  );
  // Why Sales refused the last step; a new message clears it.
  private readonly actionRefusal = linkedSignal<Message | null, Refusal | null>(
    { source: this.actionMessage, computation: () => null },
  );
  protected readonly actionNotice = computed(() => {
    const message = this.actionMessage();
    return message
      ? (refusalText(this.t(), this.actionRefusal()) ?? this.t()(message))
      : '';
  });
  protected readonly pdfBusy = signal(false);
  protected readonly pdfMessage = signal<Message | null>(null);
  protected readonly issueForm = new FormGroup({
    validThrough: new FormControl('', { nonNullable: true }),
  });
  // Optional requested delivery date for the order (core#657).
  protected readonly deliveryDate = new FormControl('', { nonNullable: true });
  private conversion?: { key: string; command: string };
  private controller?: AbortController;
  private readonly now = signal(Date.now());
  protected readonly actions = computed(() => {
    const saved = this.quotation();
    if (!saved || this.busy()) return [];
    const writeDraft =
      this.has(quotationGrants.draft) && this.api.canReadPartners();
    const actions: ('edit' | NonNullable<Pending>)[] = [];
    if (saved.status === 'draft') {
      if (writeDraft) actions.push('edit');
      if (this.has(quotationGrants.issue)) actions.push('issue');
    }
    // Conversion creates the confirmed order, so one step records the
    // acceptance and creates the order when the user may do both.
    const convert =
      this.has(quotationGrants.convert) &&
      this.has(quotationGrants.orderDraft) &&
      this.has(quotationGrants.orderConfirm);
    if (quotationOpen(saved, this.now()) && this.has(quotationGrants.decide))
      actions.push(convert ? 'convert' : 'accept', 'decline');
    if (saved.status === 'accepted' && !saved.conversion && convert)
      actions.push('convert');
    return actions;
  });
  protected readonly crumbs = computed(() => parentCrumbs(this.parent()));
  protected readonly parent = computed(() => ({
    label: this.t()('salesQuotationList'),
    route: [salesQuotationsRoute],
    queryParams: this.scopeQuery(),
  }));
  // The sales flow this quotation starts. Progress comes from Sales: the
  // quotation's status and its recorded conversion, never from page visits.
  protected readonly stages = computed(() => {
    const t = this.t();
    const saved = this.quotation();
    const scope = this.scopeQuery();
    const order = saved?.conversion;
    return salesProcess(t, {
      quotation: {
        state:
          saved?.status === 'accepted'
            ? 'done'
            : saved?.status === 'declined' || saved?.status === 'expired'
              ? 'blocked'
              : saved
                ? 'current'
                : undefined,
      },
      order: {
        link:
          order && scope && this.canReadOrders()
            ? { route: [salesOrdersRoute, order.orderId], queryParams: scope }
            : null,
        // Until the customer has declined or the quotation has expired,
        // the order is simply still ahead.
        state: order
          ? 'current'
          : saved?.status === 'declined' || saved?.status === 'expired'
            ? 'unavailable'
            : undefined,
      },
    });
  });
  // The current position is the first task the owner reports as open.
  protected readonly nextTask = computed(
    () => this.tasks().find((task) => task.state === 'open')?.id,
  );
  protected readonly tasks = computed(() => {
    const t = this.t();
    const saved = this.quotation();
    if (!saved) return [];
    const issued = !!saved.issuance;
    const open = quotationOpen(saved, this.now());
    const actions = this.pending() ? [] : this.actions();
    const offer = (...ids: (typeof actions)[number][]) =>
      ids.flatMap((id) => (actions.includes(id) ? [this.stepActions[id]] : []));
    const decision = saved.decision;
    // The process bar's names; a finished phase folds into one line.
    const phases = { quotation: t('stageQuotation'), order: t('stageOrder') };
    const tasks: WorkTask[] = [
      {
        id: 'offer',
        phase: phases.quotation,
        label: t('taskOffer'),
        icon: salesDefinitions.quotation.icon,
        fragment: 'quotation-offer',
        state: 'done',
        done: { at: saved.createdAt },
      },
      {
        id: 'issue',
        phase: phases.quotation,
        label: t('taskIssue'),
        icon: LucideSend,
        state: issued ? 'done' : 'open',
        actions: offer('issue', 'edit'),
        done: saved.issuance && {
          at: saved.issuance.issuedAt,
          by: this.actor(saved.issuance.issuedBy, saved.issuance.issuedByName),
        },
      },
      {
        id: 'decision',
        phase: phases.quotation,
        label: t('taskDecision'),
        icon: LucideUserCheck,
        state: decision
          ? 'done'
          : open
            ? 'open'
            : saved.status === 'expired'
              ? 'blocked'
              : undefined,
        actions: open ? offer('convert', 'accept', 'decline') : [],
        done: decision && {
          at: decision.decidedAt,
          outcome: t(this.quotations[decision.outcome].label),
          by: this.actor(decision.recordedBy, decision.recordedByName),
        },
      },
      {
        id: 'order',
        phase: phases.order,
        label: t('taskOrder'),
        icon: salesDefinitions.order.icon,
        ...(saved.conversion && this.canReadOrders() && this.scopeQuery()
          ? {
              route: [salesOrdersRoute, saved.conversion.orderId],
              queryParams: this.scopeQuery(),
            }
          : {}),
        state: saved.conversion
          ? 'done'
          : saved.status === 'accepted'
            ? 'open'
            : saved.status === 'declined' || saved.status === 'expired'
              ? 'unavailable'
              : undefined,
        actions: saved.status === 'accepted' ? offer('convert') : [],
        done: saved.conversion && {
          at: saved.conversion.convertedAt,
          by: this.actor(
            saved.conversion.convertedBy,
            saved.conversion.convertedByName,
          ),
        },
      },
    ];
    if (this.canReadDocuments())
      tasks.push({
        id: 'documents',
        label: t('taskDocuments'),
        icon: LucideFiles,
        fragment: 'quotation-documents',
        state: 'optional',
      });
    return tasks;
  });
  private readonly stepActions = (() => {
    const t = this.t;
    const symbols = {
      edit: 'edit',
      issue: 'publish',
      accept: 'confirm',
      decline: 'stop',
      convert: 'create',
    } as const;
    const make = (
      id: 'edit' | NonNullable<Pending>,
      label: Message | (() => Message),
      primary = true,
    ): StepAction => ({
      id,
      symbol: symbols[id],
      get label() {
        return t()(typeof label === 'function' ? label() : label);
      },
      primary,
    });
    return {
      edit: make('edit', 'quotationEdit', false),
      issue: make('issue', 'quotationIssue'),
      accept: make('accept', 'quotationAccept'),
      decline: make('decline', 'quotationDecline', false),
      convert: make('convert', () =>
        this.quotation()?.status === 'issued'
          ? 'quotationAcceptConvert'
          : 'quotationConvert',
      ),
    };
  })();
  protected onStep(id: string) {
    if (id === 'edit') this.startEdit();
    else this.pending.set(id as Pending);
    // The order takes the date the customer asked for unless changed here.
    const requested = this.quotation()?.offer.deliveryDate;
    if (id === 'convert' && !this.deliveryDate.value && requested)
      if (requested >= this.today()) this.deliveryDate.setValue(requested);
  }
  // The task list starts open beside the work and collapsed on phones.
  protected readonly wide = signal(
    typeof matchMedia === 'function'
      ? matchMedia('(min-width: 64rem)').matches
      : true,
  );
  protected readonly reference = computed(() => {
    const saved = this.quotation();
    if (!saved) return this.t()('quotation');
    return saved.issuance?.number ?? this.t()('quotationUnnumbered');
  });
  protected readonly message = computed<Message | null>(() => {
    const error = this.access().error;
    if (error) return error;
    switch (this.result()?.kind) {
      case 'found':
        return null;
      case 'denied':
        return 'quotationReadRequired';
      case 'missing':
        return 'quotationMissing';
      case 'unavailable':
        return 'quotationUnavailable';
      default:
        return 'busy';
    }
  });
  protected readonly format = inject(Values).format;
  protected readonly lineKey = (line: QuotationLine) =>
    String(this.quotation()?.offer.lines.indexOf(line));
  protected readonly lineColumns = computed(
    (): RecordColumn<QuotationLine>[] => {
      const t = this.t();
      const format = this.format();
      const saved = this.quotation();
      const currency = saved?.offer.currency;
      return [
        {
          key: 'product',
          label: t('quotationLineProduct'),
          header: true,
          sort: (line) => line.name,
        },
        {
          key: 'pieces',
          sort: (line) => Number(line.pieces),
          // Hours of services and pieces of goods share the column.
          label: t(
            saved?.offer.lines.some((line) => line.unit !== 'EA')
              ? 'salesQuantity'
              : 'planningPieces',
          ),
          numeric: true,
          value: (line) => format.quantity(line.pieces, line.unit),
        },
        {
          key: 'price',
          sort: (line) => Number(line.unit_price),
          label: t('salesUnitPrice'),
          numeric: true,
          value: (line) =>
            format.unitPrice(
              line.unit_price,
              line.price_per,
              line.unit,
              currency,
            ),
        },
        ...(saved && this.hasLineDiscount(saved)
          ? [
              {
                key: 'discount',
                sort: (line: QuotationLine) =>
                  line.discount_percent == null
                    ? null
                    : Number(line.discount_percent),
                label: t('quotationLineDiscount'),
                numeric: true,
                value: (line: QuotationLine) =>
                  line.discount_percent === null
                    ? '–'
                    : format.percent(line.discount_percent),
              },
            ]
          : []),
        {
          key: 'net',
          sort: (line) => Number(line.net),
          label: t('quotationLineNet'),
          numeric: true,
          value: (line) => format.money(line.net, currency),
        },
      ];
    },
  );

  constructor() {
    inject(WorkspaceRecords).watch(() => {
      const saved = this.quotation();
      return saved
        ? {
            area: 'salesQuotations',
            route: [salesQuotationsRoute, saved.issuance?.number ?? saved.id],
            label: `${this.reference()} · ${saved.offer.customer.name}`,
          }
        : null;
    });
    inject(AssistantPanel).about(() => {
      const number = this.quotation()?.issuance?.number;
      return number ? { kind: 'quotation', code: number } : null;
    });
    inject(DocumentTitle).record(() => {
      const saved = this.quotation();
      return saved
        ? (saved.issuance?.number ?? this.t()('quotationUnnumbered'))
        : undefined;
    });
    effect((onCleanup) => {
      const access = this.access();
      this.retry();
      this.editing.set(false);
      this.pending.set(null);
      this.actionMessage.set(null);
      if (!access.id || !this.api.credentialStillCurrent()) return;
      this.result.set(null);
      const controller = new AbortController();
      this.controller = controller;
      onCleanup(() => controller.abort());
      void readQuotation(
        access.id,
        this.api.requestHeaders(),
        controller.signal,
      ).then((result) => {
        if (!controller.signal.aborted && this.access() === access) {
          this.now.set(Date.now());
          this.result.set(result);
        }
      });
    });
  }

  protected hasLineDiscount(quotation: Quotation) {
    return quotation.offer.lines.some((line) => line.discount_percent !== null);
  }

  protected validity(value: string) {
    return quotationValidity(
      value,
      this.preferences.locale(),
      this.t()('quotationThrough'),
    );
  }

  protected today() {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  }

  // Sales records the actor's name with the step (core#699); older steps
  // have only the actor ID, and the session names only the current actor.
  protected actor(id: string, name: string | null) {
    if (name) return this.t()('quotationByName').replace('{name}', name);
    return id === this.api.actorId()
      ? this.t()('quotationByYou')
      : this.t()('quotationByOtherActor');
  }

  protected retryRead() {
    this.retry.update((attempt) => attempt + 1);
  }

  protected startEdit() {
    this.formMessage.set(null);
    this.actionMessage.set(null);
    this.editing.set(true);
  }

  private async run(
    action: (signal: AbortSignal) => Promise<QuotationCommand>,
    target: 'form' | 'action',
  ) {
    const controller = this.controller;
    if (!controller || this.busy()) return;
    const report = target === 'form' ? this.formMessage : this.actionMessage;
    this.busy.set(true);
    report.set('busy');
    const result = await action(controller.signal);
    if (controller.signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'saved') {
      report.set(null);
      this.editing.set(false);
      this.pending.set(null);
      this.now.set(Date.now());
      this.result.set({ kind: 'found', quotation: result.quotation });
      return;
    }
    report.set(this.failure(result.kind));
    (target === 'action' ? this.actionRefusal : this.formRefusal).set(
      result.refusal ?? null,
    );
  }

  private failure(
    kind: 'missing' | 'conflict' | 'invalid' | 'denied' | 'unavailable',
  ): Message {
    switch (kind) {
      case 'conflict':
        return 'quotationStale';
      case 'invalid':
        return 'quotationInvalid';
      case 'denied':
        return 'quotationWriteDenied';
      case 'missing':
        return 'quotationMissing';
      default:
        return 'unavailable';
    }
  }

  protected update(saved: Quotation, offer: QuotationOfferInput) {
    void this.run(
      (signal) =>
        updateQuotation(saved, offer, this.api.requestHeaders(), signal),
      'form',
    );
  }

  protected issue(saved: Quotation) {
    const day = this.issueForm.controls.validThrough.value;
    const [year, month, date] = day.split('-').map(Number);
    // Valid through the chosen local day: Sales stores the exclusive cutoff.
    const cutoff = year ? new Date(year, month - 1, date + 1) : null;
    if (
      !cutoff ||
      Number.isNaN(cutoff.getTime()) ||
      cutoff.getTime() <= Date.now()
    ) {
      this.actionMessage.set('quotationValidityInvalid');
      return;
    }
    void this.run(
      (signal) =>
        issueQuotation(
          saved,
          cutoff.toISOString(),
          this.api.requestHeaders(),
          signal,
        ),
      'action',
    ).then(() => {
      if (this.actionMessage() === 'quotationInvalid')
        this.actionMessage.set('quotationValidityInvalid');
    });
  }

  protected decide(saved: Quotation, outcome: 'accept' | 'decline') {
    void this.run(
      (signal) =>
        decideQuotation(saved, outcome, this.api.requestHeaders(), signal),
      'action',
    );
  }

  protected async convert(quotation: Quotation) {
    const controller = this.controller;
    if (!controller || this.busy()) return;
    const date = this.deliveryDate.value;
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      this.actionMessage.set('quotationConvertRefused');
      return;
    }
    this.busy.set(true);
    this.actionMessage.set('busy');
    let saved = quotation;
    // An open offer is accepted first; if the conversion then fails, the
    // accepted quotation stays and the same step only converts.
    if (saved.status === 'issued') {
      const accepted = await decideQuotation(
        saved,
        'accept',
        this.api.requestHeaders(),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (accepted.kind !== 'saved') {
        this.busy.set(false);
        this.actionMessage.set(this.failure(accepted.kind));
        this.actionRefusal.set(accepted.refusal ?? null);
        return;
      }
      saved = accepted.quotation;
      this.result.set({ kind: 'found', quotation: saved });
    }
    // Keep the command for this reviewed revision and date so a retry returns
    // the same order; Sales requires a retry to repeat the delivery date.
    const key = `${saved.id}:${saved.revision}:${date}`;
    if (this.conversion?.key !== key)
      this.conversion = { key, command: crypto.randomUUID() };
    const result = await convertQuotation(
      saved,
      { command: this.conversion.command, deliveryDate: date || undefined },
      this.api.requestHeaders(),
      controller.signal,
    );
    if (controller.signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'converted') {
      this.actionMessage.set(null);
      this.pending.set(null);
      this.retryRead();
      return;
    }
    if (result.kind === 'conflict') this.conversion = undefined;
    this.actionMessage.set(
      result.kind === 'invalid'
        ? 'quotationConvertRefused'
        : this.failure(result.kind),
    );
    this.actionRefusal.set(result.refusal ?? null);
  }

  // The PDF is read with the session's credentials and shown from memory;
  // the Workspace neither stores it nor attaches it to Documents.
  protected async openPdf(saved: Quotation) {
    const controller = this.controller;
    if (!controller || this.pdfBusy()) return;
    this.pdfBusy.set(true);
    this.pdfMessage.set('busy');
    const result = await readQuotationPdf(
      saved,
      this.api.requestHeaders(),
      controller.signal,
    );
    if (controller.signal.aborted) return;
    this.pdfBusy.set(false);
    if (result.kind !== 'ready') {
      this.pdfMessage.set(
        result.kind === 'denied'
          ? 'quotationReadRequired'
          : result.kind === 'draft'
            ? 'quotationPdfDraft'
            : result.kind === 'missing'
              ? 'quotationMissing'
              : 'quotationPdfUnavailable',
      );
      return;
    }
    this.pdfMessage.set(null);
    openPdfBlob(result.pdf);
  }
}
