import { LucideChevronRight } from '@lucide/angular';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { ActionIcon } from './action-icon';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ArticleApi, isArticleId, salesOrderRead } from './article-api';
import type { Message } from './messages';
import { materialPlansRoute, type MaterialPlan } from './material-plan-api';
import { MaterialPlanQuantities } from './material-plan-quantities';
import { materialShortagesRoute, exactPlan } from './material-shortages-api';
import { Preferences } from './preferences';
import { ProcurementHandoffPanel } from './procurement-handoff';
import { WorkspaceGoalNavigation } from './workspace-goal-navigation';
import { ProcessStrip } from './process-strip';
import { salesProcess } from './process-stages';
import { FactGrid } from './record-layout';
import { salesOrdersRoute } from './sales-api';
import { Feedback, PageHeading, parentCrumbs, StatusLabel } from './ui';
import {
  recordLinkScope,
  recordScopeQuery,
  recordScopeStatus,
} from './record-links';

interface Reservation {
  order_id: string;
  line_id: string;
  warehouse_id: string;
  sku: string;
  // null for a Master Data article without a product revision.
  product_revision: string | null;
  unit: string;
  requested: string;
  reserved: string;
  outstanding: string;
  /** Since inventory-v1 1.21: what the line ordered and what has shipped. */
  ordered?: string;
  shipped?: string;
  source_event_id: string;
}

/** Everything ordered has shipped: Inventory needs nothing more. */
const fulfilled = (row: Reservation) =>
  row.requested === '0' && !!row.shipped && row.shipped !== '0';
interface Access {
  order: string;
  line: string;
  path: string;
  headers: Record<string, string>;
  signal: AbortSignal;
  context: ReturnType<ArticleApi['scopedContext']>;
}

