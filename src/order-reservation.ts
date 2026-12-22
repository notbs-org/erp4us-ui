import { LucideChevronRight } from '@lucide/angular';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { ActionIcon } from './action-icon';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ArticleApi, isArticleId, salesOrderRead } from './article-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { ProcessStrip } from './process-strip';
import { salesProcess } from './process-stages';
import { FactGrid } from './record-layout';
import { RecordLink } from './record-link';
import { salesOrdersRoute } from './sales-api';
import { Feedback, PageHeading, parentCrumbs, StatusLabel } from './ui';
import {
  recordLinkScope,
  recordScopeQuery,
  recordScopeStatus,
} from './record-links';
import { UnitPipe } from './unit-pipe';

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
    RecordLink,
    UnitPipe,
    LucideChevronRight,
    HlmCollapsibleImports,
    ActionIcon,
    HlmButtonImports,
    Feedback,
    FactGrid,
    PageHeading,
    ProcessStrip,
    StatusLabel,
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
              <nabs-record-link kind="article" [ref]="row.sku">{{
                row.sku
              }}</nabs-record-link>{{
                row.product_revision ? ' · ' + row.product_revision : ''
              }}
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
                  >{{ number(row.outstanding) }} {{ row.unit | nabsUnit }}
                  {{ t()('supplyMissing') }}</nabs-status-label
                >
              }
            </p>
            <dl
              class="m-0 grid grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-4 gap-y-2 [&_dt]:text-muted-foreground"
            >
              @if (row.ordered && row.shipped) {
                <dt>{{ t()('supplyOrdered') }}</dt>
                <dd>{{ number(row.ordered) }} {{ row.unit | nabsUnit }}</dd>
                <dt>{{ t()('supplyShipped') }}</dt>
                <dd>{{ number(row.shipped) }} {{ row.unit | nabsUnit }}</dd>
              }
              <dt>{{ t()('reservationRequested') }}</dt>
              <dd>{{ number(row.requested) }} {{ row.unit | nabsUnit }}</dd>
              <dt>{{ t()('reservationReserved') }}</dt>
              <dd>{{ number(row.reserved) }} {{ row.unit | nabsUnit }}</dd>
              <dt>{{ t()('reservationOutstanding') }}</dt>
              <dd>{{ number(row.outstanding) }} {{ row.unit | nabsUnit }}</dd>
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
    }
  `,
})
export class OrderReservation {
  protected readonly fulfilled = fulfilled;
  readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  readonly t = this.preferences.t;
  private readonly numberFormat = computed(
    () => new Intl.NumberFormat(this.preferences.locale()),
  );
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
      const headers = this.api.requestHeaders();
      this.access = undefined;
      this.reservation.set(null);
      this.message.set(null);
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
      void this.load(this.access);
    });
  }

  private async load(access: Access) {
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
}
