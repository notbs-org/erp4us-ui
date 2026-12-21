import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { tagQuery } from './tag-values';
import { MailNewBlock } from './mail-new-block';
import { ActionIcon } from './action-icon';
import { PurchaseOrderChanges } from './purchase-order-changes';
import {
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  type TemplateRef,
  viewChild,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BrowserIdentity } from './browser-identity';
import { ArticleApi, purchaseOrderRead } from './article-api';
import type { Message } from './messages';
import { FilterBar } from './filter-bar';
import { PageStepper, type PageSize } from './page-stepper';
import { PageSearch, type PageSearchContext } from './page-search';
import { Preferences } from './preferences';
import {
  isPurchaseOrderNumber,
  purchaseDirectoryRoute,
  purchaseOrderSelector,
  purchaseSkuPattern,
  purchaseSupplierCodePattern,
  readPurchaseDirectory,
  type PurchaseDirectoryFilters,
} from './purchase-directory-api';
import { isPurchaseRecordId } from './purchase-batch-api';
import { PurchaseOrderEvidence } from './purchase-order-evidence';
import {
  purchaseViewParam,
  recordLinkScope,
  recordScopeQuery,
  recordScopeStatus,
} from './record-links';
import { RecordCell, RecordList, type RecordColumn } from './record-list';
import { Values } from './values';
import {
  Feedback,
  ListPanel,
  PageHeading,
  StatusLabel,
  type Crumb,
} from './ui';
import { OrderPurchaseList } from './order-purchase-list';
import { RecordTags } from './record-tags';
import {
  orderPurchasingGrants,
  readOrderPurchaseOrder,
  type OrderPurchaseOrder,
} from './order-purchasing-api';
import { StockPurchaseOrders } from './stock-purchase-orders';
import { goodsReceiptGrants, goodsReceiptRoute } from './goods-receipt-route';
import { salesOrdersRoute } from './sales-api';
import { RouterLink } from '@angular/router';
import { DocumentTitle } from './document-title';
import { WorkspaceRecords } from './workspace-records';

type DirectoryResult = Awaited<ReturnType<typeof readPurchaseDirectory>>;
type DirectoryOrder = Extract<
  DirectoryResult,
  { kind: 'ready' }
>['items'][number];
// All purchase orders (for Sales orders and stock) first; the batches
// issued from material plans are their own view.
type PurchaseListMode = 'sales' | 'overdue' | 'unconfirmed' | 'issued';