@Component({
  imports: [
    LucideChevronRight,
    HlmCollapsibleImports,
    ActionIcon,
    HlmButtonImports,
    RouterLink,
    Feedback,
    FactGrid,
    PageHeading,
    ProcessStrip,
    StatusLabel,
    ProcurementHandoffPanel,
    MaterialPlanQuantities,
  ],
  template: `
    <nabs-page-heading
      [title]="t()('reservationLink')"
      [crumbs]="crumbs()"
      [description]="t()('reservationIntro')"
    />
    <nabs-process-strip
      [label]="t()('salesNavigation')"
      [stages]="stages()"
      current="reservation"
    />
    @if (accessError(); as error) {
      <nabs-feedback tone="error" [message]="t()(error)" />
      @if (error === 'recordScopeSelect' && selectionLabel(); as label) {
        <p>{{ label }}</p>
      }
    } @else {
      <nabs-fact-grid>
        <section
          class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground [overflow-wrap:anywhere]"
          aria-labelledby="reservation-heading"
        >
          <nabs-feedback [message]="message() ? t()(message()!) : ''" />
          @if (reservation(); as row) {
            <h2 id="reservation-heading">
              {{ row.sku
              }}{{ row.product_revision ? ' · ' + row.product_revision : '' }}
            </h2>
            <p>
              @if (fulfilled(row)) {
                <nabs-status-label tone="success">{{
                  t()('supplyFulfilled')
                }}</nabs-status-label>
              } @else if (row.outstanding === '0') {
                <nabs-status-label tone="success">{{
                  t()('supplyReserved')
                }}</nabs-status-label>
              } @else {
                <nabs-status-label tone="warning"
                  >{{ number(row.outstanding) }} {{ row.unit }}
                  {{ t()('supplyMissing') }}</nabs-status-label
                >
              }
            </p>
            <dl
              class="m-0 grid grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-4 gap-y-2 [&_dt]:text-muted-foreground"
            >
              @if (row.ordered && row.shipped) {
                <dt>{{ t()('supplyOrdered') }}</dt>
                <dd>{{ number(row.ordered) }} {{ row.unit }}</dd>
                <dt>{{ t()('supplyShipped') }}</dt>
                <dd>{{ number(row.shipped) }} {{ row.unit }}</dd>
              }
              <dt>{{ t()('reservationRequested') }}</dt>
              <dd>{{ number(row.requested) }} {{ row.unit }}</dd>
              <dt>{{ t()('reservationReserved') }}</dt>
              <dd>{{ number(row.reserved) }} {{ row.unit }}</dd>
              <dt>{{ t()('reservationOutstanding') }}</dt>
              <dd>{{ number(row.outstanding) }} {{ row.unit }}</dd>
            </dl>
            <div hlmCollapsible>
              <button hlmCollapsibleTrigger type="button" class="fold-trigger">
                <svg lucideChevronRight aria-hidden="true"></svg
                >{{ t()('reservationTrace') }}
              </button>
              <hlm-collapsible-content>
                <dl
                  class="m-0 grid grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-4 gap-y-2 [&_dt]:text-muted-foreground"
                >
                  <dt>{{ t()('reservationWarehouse') }}</dt>
                  <dd class="font-mono text-muted-foreground">
                    {{ row.warehouse_id }}
                  </dd>
                  <dt>{{ t()('reservationEvent') }}</dt>
                  <dd class="font-mono text-muted-foreground">
                    {{ row.source_event_id }}
                  </dd>
                </dl>
              </hlm-collapsible-content>
            </div>
          } @else {
            <h2 id="reservation-heading">{{ t()('stageReservation') }}</h2>
          }
          <button
            hlmBtn
            variant="ghost"
            type="button"
            (click)="refresh.update((n) => n + 1)"
            [disabled]="message() === 'busy'"
          >
            <nabs-action-icon action="retry" />
            {{ t()('reservationRefresh') }}
          </button>
        </section>
      </nabs-fact-grid>
      @if (reservation() && api.canReadMaterialPlan()) {
        <section
          class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground [overflow-wrap:anywhere] material-plan"
        >
          <h2 class="mt-0 mb-3 text-base font-semibold">
            {{ t()('materialPlan') }}
          </h2>
          <p>{{ t()('materialPlanIntro') }}</p>
          <nabs-feedback [message]="planMessage() ? t()(planMessage()!) : ''" />
          @if (
            goals.savedOffersGoal() && !plan() && !planBusy() && !planMessage()
          ) {
            <nabs-feedback [message]="t()('workspaceSavedOffersNoDraft')" />
          }
          @if (plan(); as stored) {
            @if (savedPlanLink(); as link) {
              <a
                hlmBtn
                variant="outline"
                [routerLink]="link.path"
                [queryParams]="link.scope"
                ><nabs-action-icon action="open" />
                {{ t()('materialPlanOpen') }}
              </a>
            }
            @if (shortageSelection(); as selection) {
              <a
                hlmBtn
                variant="outline"
                [routerLink]="[
                  shortagesRoute,
                  selection.order,
                  selection.line,
                  selection.plan,
                ]"
                ><nabs-action-icon action="review" />
                {{ t()('materialShortages') }}
              </a>
            }
            <nabs-material-plan-quantities [plan]="stored" />
            @if (reservation(); as row) {
              <nabs-procurement-handoff
                [orderId]="row.order_id"
                [lineId]="row.line_id"
                [planId]="stored.id"
                [hasShortages]="hasShortages(stored)"
              />
            }
          } @else if (
            api.canCreateMaterialPlan() && reservation()?.outstanding !== '0'
          ) {
            <button
              hlmBtn
              type="button"
              (click)="planMaterials()"
              [disabled]="planBusy()"
            >
              <nabs-action-icon action="create" />
              {{ t()('materialPlanCreate') }}
            </button>
          }
        </section>
      }
    }
  `,
  styles: [
    `
      .material-plan {
        overflow: auto;
      }
    `,
  ],
})
export class OrderReservation {
  protected readonly fulfilled = fulfilled;
  readonly api = inject(ArticleApi);
  protected readonly goals = inject(WorkspaceGoalNavigation);
  private readonly preferences = inject(Preferences);
  readonly t = this.preferences.t;
  private readonly numberFormat = computed(
    () => new Intl.NumberFormat(this.preferences.locale()),
  );
  readonly shortagesRoute = materialShortagesRoute;
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);
  private readonly reference = computed(() => {
    const params = this.params();
    const order = params?.get('orderId');
    const line = params?.get('lineId');
    return order && line && isArticleId(order) && isArticleId(line)
      ? { order: order.toLowerCase(), line: line.toLowerCase() }
      : null;
  });
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, {
    requireSync: true,
  });
  private readonly scope = computed(() => recordLinkScope(this.query()));
  protected readonly selectionLabel = computed(() => {
    const scope = this.scope();
    return scope && scope !== 'invalid' ? this.api.scopeLabel(scope) : null;
  });
  protected readonly accessError = computed((): Message | null => {
    if (!this.api.freshCredential()) return 'reservationDenied';
    const scope = this.scope();
    if (scope)
      return recordScopeStatus(
        scope,
        this.api.grant(),
        this.api.grants(),
        'inventory.reservation.read',
      );
    return this.api.canReadReservation() ? null : 'reservationDenied';
  });
  readonly refresh = signal(0);
  readonly message = signal<Message | null>(null);
  readonly reservation = signal<Reservation | null>(null);
  readonly plan = signal<MaterialPlan | null>(null);
  readonly planMessage = signal<Message | null>(null);
  readonly planBusy = signal(false);
  private readonly planBasis = signal<Access | null>(null);
  readonly currentPlan = computed(() => {
    const access = this.planBasis(),
      plan = this.plan(),
      row = this.reservation(),
      reference = this.reference();
    if (
      !access ||
      access.signal.aborted ||
      access.context !== this.api.scopedContext() ||
      !this.api.freshCredential() ||
      reference?.order !== access.order ||
      reference.line !== access.line ||
      plan?.order_id !== access.order ||
      plan.line_id !== access.line ||
      row?.order_id !== access.order ||
      row.line_id !== access.line
    )
      return null;
    return { order: access.order, line: access.line, plan: plan.id };
  });
  readonly shortageSelection = computed(() => {
    const selection = this.currentPlan();
    return this.goals.hasDestination('shortages') && selection
      ? exactPlan(selection.order, selection.line, selection.plan)
      : null;
  });
  protected readonly savedPlanLink = computed(() => {
    const stored = this.currentPlan();
    const scope = recordScopeQuery(this.api.grant());
    const exact = stored && exactPlan(stored.order, stored.line, stored.plan);
    if (
      !exact ||
      !scope ||
      this.accessError() ||
      !this.api.canReadMaterialPlan()
    )
      return null;
    return {
      path: [materialPlansRoute, exact.order, exact.line, exact.plan],
      scope,
    };
  });
  private access?: Access;
  // Links only where the target owner's read is granted in this scope.
  private readonly orderScope = computed(() => {
    const grant = this.api.grant();
    return grant?.permissions.includes(salesOrderRead)
      ? recordScopeQuery(grant)
      : undefined;
  });
  protected readonly crumbs = computed(() => parentCrumbs(this.parent()));
  protected readonly parent = computed(() => {
    const reference = this.reference();
    const scope = this.orderScope();
    return reference && scope
      ? {
          label: this.t()('salesOrderDetail'),
          route: [salesOrdersRoute, reference.order],
          queryParams: scope,
        }
      : { label: this.t()('salesOrders'), route: [salesOrdersRoute] };
  });
  // The sales flow around this line. Only the reservation read sets a state;
  // quotation and shipment stay neutral because this page does not read them.
  protected readonly stages = computed(() => {
    const t = this.t();
    const reference = this.reference();
    const row = this.reservation();
    const scope = this.orderScope();
    return salesProcess(t, {
      order: {
        link:
          reference && scope
            ? { route: [salesOrdersRoute, reference.order], queryParams: scope }
            : null,
      },
      reservation: {
        state: row ? (row.outstanding === '0' ? 'done' : 'current') : undefined,
      },
    });
  });

  protected number(value: string) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? this.numberFormat().format(parsed) : value;
  }

  constructor() {
    effect((onCleanup) => {
      this.refresh();
      const reference = this.reference();
      const context = this.api.scopedContext();
      const error = this.accessError();
      const canReadPlan = this.api.canReadMaterialPlan();
      const headers = this.api.requestHeaders();
      this.access = undefined;
      this.reservation.set(null);
      this.message.set(null);
      this.plan.set(null);
      this.planBasis.set(null);
      this.planMessage.set(null);
      this.planBusy.set(false);
      if (error) return;
      if (!reference) {
        this.message.set('reservationMissing');
        return;
      }
      const control = new AbortController();
      onCleanup(() => control.abort());
      const { order, line } = reference;
      this.access = {
        order,
        line,
        path: `/v1/inventory/reservations/${order}/${line}`,
        headers,
        signal: control.signal,
        context,
      };
      this.message.set('busy');
      void this.load(this.access, canReadPlan);
    });
  }

  private async load(access: Access, canReadPlan: boolean) {
    const { path, headers, signal } = access;
    try {
      for (let attempt = 0; attempt < 5 && !signal.aborted; attempt++) {
        if (attempt)
          await new Promise<void>((resolve) => setTimeout(resolve, 750));
        if (signal.aborted) return;
        const response = await fetch(path, {
          headers,
          signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
          cache: 'no-store',
          redirect: 'error',
        });
        if (response.status === 404) continue;
        const row: Reservation | null = response.ok
          ? await response.json()
          : null;
        if (!signal.aborted && this.isCurrent(access)) {
          const matches =
            row?.order_id === access.order && row.line_id === access.line;
          this.reservation.set(matches ? row : null);
          this.message.set(
            matches
              ? null
              : response.status === 401 || response.status === 403
                ? 'reservationDenied'
                : 'unavailable',
          );
          if (matches && canReadPlan) void this.readPlan(access, 'GET');
        }
        return;
      }
      if (!signal.aborted) this.message.set('reservationMissing');
    } catch {
      if (!signal.aborted) this.message.set('unavailable');
    }
  }

  private isCurrent(access: Access) {
    const reference = this.reference();
    return (
      this.api.scopedContext() === access.context &&
      this.api.credentialStillCurrent() &&
      !this.accessError() &&
      reference?.order === access.order &&
      reference.line === access.line
    );
  }

  hasShortages(plan: MaterialPlan) {
    return plan.materials.some((row) => row.uncovered !== '0');
  }

  planMaterials() {
    if (
      this.access &&
      this.isCurrent(this.access) &&
      this.api.canCreateMaterialPlan() &&
      !this.planBusy()
    ) {
      void this.readPlan(this.access, 'POST');
    }
  }

  private async readPlan(access: Access, method: 'GET' | 'POST') {
    const { path, headers, signal } = access;
    this.planBusy.set(true);
    this.planMessage.set('busy');
    try {
      const response = await fetch(`${path}/material-plan`, {
        method,
        headers,
        signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
        cache: 'no-store',
        redirect: 'error',
      });
      const plan: MaterialPlan | null = response.ok
        ? await response.json()
        : null;
      if (!signal.aborted && this.isCurrent(access)) {
        this.plan.set(plan);
        this.planBasis.set(plan ? access : null);
        this.planMessage.set(
          plan || (method === 'GET' && response.status === 404)
            ? null
            : response.status === 409
              ? 'materialPlanConflict'
              : 'unavailable',
        );
      }
    } catch {
      if (!signal.aborted) this.planMessage.set('unavailable');
    } finally {
      if (!signal.aborted) this.planBusy.set(false);
    }
  }
}
