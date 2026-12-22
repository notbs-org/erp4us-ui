import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { ActionIcon } from './action-icon';
import { ArticleApi, salesOrderRead, type Article } from './article-api';
import { BomArticlePicker } from './bom-article-picker';
import { DocumentDropZone } from './document-drop-zone';
import {
  addDocumentLink,
  deleteInboxDocument,
  documentGrants,
  documentsRoute,
  findLinkArticle,
  listInboxDocuments,
  type DocumentRecord,
  type DocumentSubject,
} from './documents-api';
import { DocumentsContext } from './documents-context';
import { inboxAccept, uploadToInbox } from './documents-inbox-upload';
import { Lookup, type LookupHit, type LookupSearch } from './lookup';
import { mailRecordLabel } from './mail-work-links';
import { partnerRead, searchPartners } from './partner-api';
import { Preferences } from './preferences';
import { RecordCell, RecordList, type RecordColumn } from './record-list';
import { recordScopeQuery } from './record-links';
import { readRecordHits, recordNumberQuery } from './record-number-search';
import { quotationGrants } from './sales-quotation-api';
import { SearchCenter } from './search-center';
import { BrowserIdentity } from './browser-identity';
import { Feedback, ListPanel, PageHeading } from './ui';

type Loaded =
  | { kind: 'loading' }
  | { kind: 'denied' | 'failed' }
  | { kind: 'ok'; items: DocumentRecord[] };
type Notice = { text: string; tone: 'neutral' | 'success' | 'error' };
/** A record to file a document at, as Documents names it. */
type Target = { subject: DocumentSubject; label: string; detail?: string };

const hitOf = (target: Target, detail?: string): LookupHit<Target> => ({
  key: `${target.subject.kind}:${target.subject.id}`,
  label: target.label,
  detail,
  value: { ...target, detail },
});