@Component({
  imports: [
    HlmNativeSelectImports,
    MailNewBlock,
    ActionIcon,
    HlmButtonImports,
    OrderPurchaseList,
    RecordTags,
    Feedback,
    FilterBar,
    ListPanel,
    PageHeading,
    PageStepper,
    PurchaseOrderEvidence,
    ReactiveFormsModule,
    RecordCell,
    RecordList,
    StatusLabel,
    StockPurchaseOrders,
    RouterLink,
  ],
  templateUrl: './purchase-directory.html',
  styles: `
    :host {
      display: block;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class PurchaseDirectory {
  private readonly api = inject(ArticleApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly identity = inject(BrowserIdentity);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly directoryRoute = purchaseDirectoryRoute;
  private readonly path = toSignal(this.route.url, { requireSync: true });
  private readonly query = toSignal(this.route.queryParamMap, {
    requireSync: true,
  });
  protected readonly reference = computed(() => this.path()[1]?.path);
  protected readonly mode = computed<PurchaseListMode>(
    () => purchaseViewParam(this.query()) ?? 'sales',
  );
  private readonly scope = computed(() => {
    const query = this.query();
    if (!this.reference() && !query.keys.length) return null;
    const view = !this.reference() && purchaseViewParam(query);
    if (
      query.keys.length !== (view ? 3 : 2) ||
      (view === 'unconfirmed' && !this.identity.available()?.workspaceAttention)
    )
      return 'invalid';
    return recordLinkScope(query) ?? 'invalid';
  });
  protected readonly scopeLabel = computed(() => {
    const scope = this.scope();
    return scope && scope !== 'invalid' ? this.api.scopeLabel(scope) : null;
  });
  private readonly access = computed(() => {
    const reference = this.reference();
    const scope = this.scope();
    const selector = reference ? purchaseOrderSelector(reference) : null;
    if (
      scope === 'invalid' ||
      (reference && (!selector || !scope)) ||
      this.path().some((segment) => Object.keys(segment.parameters).length)
    )
      return { error: 'recordScopeDenied' } as const;
    if (!this.api.freshCredential())
      return { error: 'purchaseDirectorySignIn' } as const;
    const grant = this.api.grant();
    const error = recordScopeStatus(
      scope,
      grant,
      this.api.grants(),
      purchaseOrderRead,
    );
    if (error) return { error };
    if (!grant || !this.api.canReadPurchaseOrders())
      return { error: 'purchaseDenied' } as const;
    return { selector, grant, context: this.api.scopedContext() };
  });
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.access().grant),
  );
  protected readonly crumbs = computed<readonly Crumb[]>(() => {
    const scope = this.scope();
    return this.reference()
      ? [
          {
            label: 'purchaseDirectory',
            route: purchaseDirectoryRoute,
            queryParams: recordScopeQuery(
              scope && scope !== 'invalid' ? scope : undefined,
            ),
          },
        ]
      : [];
  });

  protected readonly form = new FormGroup({
    order: new FormControl('', { nonNullable: true }),
    supplier: new FormControl('', { nonNullable: true }),
    sku: new FormControl('', { nonNullable: true }),
  });
  protected readonly invalid = linkedSignal(() => {
    this.access();
    return false;
  });
  private readonly search = linkedSignal<
    ReturnType<PurchaseDirectory['access']>,
    { filters: PurchaseDirectoryFilters; cursors: readonly (string | null)[] }
  >({
    source: this.access,
    computation: () => ({ filters: {}, cursors: [null] }),
  });
  protected readonly applied = computed(() =>
    Object.values(this.search().filters).join(' · '),
  );
  protected readonly activeFilters = computed(() => {
    const applied = this.applied();
    const mode = this.mode();
    return [
      ...(mode !== this.modes()[0]
        ? [{ key: 'mode', label: this.t()(this.modeLabels[mode]) }]
        : []),
      ...(mode === 'issued' && applied
        ? [{ key: 'search', label: `“${applied}”` }]
        : []),
      ...(this.tag() && mode !== 'issued'
        ? [{ key: 'tag', label: '#' + this.tag() }]
        : []),
    ];
  });
  protected readonly searchBy = new FormControl<
    'auto' | 'order' | 'supplier' | 'sku'
  >('auto', { nonNullable: true });
  private readonly searchFilters =
    viewChild<TemplateRef<unknown>>('searchFilters');
  private readonly pageSearchContext: PageSearchContext = {
    label: 'purchaseDirectory',
    placeholder: 'searchPlaceholderPurchaseOrders',
    // Keep search text out of scoped directory links.
    url: 'memory',
    available: computed(() => !this.reference() && !!this.access().grant),
    query: computed(() => {
      const tag = this.tag();
      if (tag) return '#' + tag;
      return this.mode() === 'issued' ? this.applied() : '';
    }),
    filters: this.searchFilters,
    search: (text) => void this.searchIssued(text),
    clear: () => this.clear(),
  };
  /** "#tag" lists the purchase orders for sales orders and stock with it. */
  protected readonly tag = signal<string | null>(null);
  private async searchIssued(text: string) {
    const context = this.api.scopedContext();
    const tag = tagQuery(text);
    this.tag.set(tag);
    if (tag) {
      if (this.mode() === 'issued') await this.show('sales');
      return;
    }
    // A purchase order number opens that order, wherever it was raised.
    if (this.searchBy.value !== 'supplier' && this.searchBy.value !== 'sku') {
      const number = text.trim().toUpperCase();
      if (isPurchaseOrderNumber(number)) {
        void this.router.navigate([purchaseDirectoryRoute, number], {
          queryParams: this.scopeQuery(),
        });
        return;
      }
    }
    if (this.mode() !== 'issued' && !(await this.show('issued'))) return;
    if (context !== this.api.scopedContext() || !this.allowed()) return;
    this.form.reset();
    const field = this.searchBy.value;
    // Any reference: an order number or ID selects the order, otherwise the SKU.
    const target =
      field !== 'auto' ? field : purchaseOrderSelector(text) ? 'order' : 'sku';
    if (text) this.form.controls[target].setValue(text);
    this.apply();
  }
  protected readonly pageNumber = computed(() => this.search().cursors.length);
  protected readonly pageSize = signal<PageSize>(10);
  protected resize(size: PageSize) {
    this.pageSize.set(size);
    this.search.update(({ filters }) => ({ filters, cursors: [null] }));
  }
  protected readonly allowed = computed(() => !!this.access().grant);
  protected readonly modes = computed<PurchaseListMode[]>(() => [
    'sales',
    'overdue',
    ...(this.identity.available()?.workspaceAttention
      ? ['unconfirmed' as const]
      : []),
    'issued',
  ]);
  protected readonly modeLabels = {
    issued: 'purchaseDirectoryAllIssued',
    sales: 'purchaseDirectoryForSales',
    overdue: 'orderPurchasingOverdue',
    unconfirmed: 'purchaseUnconfirmed',
  } as const satisfies Record<PurchaseListMode, Message>;
  protected readonly facets = computed(() =>
    this.modes().length < 2
      ? []
      : [
          {
            key: 'mode',
            label: this.t()('purchaseDirectoryShow'),
            options: this.modes().map((value) => ({
              value,
              label: this.t()(this.modeLabels[value]),
            })),
          },
        ],
  );
  protected changeMode(value: string) {
    const mode = this.modes().find((item) => item === value);
    if (!mode || mode === this.mode()) return;
    void this.show(mode);
  }
  private show(mode: PurchaseListMode) {
    return this.router.navigate([purchaseDirectoryRoute], {
      queryParams: {
        ...this.scopeQuery(),
        view: mode === 'sales' ? null : mode,
      },
      replaceUrl: true,
    });
  }
  protected readonly listTitles = {
    issued: 'purchaseIssued',
    sales: 'orderPurchaseList',
    overdue: 'purchaseDirectoryOverdueTitle',
    unconfirmed: 'purchaseUnconfirmed',
  } as const satisfies Record<PurchaseListMode, Message>;
  private readonly format = inject(Values).format;
  protected readonly orderKey = (item: DirectoryOrder) =>
    item.order.purchase_order_id;
  protected readonly columns = computed((): RecordColumn<DirectoryOrder>[] => {
    const t = this.t();
    const format = this.format();
    const scope = this.scopeQuery();
    return [
      {
        key: 'number',
        label: t('purchaseDirectoryDetail'),
        header: true,
        summary: 'reference',
        value: (item) => item.number ?? t('purchaseDirectoryUnnumbered'),
        link: (item) => ({
          route: [
            purchaseDirectoryRoute,
            item.number ?? item.order.purchase_order_id,
          ],
          queryParams: scope,
        }),
      },
      {
        key: 'supplier',
        summary: 'title',
        label: t('supplier'),
        value: (item) =>
          `${item.order.supplier.name} · ${item.order.supplier.code}`,
      },
      {
        key: 'issued',
        sort: (item) => item.issuedAt,
        summary: 'figure',
        label: t('purchaseIssuedAt'),
        value: (item) => format.instant(item.issuedAt),
      },
      {
        key: 'due',
        sort: (item) => item.confirmedDate ?? item.expectedDate ?? '',
        label: t('purchaseDirectoryDue'),
        value: (item) => {
          if (item.confirmedDate) return format.date(item.confirmedDate);
          if (!item.expectedDate) return '';
          return `${format.date(item.expectedDate)} (${t('purchaseDirectoryExpected')})`;
        },
      },
      {
        key: 'state',
        label: t('salesOrderStatus'),
        summary: 'status',
        sort: (item) => t(this.state(item).label),
      },
    ];
  });
  /** Exceptions first: overdue, then unconfirmed, each in directory order. */
  protected readonly rows = computed(() => {
    const items = this.page()?.items;
    if (!items) return null;
    const rank = (item: DirectoryOrder) =>
      item.overdue ? 0 : item.confirmedDate ? 2 : 1;
    return [...items].sort((a, b) => rank(a) - rank(b));
  });
  protected state(item: DirectoryOrder) {
    return item.overdue
      ? ({
          label: 'orderPurchasingOverdue',
          tone: 'error',
          icon: 'attention',
        } as const)
      : item.confirmedDate
        ? ({
            label: 'purchaseDirectoryConfirmed',
            tone: 'success',
            icon: 'done',
          } as const)
        : ({
            label: 'purchaseDirectoryUnconfirmed',
            tone: 'warning',
            icon: 'pending',
          } as const);
  }
  private readonly reload = signal(0);
  private readonly changes = inject(PurchaseOrderChanges);
  private readonly request = computed(() => ({
    access: this.access(),
    search: this.search(),
    revision: this.reload(),
    purchaseRevision: this.changes.revision(),
  }));
  protected readonly result = linkedSignal<
    ReturnType<PurchaseDirectory['request']>,
    DirectoryResult | null
  >({
    source: this.request,
    computation: () => null,
  });
  protected readonly page = computed(() => {
    const result = this.result();
    return result?.kind === 'ready' ? result : null;
  });
  protected readonly order = computed(() =>
    this.reference() ? this.page()?.items[0] : undefined,
  );
  /** The purchase order raised for a Sales order or for stock that the
   * reference names; such orders are not part of the issued batches. */
  protected readonly raised = linkedSignal<
    ReturnType<PurchaseDirectory['request']>,
    OrderPurchaseOrder[] | null
  >({ source: this.request, computation: () => null });
  protected readonly raisedLinks = computed(() => {
    const order = this.raised()?.[0];
    const held = this.api.grant()?.permissions ?? [];
    const scope = this.scopeQuery();
    if (!order || !scope) return null;
    return {
      sales: order.salesOrderId
        ? { route: [salesOrdersRoute, order.salesOrderId], queryParams: scope }
        : null,
      receipt:
        order.number &&
        order.state !== 'draft' &&
        order.state !== 'cancelled' &&
        goodsReceiptGrants.every((grant) => held.includes(grant))
          ? { route: [goodsReceiptRoute, order.number], queryParams: scope }
          : null,
    };
  });
  protected readonly message = computed<Message | null>(() => {
    const failure = this.access().error;
    if (failure) return failure;
    if (this.raised()) return null;
    const result = this.result();
    switch (result?.kind) {
      case 'ready':
        return result.items.length
          ? null
          : this.reference()
            ? 'purchaseDirectoryMissing'
            : 'purchaseDirectoryEmpty';
      case 'denied':
        return 'purchaseDenied';
      case 'rejected':
        return 'purchaseDirectoryRejected';
      case 'unavailable':
        return 'purchaseDirectoryUnavailable';
      default:
        return 'busy';
    }
  });

  constructor() {
    inject(WorkspaceRecords).watch(() => {
      const raised = this.raised()?.[0];
      if (raised?.number)
        return {
          area: 'purchaseDirectory',
          route: [purchaseDirectoryRoute, raised.number],
          label: `${raised.number} · ${raised.supplier.name}`,
        };
      const saved = this.order();
      return saved
        ? {
            area: 'purchaseDirectory',
            route: [
              purchaseDirectoryRoute,
              saved.number ?? saved.order.purchase_order_id,
            ],
            label: `${saved.number ?? this.t()('purchaseDirectoryUnnumbered')} · ${saved.order.supplier.name}`,
          }
        : null;
    });
    inject(DocumentTitle).record(() => {
      const raised = this.raised()?.[0];
      if (raised) return raised.number ?? this.t()('orderPurchasingDraft');
      const order = this.order();
      return order
        ? (order.number ?? this.t()('purchaseDirectoryUnnumbered'))
        : undefined;
    });
    inject(PageSearch).register(this.pageSearchContext);
    effect(() => {
      this.access();
      this.form.reset();
    });
    effect((onCleanup) => {
      const request = this.request();
      const { access, search } = request;
      if (!access.selector && this.mode() !== 'issued') return;
      if (!access.grant || !this.api.credentialStillCurrent()) return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      const filters = access.selector ?? {
        ...search.filters,
        state: 'issued' as const,
      };
      const reference = this.reference();
      const raised =
        reference &&
        access.grant.permissions.includes(orderPurchasingGrants.read)
          ? readOrderPurchaseOrder(
              reference,
              this.api.requestHeaders(),
              controller.signal,
            )
          : Promise.resolve(null);
      void raised.then((read) => {
        if (
          controller.signal.aborted ||
          this.request() !== request ||
          !this.api.credentialStillCurrent()
        )
          return;
        if (read?.kind === 'ok') {
          this.raised.set([read.value]);
          return;
        }
        // Not found among them: an order from an earlier material plan.
        void this.readIssued(request, controller.signal, filters);
      });
    });
  }

  private async readIssued(
    request: ReturnType<PurchaseDirectory['request']>,
    signal: AbortSignal,
    filters: PurchaseDirectoryFilters,
  ) {
    const { access, search } = request;
    const result = await readPurchaseDirectory(
      this.api.requestHeaders(),
      signal,
      filters,
      search.cursors.at(-1) ?? null,
      access.selector ? 2 : this.pageSize(),
    );
    if (
      signal.aborted ||
      this.request() !== request ||
      !this.api.credentialStillCurrent()
    )
      return;
    this.result.set(
      access.selector &&
        result.kind === 'ready' &&
        (result.items.length > 1 || result.nextCursor)
        ? { kind: 'unavailable' }
        : result,
    );
  }

  protected apply() {
    const { order, supplier, sku } = this.form.getRawValue();
    const reference = order.trim();
    const supplierReference = supplier.trim();
    const exactSku = sku.trim();
    const selection = reference ? purchaseOrderSelector(reference) : {};
    const supplierFilter = !supplierReference
      ? {}
      : isPurchaseRecordId(supplierReference)
        ? { supplier_id: supplierReference.toLowerCase() }
        : purchaseSupplierCodePattern.test(supplierReference)
          ? { supplier_code: supplierReference }
          : null;
    const valid =
      !!selection &&
      !!supplierFilter &&
      (!exactSku || purchaseSkuPattern.test(exactSku));
    this.invalid.set(!valid);
    if (valid)
      this.search.set({
        filters: {
          ...selection,
          ...supplierFilter,
          ...(exactSku ? { sku: exactSku } : {}),
        },
        cursors: [null],
      });
  }

  protected clear() {
    this.tag.set(null);
    this.searchBy.reset();
    if (this.mode() !== 'issued') {
      void this.show('sales');
      return;
    }
    this.form.reset();
    this.apply();
  }

  protected previous() {
    if (this.pageNumber() > 1)
      this.search.update(({ filters, cursors }) => ({
        filters,
        cursors: cursors.slice(0, -1),
      }));
  }

  protected retry() {
    this.reload.update((attempt) => attempt + 1);
  }

  protected next() {
    const after = this.page()?.nextCursor;
    if (after)
      this.search.update(({ filters, cursors }) => ({
        filters,
        cursors: [...cursors, after],
      }));
  }
}
