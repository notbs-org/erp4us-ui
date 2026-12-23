import {
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import {
  deliveredUnitRead,
  deliveredUnitsPage,
  deliveredUnitsRoute,
  listDeliveredUnits,
  type DeliveredUnit,
} from './delivered-unit-api';
import { readWorkMail } from './mail-work-api';
import { FilterBar, type ActiveFilter } from './filter-bar';
import type { Message } from './messages';
import { PageSearch } from './page-search';
import { PageStepper } from './page-stepper';
import { readPartner } from './partner-api';
import { Preferences } from './preferences';
import {
  recordLinkScope,
  recordScopeQuery,
  recordScopeStatus,
} from './record-links';
import { RecordCell, RecordList, type RecordColumn } from './record-list';
import { listServiceCases, type ServiceCase } from './service-case-api';
import { Feedback, ListPanel, PageHeading, StatusLabel } from './ui';
import { statuses, Values } from './values';
import { bookmarkSearchTerm } from './workspace-search-state';

type View = 'products' | 'cases';
type Loaded =
  | { kind: 'busy' | 'denied' | 'failed' }
  | { kind: 'products'; items: DeliveredUnit[]; total: number }
  | { kind: 'cases'; items: ServiceCase[]; more: boolean };

/** Every serial-numbered product that was delivered, and the service cases
 * that are still open. */
@Component({
  selector: 'nabs-delivered-units',
  imports: [
    ActionIcon,
    Feedback,
    FilterBar,
    HlmButton,
    HlmToggleGroupImports,
    ListPanel,
    PageHeading,
    PageStepper,
    RecordCell,
    RecordList,
    StatusLabel,
  ],
  template: `
    <nabs-page-heading
      [title]="t()('deliveredUnits')"
      [description]="t()('unitGuideDelivery')"
    />
    @if (access(); as error) {
      <nabs-feedback [message]="t()(error)" />
    } @else {
      <section
        nabsListPanel
        headingId="delivered-units"
        aria-labelledby="delivered-units"
        [showTitle]="false"
        [title]="t()('deliveredUnits')"
      >
        @if (mailId()) {
          <nabs-feedback [message]="t()('serviceCaseChooseUnit')" />
        }
        <div class="flex flex-wrap items-center gap-2">
          @if (!mailId()) {
            <div
              hlmToggleGroup
              type="single"
              variant="outline"
              role="group"
              [attr.aria-label]="t()('deliveredUnitsShow')"
              [value]="view()"
              (valueChange)="choose($event)"
            >
              @for (option of views; track option.value) {
                <button
                  hlmToggleGroupItem
                  type="button"
                  class="data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary"
                  [value]="option.value"
                >
                  <nabs-action-icon [action]="option.icon" />
                  {{ t()(option.label) }}
                </button>
              }
            </div>
          }
          <nabs-filter-bar
            [chipsOnly]="true"
            [active]="activeFilters()"
            (cleared)="clear()"
            (removed)="remove($event)"
          />
        </div>
        @let state = loaded();
        @switch (state.kind) {
          @case ('busy') {
            <nabs-feedback [message]="t()('busy')" />
          }
          @case ('denied') {
            <nabs-feedback tone="error" [message]="t()('unitDenied')" />
          }
          @case ('failed') {
            <nabs-feedback
              tone="error"
              [message]="t()('deliveredUnitsFailed')"
            />
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="justify-self-start"
              (click)="retry()"
            >
              <nabs-action-icon action="retry" />
              {{ t()('unitRetry') }}
            </button>
          }
        }
        @if (state.kind === 'products') {
          <nabs-record-list
            listId="delivered-units"
            [caption]="t()('deliveredUnits')"
            [hideCaption]="true"
            [columns]="unitColumns()"
            [rows]="state.items"
            [pageOnly]="state.total > state.items.length"
            [emptyText]="t()(filtered() ? 'unitNoMatch' : 'unitNone')"
            key="id"
          >
            <ng-template [nabsCellOf]="state.items" nabsCell="cases" let-item>
              @if (item.openCases) {
                <nabs-status-label tone="warning">{{
                  item.openCases
                }}</nabs-status-label>
              } @else {
                –
              }
            </ng-template>
          </nabs-record-list>
          @if (state.total > pageSize) {
            <nabs-page-stepper
              [page]="page()"
              [pageSize]="50"
              [resizable]="false"
              [complete]="true"
              [hasNext]="page() < pages()"
              [totalPages]="pages()"
              (previous)="page.set(page() - 1)"
              (next)="page.set(page() + 1)"
            />
          }
        } @else if (state.kind === 'cases') {
          @if (state.more) {
            <nabs-feedback [message]="t()('serviceCasesMore')" />
          }
          <nabs-record-list
            listId="service-cases"
            [caption]="t()('serviceCasesOpen')"
            [hideCaption]="true"
            [columns]="caseColumns()"
            [rows]="state.items"
            [emptyText]="t()('serviceCasesNone')"
            key="id"
          >
            <ng-template [nabsCellOf]="state.items" nabsCell="state" let-item>
              @let shown = states[item.state];
              <nabs-status-label [tone]="shown.tone" [icon]="shown.icon">{{
                t()(shown.label)
              }}</nabs-status-label>
            </ng-template>
          </nabs-record-list>
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--section-gap);
    }
  `,
})
export class DeliveredUnits {
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly t = inject(Preferences).t;
  private readonly format = inject(Values).format;
  protected readonly states = statuses.serviceCase;
  protected readonly pageSize = deliveredUnitsPage;
  protected readonly views = [
    { value: 'products', label: 'unitProducts', icon: 'list' },
    { value: 'cases', label: 'serviceCasesOpen', icon: 'warning' },
  ] as const;
  private readonly link = toSignal(this.route.queryParamMap, {
    requireSync: true,
  });
  protected readonly access = computed<Message | null>(() => {
    if (!this.api.freshCredential()) return 'unitSignIn';
    return (
      recordScopeStatus(
        recordLinkScope(this.link()),
        this.api.grant(),
        this.api.grants(),
        deliveredUnitRead,
      ) ??
      (this.api.grant()?.permissions.includes(deliveredUnitRead)
        ? null
        : 'unitDenied')
    );
  });
  /** A service case is opened from this mail: only the product is missing. */
  protected readonly mailId = computed(() => this.link().get('mail'));
  protected readonly view = computed<View>(() =>
    !this.mailId() && this.link().get('show') === 'cases'
      ? 'cases'
      : 'products',
  );
  private readonly customer = computed(() => this.link().get('customer'));
  private readonly query = signal('');
  private readonly attempt = signal(0);
  protected readonly page = linkedSignal({
    source: () => [
      this.query(),
      this.customer(),
      this.view(),
      this.api.scopedContext(),
    ],
    computation: () => 1,
  });
  protected readonly loaded = signal<Loaded>({ kind: 'busy' });
  protected readonly pages = computed(() => {
    const state = this.loaded();
    return state.kind === 'products'
      ? Math.max(1, Math.ceil(state.total / this.pageSize))
      : 1;
  });
  private readonly names = signal<ReadonlyMap<string, string>>(new Map());
  private readonly articles = signal<ReadonlyMap<string, string>>(new Map());
  protected readonly filtered = computed(
    () => !!this.query() || !!this.customer(),
  );
  protected readonly activeFilters = computed<ActiveFilter[]>(() => {
    const customer = this.customer();
    return [
      ...(customer
        ? [
            {
              key: 'customer',
              label: `${this.t()('unitCustomer')}: ${this.names().get(customer) ?? '…'}`,
            },
          ]
        : []),
      ...(this.query() ? [{ key: 'search', label: `“${this.query()}”` }] : []),
    ];
  });
  private readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  private readonly fileOf = (serial: string, unit: string) => ({
    route: [deliveredUnitsRoute, serial],
    queryParams: {
      ...this.scopeQuery(),
      unit,
      ...(this.mailId() ? { mail: this.mailId() } : {}),
    },
  });
  private readonly customerColumn = computed(() => ({
    key: 'customer',
    label: this.t()('unitCustomer'),
    value: (row: { customerId: string | null }) =>
      (row.customerId && this.names().get(row.customerId)) || '–',
    link: (row: { customerId: string | null }) =>
      row.customerId && this.names().has(row.customerId)
        ? {
            route: ['/partners', row.customerId],
            queryParams: this.scopeQuery(),
          }
        : null,
  }));
  private readonly articleText = (row: {
    articleId: string | null;
    sku: string;
  }) => {
    const name = row.articleId && this.articles().get(row.articleId);
    return name ? `${row.sku} · ${name}` : row.sku;
  };
  protected readonly unitColumns = computed<
    readonly RecordColumn<DeliveredUnit>[]
  >(() => {
    const t = this.t();
    return [
      {
        key: 'serial',
        label: t('unitServiceSerial'),
        header: true,
        summary: 'reference',
        value: (row) => row.serial,
        link: (row) => this.fileOf(row.serial, row.id),
      },
      {
        key: 'article',
        label: t('unitArticle'),
        summary: 'title',
        value: this.articleText,
      },
      this.customerColumn(),
      {
        key: 'version',
        label: t('unitVersionLabel'),
        value: (row) => row.version?.label ?? '–',
      },
      {
        key: 'delivered',
        label: t('unitDeliveredOn'),
        summary: 'figure',
        value: (row) => this.format().date(row.shippedAt.slice(0, 10)),
        sort: (row) => row.shippedAt,
      },
      {
        key: 'cases',
        label: t('serviceCasesOpen'),
        summary: 'status',
        sort: (row) => row.openCases,
      },
    ];
  });
  /** The serial number of the only delivered product a mail mentions. */
  private async namedIn(mailId: string, signal: AbortSignal) {
    const call = { headers: this.api.requestHeaders(), signal };
    const mail = await readWorkMail(mailId, call.headers, signal);
    if (mail.kind !== 'ok') return null;
    const words =
      `${mail.value.subject}\n${mail.value.text ?? ''}`.match(
        /[\p{L}\d][\p{L}\d._/-]{2,62}[\p{L}\d]/gu,
      ) ?? [];
    const numbers = [...new Set(words.filter((word) => /\d/.test(word)))].slice(
      0,
      8,
    );
    const found = await Promise.all(
      numbers.map((text) => listDeliveredUnits({ text }, call)),
    );
    const serials = new Set(
      found.flatMap((read, index) =>
        read.kind === 'ok'
          ? read.value.units
              .map(({ serial }) => serial)
              .filter(
                (serial) =>
                  serial.toLowerCase() === numbers[index].toLowerCase(),
              )
          : [],
      ),
    );
    return serials.size === 1 ? [...serials][0] : null;
  }
  protected readonly caseColumns = computed<
    readonly RecordColumn<ServiceCase>[]
  >(() => {
    const t = this.t();
    return [
      {
        key: 'number',
        label: t('serviceCase'),
        header: true,
        summary: 'reference',
        value: (row) => row.number,
        link: (row) => this.fileOf(row.serial, row.unitId),
      },
      {
        key: 'problem',
        label: t('serviceCaseProblem'),
        summary: 'title',
        value: (row) => row.problem,
      },
      {
        key: 'unit',
        label: t('unitProduct'),
        value: (row) => `${row.sku} · ${row.serial}`,
      },
      this.customerColumn(),
      {
        key: 'assignee',
        label: t('assistantDetailAssignee'),
        value: (row) => row.assignee ?? '–',
        sort: (row) => row.assignee ?? '',
      },
      {
        key: 'due',
        label: t('assistantDetailDueOn'),
        summary: 'figure',
        value: (row) => (row.dueOn ? this.format().date(row.dueOn) : '–'),
        sort: (row) => row.dueOn ?? '9999',
      },
      { key: 'state', label: t('serviceCaseState'), summary: 'status' },
    ];
  });

  constructor() {
    inject(PageSearch).register({
      label: 'deliveredUnits',
      placeholder: 'searchPlaceholderUnits',
      url: 'shared',
      available: computed(() => !this.access() && this.view() === 'products'),
      query: this.query.asReadonly(),
      search: (text) => this.query.set(text.trim().slice(0, 64)),
      clear: () => this.clear(),
    });
    effect(() => {
      const q = this.link().get('q');
      if (q && bookmarkSearchTerm(q)) this.query.set(q.trim().slice(0, 64));
    });
    // A mail that names one product finds it; the filter can be removed.
    effect((cleanup) => {
      const mailId = this.mailId();
      this.api.scopedContext();
      if (!mailId || this.access() || !this.api.credentialStillCurrent())
        return;
      const controller = new AbortController();
      cleanup(() => controller.abort());
      void this.namedIn(mailId, controller.signal).then((serial) => {
        if (serial && !controller.signal.aborted) this.query.set(serial);
      });
    });
    effect((cleanup) => {
      this.attempt();
      const view = this.view();
      const customerId = this.customer();
      const text = this.query();
      const offset = (this.page() - 1) * this.pageSize;
      this.api.scopedContext();
      if (this.access() || !this.api.credentialStillCurrent()) return;
      const controller = new AbortController();
      cleanup(() => controller.abort());
      this.loaded.set({ kind: 'busy' });
      void (
        view === 'cases'
          ? this.readCases(customerId, controller.signal)
          : this.readUnits({ text, customerId, offset }, controller.signal)
      ).then((loaded) => {
        if (controller.signal.aborted) return;
        this.loaded.set(loaded);
        if (loaded.kind === 'products' || loaded.kind === 'cases')
          void this.describe(loaded.items, customerId, controller.signal);
      });
    });
  }

  private async readUnits(
    filter: { text: string; customerId: string | null; offset: number },
    signal: AbortSignal,
  ): Promise<Loaded> {
    const read = await listDeliveredUnits(filter, {
      headers: this.api.requestHeaders(),
      signal,
    });
    return read.kind === 'ok'
      ? { kind: 'products', items: read.value.units, total: read.value.total }
      : { kind: read.kind === 'denied' ? 'denied' : 'failed' };
  }

  private async readCases(
    customerId: string | null,
    signal: AbortSignal,
  ): Promise<Loaded> {
    const read = await listServiceCases(
      { customerId, state: 'open' },
      { headers: this.api.requestHeaders(), signal },
    );
    return read.kind === 'ok'
      ? { kind: 'cases', items: read.value.cases, more: read.value.more }
      : { kind: read.kind === 'denied' ? 'denied' : 'failed' };
  }

  /** Customer and article names come from Master Data. */
  private async describe(
    rows: readonly { customerId: string | null; articleId: string | null }[],
    filtered: string | null,
    signal: AbortSignal,
  ) {
    const headers = this.api.requestHeaders();
    const fresh = (
      ids: (string | null)[],
      known: ReadonlyMap<string, string>,
    ) => [...new Set(ids.filter((id): id is string => !!id && !known.has(id)))];
    const add = (
      names: typeof this.names,
      id: string,
      name: string | undefined,
    ) => {
      if (name && !signal.aborted)
        names.update((known) => new Map(known).set(id, name));
    };
    await Promise.all([
      ...(this.api.canReadPartners()
        ? fresh([filtered, ...rows.map((row) => row.customerId)], this.names())
        : []
      ).map(async (id) => {
        const read = await readPartner(headers, signal, id);
        if (read.kind === 'ready') add(this.names, id, read.partner.name);
      }),
      ...(this.api.canSearchArticles()
        ? fresh(
            rows.map((row) => row.articleId),
            this.articles(),
          )
        : []
      ).map(async (id) => {
        const read = await this.api.get(id, signal);
        if ('article' in read) add(this.articles, id, read.article.name);
      }),
    ]);
  }

  private go(queryParams: Record<string, string | null>) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  protected choose(value: unknown) {
    this.go({ show: value === 'cases' ? 'cases' : null });
  }

  protected remove(key: string) {
    if (key === 'customer') this.go({ customer: null });
    else this.query.set('');
  }

  protected clear() {
    this.query.set('');
    if (this.customer()) this.go({ customer: null });
  }

  protected retry() {
    this.attempt.update((value) => value + 1);
  }
}