// Files that belong to no record yet (Documents 1.19): uploaded here, given
// to the assistant in the chat or mailed to the assistant. Each row is
// assigned to a record, turned into an article by the assistant, or deleted.
// Documents decides who sees which row: the owner, or whoever looks after
// everyone's inbox.
@Component({
  imports: [
    ActionIcon,
    BomArticlePicker,
    DocumentDropZone,
    Feedback,
    HlmButtonImports,
    HlmDialogImports,
    HlmLabelImports,
    ListPanel,
    Lookup,
    PageHeading,
    RecordCell,
    RecordList,
  ],
  template: `
    <nabs-page-heading
      [title]="t()('docInbox')"
      [subtitle]="t()('docInboxIntro')"
    />
    @if (!canRead()) {
      <nabs-feedback
        [message]="
          t()(api.freshCredential() ? 'docInboxDenied' : 'documentsSignIn')
        "
      />
    } @else {
      @if (canUpload()) {
        <nabs-document-drop-zone
          fieldId="documents-inbox-upload"
          hint="docInboxDropHint"
          action="docInboxUpload"
          [accept]="accept"
          [disabled]="uploading()"
          (files)="upload($event)"
        />
      }
      @if (notice(); as shown) {
        <nabs-feedback [tone]="shown.tone" [message]="shown.text" />
      }
      <section
        nabsListPanel
        headingId="documents-inbox-results"
        [showTitle]="false"
        [title]="t()('docInbox')"
      >
        @let state = loaded();
        @if (state.kind === 'loading') {
          <nabs-feedback [message]="t()('documentsLoading')" />
        } @else if (state.kind === 'denied') {
          <nabs-feedback tone="error" [message]="t()('docInboxDenied')" />
        } @else if (state.kind === 'failed') {
          <nabs-feedback tone="error" [message]="t()('docInboxUnavailable')" />
          <button hlmBtn variant="outline" type="button" (click)="reload()">
            <nabs-action-icon action="retry" />
            {{ t()('docInboxRetry') }}
          </button>
        } @else if (state.kind === 'ok' && state.items.length) {
          @let items = state.items;
          <nabs-record-list
            [caption]="t()('docInbox')"
            [hideCaption]="true"
            [columns]="columns()"
            [rows]="items"
            key="document_id"
          >
            <ng-template [nabsCellOf]="items" nabsCell="actions" let-row>
              @if (confirmDelete() === row.document_id) {
                <span class="inline-flex flex-wrap items-center gap-2">
                  <span class="text-sm">{{
                    t()('docInboxDeleteConfirm').replace('{name}', row.title)
                  }}</span>
                  <button
                    hlmBtn
                    size="sm"
                    variant="destructive"
                    type="button"
                    [disabled]="working()"
                    (click)="remove(row)"
                  >
                    <nabs-action-icon action="delete" />
                    {{ t()('docInboxDelete') }}
                  </button>
                  <button
                    hlmBtn
                    size="sm"
                    variant="outline"
                    type="button"
                    (click)="confirmDelete.set(null)"
                  >
                    <nabs-action-icon action="cancel" />
                    {{ t()('cancel') }}
                  </button>
                </span>
              } @else {
                <span class="inline-flex flex-wrap gap-2">
                  @if (canLink()) {
                    <button
                      hlmBtn
                      size="sm"
                      variant="outline"
                      type="button"
                      [disabled]="working()"
                      (click)="openAssign(row)"
                    >
                      <nabs-action-icon action="link" />
                      {{ t()('docInboxAssign') }}
                    </button>
                  }
                  @if (canPrepare()) {
                    <button
                      hlmBtn
                      size="sm"
                      variant="outline"
                      type="button"
                      [disabled]="working()"
                      (click)="prepare(row)"
                    >
                      <nabs-action-icon action="prepare" />
                      {{ t()('docInboxArticle') }}
                    </button>
                  }
                  @if (canUpload()) {
                    <button
                      hlmBtn
                      size="sm"
                      variant="ghost"
                      type="button"
                      [disabled]="working()"
                      [attr.aria-label]="
                        t()('docInboxDelete') + ' · ' + row.title
                      "
                      [title]="t()('docInboxDelete')"
                      (click)="confirmDelete.set(row.document_id)"
                    >
                      <nabs-action-icon action="delete" />
                    </button>
                  }
                </span>
              }
            </ng-template>
          </nabs-record-list>
        } @else {
          <p class="text-muted-foreground">{{ t()('docInboxEmpty') }}</p>
        }
      </section>
    }

    <hlm-dialog #assignDialog (closed)="closeAssign()">
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h3 hlmDialogTitle>
            {{
              t()('docInboxAssignTitle').replace(
                '{name}',
                assigning()?.title ?? ''
              )
            }}
          </h3>
          <p hlmDialogDescription>{{ t()('docInboxAssignIntro') }}</p>
        </hlm-dialog-header>
        <div class="grid gap-4">
          @if (canReadArticles()) {
            <nabs-bom-article-picker
              fieldId="documents-inbox-article"
              [connect]="articleOwner"
              [read]="findArticle"
              [disabled]="working()"
              (selected)="chooseArticle($event)"
            />
          }
          @if (canReadPartners()) {
            <div class="grid gap-1.5">
              <label hlmLabel for="documents-inbox-partner">{{
                t()('docInboxAssignPartner')
              }}</label>
              <nabs-lookup
                inputId="documents-inbox-partner"
                [placeholder]="t()('docInboxAssignPartnerHint')"
                [search]="partnerSearch"
                [empty]="t()('docInboxAssignNone')"
                [disabled]="working()"
                [(value)]="partnerHit"
                (valueChange)="choose($event, 'partner')"
                (edited)="choose(null)"
              />
            </div>
          }
          <div class="grid gap-1.5">
            <label hlmLabel for="documents-inbox-number">{{
              t()('docInboxAssignNumber')
            }}</label>
            <nabs-lookup
              inputId="documents-inbox-number"
              [mono]="true"
              [placeholder]="t()('docInboxAssignNumberHint')"
              [search]="numberSearch"
              [empty]="t()('docInboxAssignNone')"
              [disabled]="working()"
              [(value)]="numberHit"
              (valueChange)="choose($event, 'number')"
              (edited)="choose(null)"
            />
          </div>
          @if (dialogNotice(); as shown) {
            <nabs-feedback tone="error" [message]="shown" />
          }
        </div>
        <!-- A long record name wraps; Cancel stays in reach. -->
        <hlm-dialog-footer class="sm:flex-wrap">
          <button
            hlmBtn
            variant="outline"
            type="button"
            [disabled]="working()"
            (click)="ctx.close()"
          >
            <nabs-action-icon action="cancel" />
            {{ t()('cancel') }}
          </button>
          @if (target(); as chosen) {
            <button
              hlmBtn
              type="button"
              class="h-auto min-h-9 max-w-full min-w-0 whitespace-normal text-start"
              [disabled]="working()"
              (click)="assign(chosen)"
            >
              <nabs-action-icon action="link" />
              {{
                t()('docInboxAssignTo').replace(
                  '{record}',
                  chosen.detail
                    ? chosen.label + ' · ' + chosen.detail
                    : chosen.label
                )
              }}
            </button>
          }
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class DocumentsInbox {
  protected readonly api = inject(ArticleApi);
  protected readonly documents = inject(DocumentsContext);
  protected readonly t = inject(Preferences).t;
  private readonly searchCenter = inject(SearchCenter);
  private readonly identity = inject(BrowserIdentity);
  protected readonly accept = inboxAccept;
  protected readonly loaded = signal<Loaded>({ kind: 'loading' });
  protected readonly notice = signal<Notice | null>(null);
  protected readonly uploading = signal(false);
  protected readonly working = signal(false);
  protected readonly confirmDelete = signal<string | null>(null);
  protected readonly assigning = signal<DocumentRecord | null>(null);
  protected readonly target = signal<Target | null>(null);
  protected readonly dialogNotice = signal<string | null>(null);
  private readonly dialog = viewChild<HlmDialog>('assignDialog');
  private readonly reloads = signal(0);
  private controller = new AbortController();

  protected readonly canRead = computed(
    () => this.api.freshCredential() && this.documents.can(documentGrants.read),
  );
  protected readonly canUpload = computed(() =>
    this.documents.can(documentGrants.upload),
  );
  protected readonly canLink = computed(() =>
    this.documents.can(documentGrants.link),
  );
  // The assistant reads the file with the person's own rights and prepares
  // an article; the person confirms it there.
  protected readonly canPrepare = computed(
    () =>
      this.identity.available()?.workspaceAssistant === true &&
      this.documents.can(documentGrants.download),
  );
  private readonly has = (grant: string) =>
    this.api.grant()?.permissions.includes(grant) ?? false;
  protected readonly canReadArticles = computed(() =>
    this.has('master-data.article.read'),
  );
  protected readonly canReadPartners = computed(() => this.has(partnerRead));

  protected readonly columns = computed((): RecordColumn<DocumentRecord>[] => {
    const t = this.t();
    const scope = recordScopeQuery(this.documents.scope());
    return [
      {
        key: 'file',
        summary: 'title',
        header: true,
        label: t('docInboxFile'),
        value: (row) =>
          row.title === row.current.file_name
            ? row.title
            : `${row.title} · ${row.current.file_name}`,
        sort: (row) => row.title,
        link: (row) =>
          scope
            ? { route: [documentsRoute, row.document_id], queryParams: scope }
            : null,
      },
      {
        key: 'from',
        summary: 'reference',
        label: t('docInboxFrom'),
        value: (row) => this.from(row),
        sort: (row) => this.from(row),
      },
      {
        key: 'received',
        label: t('docInboxReceived'),
        value: (row) => this.documents.date(row.created_at),
        sort: (row) => row.created_at,
      },
      { key: 'actions', label: t('docInboxActions'), hiddenLabel: true },
    ];
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.controller.abort());
    effect(() => {
      this.documents.context();
      this.reloads();
      if (!this.canRead()) return;
      untracked(() => void this.load());
    });
  }

  protected reload() {
    this.reloads.update((count) => count + 1);
  }

  private from(row: DocumentRecord) {
    return (
      row.receivedFrom ??
      row.released?.byName ??
      this.t()('docInboxUnknownSender')
    );
  }

  private fresh() {
    this.controller.abort();
    this.controller = new AbortController();
    return this.controller.signal;
  }

  private async load() {
    const context = this.documents.context();
    const signal = this.fresh();
    this.loaded.set({ kind: 'loading' });
    const result = await listInboxDocuments(this.documents.headers(), signal);
    if (!this.documents.current(context, signal)) return;
    this.loaded.set(
      result.ok
        ? { kind: 'ok', items: result.value }
        : {
            kind:
              result.status === 401 || result.status === 403
                ? 'denied'
                : 'failed',
          },
    );
  }

  protected async upload(files: readonly File[]) {
    if (this.uploading()) return;
    const context = this.documents.context();
    const signal = this.controller.signal;
    this.uploading.set(true);
    this.notice.set(null);
    // Every file is tried; the notice sums up which arrived and which not, so
    // nobody uploads the whole group again and doubles the first files.
    const chosen = files.slice(0, 20);
    const failed: string[] = [];
    for (const file of chosen) {
      this.notice.set({
        text: this.t()('docInboxUploading').replace('{name}', file.name),
        tone: 'neutral',
      });
      const result = await uploadToInbox(file, {
        headers: () => this.documents.headers(),
        current: () =>
          this.documents.current(context, signal) && this.canUpload(),
        signal,
      });
      if (!this.documents.current(context, signal)) return;
      if (!('documentId' in result))
        failed.push(
          `${this.t()('docInboxUploadFailed').replace('{name}', file.name)} ${this.t()(result.message)}`,
        );
    }
    const t = this.t();
    const done = chosen.length - failed.length;
    const last: Notice | null = !chosen.length
      ? null
      : !failed.length
        ? {
            text:
              chosen.length === 1
                ? t('docInboxUploaded').replace('{name}', chosen[0].name)
                : t('docInboxUploadedSome')
                    .replace('{done}', String(done))
                    .replace('{total}', String(chosen.length)),
            tone: 'success',
          }
        : {
            text: [
              chosen.length > 1
                ? t('docInboxUploadedSome')
                    .replace('{done}', String(done))
                    .replace('{total}', String(chosen.length))
                : '',
              ...failed,
            ]
              .filter(Boolean)
              .join(' '),
            tone: 'error',
          };
    this.uploading.set(false);
    this.notice.set(last);
    this.reload();
  }

  protected prepare(row: DocumentRecord) {
    const ask = this.t()('assistantFromDocumentAsk');
    this.searchCenter.ask(ask, `${ask}: ${row.title}`, {
      document_id: row.document_id,
    });
  }

  protected async remove(row: DocumentRecord) {
    if (this.working()) return;
    const context = this.documents.context();
    const signal = this.controller.signal;
    this.working.set(true);
    const result = await deleteInboxDocument(
      row,
      this.documents.headers(),
      signal,
    );
    if (!this.documents.current(context, signal)) return;
    this.working.set(false);
    this.confirmDelete.set(null);
    this.notice.set(
      result.ok
        ? {
            text: this.t()('docInboxDeleted').replace('{name}', row.title),
            tone: 'success',
          }
        : {
            text: this.t()(
              result.status === 409
                ? 'docInboxChanged'
                : 'docInboxDeleteFailed',
            ),
            tone: 'error',
          },
    );
    this.reload();
  }

  // --- assigning a file to a record --------------------------------------

  protected openAssign(row: DocumentRecord) {
    this.assigning.set(row);
    this.target.set(null);
    this.partnerHit.set(null);
    this.numberHit.set(null);
    this.dialogNotice.set(null);
    this.dialog()?.open();
  }

  protected closeAssign() {
    this.assigning.set(null);
    this.target.set(null);
  }

  /** The partner and the number field each hold a choice; only the latest
   * one is filed, so choosing in one field empties the other. */
  protected readonly partnerHit = signal<LookupHit<Target> | null>(null);
  protected readonly numberHit = signal<LookupHit<Target> | null>(null);

  protected choose(hit: LookupHit<Target> | null, from?: 'partner' | 'number') {
    this.target.set(hit?.value ?? null);
    this.dialogNotice.set(null);
    if (!hit) return;
    if (from !== 'partner') this.partnerHit.set(null);
    if (from !== 'number') this.numberHit.set(null);
  }

  protected chooseArticle(article: Article | null) {
    this.target.set(
      article
        ? {
            subject: { kind: 'article', id: article.id.toLowerCase() },
            label: article.sku,
            detail: article.name,
          }
        : null,
    );
    this.dialogNotice.set(null);
    if (article) {
      this.partnerHit.set(null);
      this.numberHit.set(null);
    }
  }

  protected async assign(chosen: Target) {
    const row = this.assigning();
    if (!row || this.working()) return;
    const context = this.documents.context();
    const signal = this.controller.signal;
    this.working.set(true);
    const result = await addDocumentLink(
      row,
      chosen.subject,
      this.documents.headers(),
      signal,
    );
    if (!this.documents.current(context, signal)) return;
    this.working.set(false);
    if (!result.ok) {
      this.dialogNotice.set(
        this.t()(
          result.status === 409 ? 'docInboxChanged' : 'docInboxAssignFailed',
        ),
      );
      if (result.status === 409) this.reload();
      return;
    }
    this.dialog()?.close();
    this.notice.set({
      text: this.t()('docInboxAssigned')
        .replace('{name}', row.title)
        .replace('{record}', chosen.label),
      tone: 'success',
    });
    this.reload();
  }

  protected readonly findArticle = findLinkArticle;
  protected readonly articleOwner = (signal: AbortSignal) => {
    const context = this.documents.context();
    return {
      headers: this.documents.headers(),
      signal,
      current: () => !signal.aborted && this.documents.current(context),
    };
  };

  protected readonly partnerSearch: LookupSearch<Target> = async (
    text,
    signal,
  ) => {
    const headers = this.documents.headers();
    const [customers, suppliers] = await Promise.all([
      searchPartners(headers, signal, 'customer', text),
      searchPartners(headers, signal, 'supplier', text),
    ]);
    if (customers.kind !== 'ready' && suppliers.kind !== 'ready')
      return { note: this.t()('unavailable') };
    const found = new Map<string, LookupHit<Target>>();
    for (const read of [customers, suppliers])
      if (read.kind === 'ready')
        for (const partner of read.items)
          found.set(
            partner.id,
            hitOf(
              {
                subject: { kind: 'partner', id: partner.id.toLowerCase() },
                label: partner.name,
              },
              partner.code,
            ),
          );
    return [...found.values()].slice(0, 6);
  };

  protected readonly numberSearch: LookupSearch<Target> = async (
    text,
    signal,
  ) => {
    const query = recordNumberQuery(text);
    if (!query) return [];
    const t = this.t();
    const headers = this.documents.headers();
    // `PO-30`, `SO-15`, `SQ-23`: the padded number or the typed prefix. Links
    // store the record's ID, never its number.
    const hits = await readRecordHits(
      query,
      {
        quotation: this.has(quotationGrants.read),
        'sales-order': this.has(salesOrderRead),
        'delivery-note': false,
        'purchase-order': this.api.canReadPurchaseOrders(),
      },
      {},
      headers,
      signal,
    ).catch(() => null);
    if (!hits) return { note: t('unavailable') };
    return hits.items.flatMap((hit) => {
      if (!hit.id) return [];
      const kind =
        hit.kind === 'quotation'
          ? 'sales-quotation'
          : hit.kind === 'purchase-order'
            ? 'order-purchase-order'
            : 'sales-order';
      return [
        hitOf(
          {
            subject: { kind, id: hit.id },
            label: mailRecordLabel(t, { kind, number: hit.number }),
          },
          hit.detail,
        ),
      ];
    });
  };
}
