import { LucideChevronRight } from '@lucide/angular';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { ActionIcon } from './action-icon';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
  type ElementRef,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { salesOrdersRoute } from './sales-api';
import { ArticleApi, salesOrderRead } from './article-api';
import { BrowserIdentity } from './browser-identity';
import { materialPlanRead } from './material-plan-api';
import {
  exactPlan,
  readFrozenShortages,
  type PlanSelection,
  type ShortageResult,
} from './material-shortages-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Values } from './values';
import {
  recordLinkScope,
  recordScopeQuery,
  recordScopeStatus,
} from './record-links';
import { PurchaseSupply } from './purchase-supply';
import { ShortagePaths } from './shortage-paths';
import { supplierQuoteRead } from './supplier-quote-api';
import { Feedback, PageHeading, parentCrumbs } from './ui';
import { purchaseProcess } from './process-stages';
import { ProcessStrip } from './process-strip';
import { WorkspaceGoalNavigation } from './workspace-goal-navigation';

type RequestState = { kind: 'busy' } | ShortageResult;
const notices: Record<RequestState['kind'], Message> = {
  busy: 'busy',
  historical: 'shortagesLoaded',
  denied: 'shortagesDenied',
  missing: 'shortagesMissing',
  stale: 'shortagesStale',
  unavailable: 'shortagesUnavailable',
};
@Component({
  imports: [
    LucideChevronRight,
    HlmCollapsibleImports,
    ActionIcon,
    Feedback,
    HlmButtonImports,
    PageHeading,
    ProcessStrip,
    PurchaseSupply,
    RouterLink,
    ShortagePaths,
  ],
  templateUrl: './material-shortages.html',
})
export class MaterialShortages {
  protected readonly salesRoute = salesOrdersRoute;
  private readonly api = inject(ArticleApi);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams = toSignal(this.route.paramMap, {
    requireSync: true,
  });
  private readonly routeQuery = toSignal(this.route.queryParamMap, {
    requireSync: true,
  });
  private readonly linkedScope = computed(() => {
    const query = this.routeQuery();
    const scope = recordLinkScope(query);
    return scope && query.keys.length !== 2 ? 'invalid' : scope;
  });
  protected readonly linkedScopeLabel = computed(() => {
    const scope = this.linkedScope();
    return scope && scope !== 'invalid' ? this.api.scopeLabel(scope) : null;
  });
  private readonly linkedScopeNotice = computed(() => {
    const scope = this.linkedScope();
    if (!scope) return null;
    if (scope !== 'invalid' && !this.api.signedIn())
      return 'materialPlanSignIn';
    return recordScopeStatus(
      scope,
      this.api.canExplainMaterialShortages() ? this.api.grant() : undefined,
      this.api
        .grants()
        .filter((grant) =>
          grant.permissions.includes('manufacturing.plan.read'),
        ),
      materialPlanRead,
    );
  });
  protected readonly reservationScope = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  private readonly identity = inject(BrowserIdentity);
  private readonly navigation = inject(WorkspaceGoalNavigation);
  private readonly injector = inject(Injector);
  private readonly resultHeading =
    viewChild<ElementRef<HTMLHeadingElement>>('resultHeading');
  readonly prefs = inject(Preferences);
  readonly t = this.prefs.t;
  readonly scope = computed(() => {
    const grant = this.api.grant();
    return grant ? this.api.scopeLabel(grant) : '';
  });
  readonly allowed = computed(
    () =>
      this.navigation.hasDestination('shortages') && !this.linkedScopeNotice(),
  );
  readonly canOpenSource = this.api.canReadReservation;
  protected readonly canFindOffers = computed(
    () =>
      this.identity.available()?.plannedQuoteSelection === true &&
      this.api.canReadProposal() &&
      this.api.canSearchArticles() &&
      !!this.api.grant()?.permissions.includes(supplierQuoteRead),
  );
  readonly purchaseSupplyNotice = computed<Message | null>(() => {
    if (!this.identity.purchaseSupplyEvidence())
      return 'purchaseSupplyDisabled';
    if (!this.api.freshCredential() || !this.api.canReadPurchaseOrders())
      return 'purchaseSupplyDenied';
    return null;
  });
  private inputContext = this.api.scopedContext();
  private pending?: AbortController;
  private readonly request = signal<{
    context: ReturnType<ArticleApi['scopedContext']>;
    selection: PlanSelection;
    state: RequestState;
  } | null>(null);
  private readonly invalid = signal(false);
  readonly active = computed(() => {
    const request = this.request();
    return this.allowed() && request?.context === this.api.scopedContext()
      ? request
      : null;
  });
  /** A read that failed; the person may read it again. */
  protected readonly failed = computed(() => {
    const request = this.active();
    return request &&
      request.state.kind !== 'busy' &&
      request.state.kind !== 'historical'
      ? request
      : null;
  });
  readonly notice = computed(() => {
    if (!this.allowed()) return this.linkedScopeNotice() ?? 'shortagesDenied';
    const state = this.active()?.state;
    return this.invalid()
      ? 'shortagesExactIds'
      : state
        ? notices[state.kind]
        : null;
  });
  // The need step of the purchase; it serves the Sales order it was planned for.
  readonly stages = computed(() =>
    purchaseProcess(this.t(), {
      need: { state: this.active()?.selection ? 'current' : undefined },
    }),
  );
  protected readonly crumbs = computed(() => parentCrumbs(this.salesOrder()));
  readonly salesOrder = computed(() => {
    const selection = this.active()?.selection;
    const scope = this.reservationScope();
    return selection &&
      scope &&
      this.api.grant()?.permissions.includes(salesOrderRead)
      ? {
          label: this.t()('processBackToOrder'),
          route: [salesOrdersRoute, selection.order],
          queryParams: scope,
        }
      : undefined;
  });
  readonly sourceLink = computed(() => {
    const selection = this.active()?.selection;
    return this.canOpenSource() && selection
      ? ['/sales/orders', selection.order, 'reservations', selection.line]
      : null;
  });
  private readonly format = inject(Values).format;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.pending?.abort());
    effect(() => {
      if (this.api.scopedContext() !== this.inputContext || !this.allowed())
        this.clear();
    });
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      if (this.linkedScope() || !params.has('plan') || !this.allowed()) return;
      void this.open(
        exactPlan(params.get('order'), params.get('line'), params.get('plan')),
      );
    });
    effect(() => {
      if (!this.linkedScope() || !this.allowed()) return;
      const params = this.routeParams();
      this.api.scopedContext();
      untracked(
        () =>
          void this.open(
            exactPlan(
              params.get('order'),
              params.get('line'),
              params.get('plan'),
            ),
          ),
      );
    });
    this.navigation.incoming.pipe(takeUntilDestroyed()).subscribe((goal) => {
      if (goal?.kind === 'shortages') {
        this.clear();
        if (goal.selection) void this.open(goal.selection);
      }
    });
  }

  formatDate(timestamp: string): string {
    return this.format().instant(timestamp);
  }

  formatQuantity(pieces: string): string {
    return this.format().quantity(pieces);
  }

  private clear() {
    this.pending?.abort();
    this.request.set(null);
    this.invalid.set(false);
    this.inputContext = this.api.scopedContext();
  }

  protected async open(selection: PlanSelection | null) {
    if (!this.allowed()) return;
    const retried = !!selection && this.failed()?.selection === selection;
    this.pending?.abort();
    this.request.set(null);
    this.invalid.set(!selection);
    if (!selection) return;
    this.inputContext = this.api.scopedContext();
    const controller = new AbortController();
    this.pending = controller;
    const context = this.inputContext;
    const headers = this.api.requestHeaders();
    const isCurrent = () =>
      !controller.signal.aborted &&
      context === this.api.scopedContext() &&
      this.allowed();
    this.request.set({ context, selection, state: { kind: 'busy' } });
    const state = await readFrozenShortages(
      selection,
      headers,
      controller.signal,
    ).catch((): ShortageResult => ({ kind: 'unavailable' }));
    if (!isCurrent()) return;
    this.request.set({ context, selection, state });
    // A read the person asked for again moves focus to the result.
    if (state.kind === 'historical' && retried)
      afterNextRender(
        () => {
          if (isCurrent()) this.resultHeading()?.nativeElement.focus();
        },
        { injector: this.injector },
      );
  }
}
