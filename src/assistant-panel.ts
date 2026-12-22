import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  linkedSignal,
  signal,
  type Signal,
} from '@angular/core';
import { ArticleApi } from './article-api';
import { BrowserIdentity } from './browser-identity';
import { documentGrants } from './documents-api';
import { inboxAccept } from './documents-inbox-upload';
import { importAccept, importGrants } from './master-data-import-api';
import type { Message } from './messages';
import type { RecordKind } from './record-icon';
import type { AssistantAbout } from './search-center';

/** The record a page shows, offered to the assistant as context. */
export interface AssistantRecord {
  readonly kind: RecordKind;
  // The business number the assistant finds the record by.
  readonly code: string;
  readonly name?: string | null;
}

/** What the sheet does next once it is open. */
export type AssistantRequest =
  | { kind: 'ask'; text: string; label?: string; about?: AssistantAbout }
  | { kind: 'file'; file: File; text: string }
  | { kind: 'proposal'; id: string };

// Two to four short questions a person on this kind of page asks first.
const recordStarters: Partial<Record<RecordKind, readonly Message[]>> = {
  'sales-order': [
    'assistantStarterOrderRisk',
    'assistantStarterOrderMissing',
    'assistantStarterOrderReady',
  ],
  article: [
    'assistantStarterArticleStock',
    'assistantStarterArticleSupplier',
    'assistantStarterArticleOrders',
  ],
  partner: [
    'assistantStarterPartnerStatus',
    'assistantStarterPartnerOrders',
    'assistantStarterPartnerInvoices',
  ],
  quotation: [
    'assistantStarterQuotationOrder',
    'assistantStarterQuotationOpen',
  ],
  'purchase-order': [
    'assistantStarterPurchaseArrival',
    'assistantStarterPurchaseConfirmed',
  ],
  'assembly-order': ['assistantStarterAssemblyMissing'],
  invoice: ['assistantStarterInvoicePaid'],
};
const areaStarters: readonly [RegExp, readonly Message[]][] = [
  [
    /^\/sales\/calculations/,
    ['assistantStarterCalculationsSimilar', 'assistantStarterSalesQuotations'],
  ],
  [
    /^\/sales/,
    ['assistantStarterSalesRisk', 'assistantStarterSalesQuotations'],
  ],
  [
    /^\/(purchas|procurement)/,
    ['assistantStarterPurchaseLate', 'assistantStarterShortages'],
  ],
  [
    /^\/(products|inventory|warehouse)/,
    ['assistantStarterBelowMinimum', 'assistantStarterShortages'],
  ],
  [/^\/partners/, ['assistantStarterOverdue', 'assistantStarterSalesRisk']],
  [/^\/documents/, ['assistantStarterDocument']],
];
const homeStarters: readonly Message[] = [
  'assistantStarterToday',
  'assistantStarterSalesRisk',
  'assistantStarterShortages',
];

/** The starter questions for a record or, without one, for the page. */
export function starterQuestions(
  record: AssistantRecord | null,
  path: string,
): readonly Message[] {
  if (record) return recordStarters[record.kind] ?? [];
  return areaStarters.find(([area]) => area.test(path))?.[1] ?? homeStarters;
}

/**
 * Opens the assistant sheet from anywhere (the central search, page
 * actions, the start page) and holds what it should do next. Record pages
 * name their record here; the sheet offers it as removable context.
 */
@Injectable({ providedIn: 'root' })
export class AssistantPanel {
  private readonly api = inject(ArticleApi);
  private readonly identity = inject(BrowserIdentity);
  readonly enabled = computed(
    () => this.identity.available()?.workspaceAssistant === true,
  );
  readonly opened = signal(false);
  // A new session or company drops a request that was not sent yet.
  readonly request = linkedSignal<unknown, AssistantRequest | null>({
    source: this.api.scopedContext,
    computation: () => null,
  });
  private readonly records = signal<
    readonly Signal<AssistantRecord | null | undefined>[]
  >([]);
  readonly record = computed(() => this.records().at(-1)?.() ?? null);

  private readonly has = (grant: string) =>
    this.api.grant()?.permissions.includes(grant) ?? false;
  // A spreadsheet of customers, suppliers or articles goes to the assistant,
  // which answers with Master Data's dry run and a proposal to import it.
  readonly canImport = computed(
    () => this.enabled() && this.has(importGrants.check),
  );
  // Any other file goes to the person's documents inbox; the assistant then
  // reads it with their rights and prepares an article (or what the typed
  // words ask for). Confirming files the document at the new record.
  readonly canFile = computed(
    () =>
      this.enabled() &&
      this.has(documentGrants.upload) &&
      this.has(documentGrants.read),
  );
  readonly attachAccept = computed(() =>
    [this.canImport() ? importAccept : '', this.canFile() ? inboxAccept : '']
      .filter(Boolean)
      .join(','),
  );
  readonly attachLabel = computed<Message>(() =>
    this.canFile() ? 'assistantAttachFile' : 'assistantImportFile',
  );

  show() {
    if (this.enabled()) this.opened.set(true);
  }

  close() {
    this.opened.set(false);
  }

  /** Opens the sheet and sends the question; the conversation shows
   * `label` in its place. */
  ask(text: string, label?: string, about?: AssistantAbout) {
    this.send({ kind: 'ask', text, label, about });
  }

  /** Stores the file in the person's inbox, then asks about it. */
  attach(file: File, text = '') {
    this.send({ kind: 'file', file, text });
  }

  /** Shows one of the person's open proposals in the conversation. */
  review(id: string) {
    this.send({ kind: 'proposal', id });
  }

  private send(request: AssistantRequest) {
    if (!this.enabled()) return;
    this.request.set(request);
    this.opened.set(true);
  }

  /** Names the record the current page shows until the page closes. */
  about(
    record: () => AssistantRecord | null | undefined,
    destroyRef = inject(DestroyRef),
  ): void {
    const source = computed(record);
    this.records.update((records) => [...records, source]);
    destroyRef.onDestroy(() =>
      this.records.update((records) =>
        records.filter((item) => item !== source),
      ),
    );
  }
}
