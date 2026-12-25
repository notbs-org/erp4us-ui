import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import {
  overPlan,
  readOrderCosts,
  type BoughtPart,
  type CostFigures,
  type CostGap,
  type OrderCosts,
} from './order-costs-api';
import { Preferences } from './preferences';
import { RecordLink } from './record-link';
import { RecordCell, RecordList, type RecordColumn } from './record-list';
import { recordScopeQuery } from './record-links';
import { salesQuotationsRoute } from './sales-quotation-api';
import { Feedback, StatusLabel } from './ui';
import { Values } from './values';

const gapTexts = {
  part_price: 'orderCostsGapPartPrice',
  material: 'orderCostsGapMaterial',
  working_time: 'orderCostsGapWorkingTime',
  hourly_cost: 'orderCostsGapHourlyCost',
  planned_cost: 'orderCostsGapPlannedCost',
  nothing_used: 'orderCostsGapNothingUsed',
  no_hours: 'orderCostsGapNoHours',
} as const satisfies Record<CostGap, Message>;

const partStates = {
  used: { label: 'orderCostsUsed', tone: 'success', icon: 'done' },
  ordered: { label: 'orderCostsOrdered', tone: 'neutral', icon: 'pending' },
  service: { label: 'orderCostsService', tone: 'neutral', icon: 'done' },
} as const;

/** What an order was to cost and what it has cost so far, for who may see
 * calculations. Sales computes it; nothing is typed here. */
@Component({
  selector: 'nabs-order-costs',
  imports: [
    ActionIcon,
    Feedback,
    HlmButton,
    HlmTableImports,
    RecordCell,
    RecordLink,
    RecordList,
    RouterLink,
    StatusLabel,
  ],
  template: `
    @let known = costs();
    @if (known === 'busy') {
      <div
        class="h-48 animate-pulse rounded-md bg-muted"
        aria-busy="true"
      ></div>
    } @else if (known === 'failed') {
      <nabs-feedback tone="error" [message]="t()('orderCostsFailed')" />
      <button hlmBtn variant="outline" type="button" (click)="retry()">
        <nabs-action-icon action="retry" />
        {{ t()('salesOrderFileRetry') }}
      </button>
    } @else {
      <div class="grid gap-4">
        <div
          hlmTableContainer
          role="group"
          tabindex="0"
          [attr.aria-label]="t()('orderCosts')"
        >
          <table hlmTable>
            <caption class="sr-only">
              {{
                t()('orderCosts')
              }}
            </caption>
            <thead hlmTHead>
              <tr hlmTr>
                <th hlmTh scope="col">
                  <span class="sr-only">{{ t()('orderCostsKind') }}</span>
                </th>
                @if (known.planned) {
                  <th hlmTh scope="col" class="text-end">
                    {{ t()('orderCostsPlanned') }}
                  </th>
                }
                <th hlmTh scope="col" class="text-end">
                  {{ t()('orderCostsSoFar') }}
                </th>
                @if (known.planned) {
                  <th hlmTh scope="col" class="text-end max-sm:hidden">
                    {{ t()('orderCostsDifference') }}
                  </th>
                }
              </tr>
            </thead>
            <tbody hlmTBody>
              @for (row of rows(); track row.label) {
                <tr hlmTr [class.font-semibold]="row.sum">
                  <th
                    hlmTd
                    scope="row"
                    class="text-left"
                    [class.font-normal]="!row.sum"
                  >
                    {{ t()(row.label) }}
                  </th>
                  @if (known.planned) {
                    <td hlmTd class="text-end tabular-nums">
                      {{ row.planned }}
                      @if (row.plannedHours) {
                        <span class="block text-xs text-muted-foreground">{{
                          row.plannedHours
                        }}</span>
                      }
                    </td>
                  }
                  <td hlmTd class="text-end tabular-nums">
                    @if (row.soFar) {
                      {{ row.soFar }}
                    } @else {
                      <span class="font-normal text-muted-foreground">{{
                        t()('orderCostsUnknown')
                      }}</span>
                    }
                    @if (row.soFarHours) {
                      <span class="block text-xs text-muted-foreground">{{
                        row.soFarHours
                      }}</span>
                    }
                    @if (known.planned) {
                      <span
                        class="block text-xs font-normal sm:hidden"
                        [class.text-destructive]="row.over"
                        [class.text-muted-foreground]="!row.over"
                        >{{ row.difference }}</span
                      >
                    }
                  </td>
                  @if (known.planned) {
                    <td
                      hlmTd
                      class="text-end tabular-nums max-sm:hidden"
                      [class.text-destructive]="row.over"
                      [class.text-muted-foreground]="!row.over"
                    >
                      {{ row.difference }}
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <dl class="m-0 flex flex-wrap gap-x-8 gap-y-2 [&_dd]:m-0">
          <div>
            <dt class="text-xs text-muted-foreground">
              {{ t()('orderCostsRevenue') }}
            </dt>
            <dd class="font-semibold tabular-nums">
              {{ format().money(known.net) }}
            </dd>
          </div>
          @if (known.planned?.margin; as margin) {
            <div>
              <dt class="text-xs text-muted-foreground">
                {{ t()('orderCostsMargin') }} · {{ t()('orderCostsPlanned') }}
              </dt>
              <dd class="font-semibold tabular-nums">
                {{ marginText(margin, known.planned!.marginPercent) }}
              </dd>
            </div>
          }
          <div>
            <dt class="text-xs text-muted-foreground">
              {{ t()('orderCostsMargin') }}
            </dt>
            @if (known.soFar.margin; as margin) {
              <dd
                class="font-semibold tabular-nums"
                [class.text-destructive]="margin.startsWith('-')"
              >
                {{ marginText(margin, known.soFar.marginPercent) }}
              </dd>
            } @else {
              <dd class="text-muted-foreground">
                {{
                  t()(
                    known.complete
                      ? 'orderCostsUnknown'
                      : 'orderCostsMarginLater'
                  )
                }}
              </dd>
            }
          </div>
        </dl>
        @if (known.missing.length) {
          <div role="note" class="grid gap-1 text-sm">
            <p class="m-0 font-medium">{{ t()('orderCostsGaps') }}</p>
            <ul class="m-0 ps-5">
              @for (gap of known.missing; track gap) {
                <li>{{ t()(gapTexts[gap]) }}</li>
              }
            </ul>
          </div>
        }
        <p class="m-0 text-sm text-muted-foreground">
          @if (known.quotation; as quotation) {
            {{ t()('orderCostsPlanFrom') }}
            <a
              [routerLink]="[quotationsRoute, quotation.id]"
              [queryParams]="scopeQuery()"
              >{{ quotation.number }}</a>.
          } @else if (!known.planned) {
            {{ t()('orderCostsNoPlan') }}
          }
          @if (known.otherAsPlanned) {
            {{ t()('orderCostsOtherAsPlanned') }}
          }
        </p>
        @if (known.bought.length) {
          <section aria-labelledby="order-costs-parts" class="min-w-0">
            <h2 id="order-costs-parts" class="mt-0 mb-2 text-sm font-semibold">
              {{ t()('orderCostsParts') }}
            </h2>
            <nabs-record-list
              [caption]="t()('orderCostsParts')"
              [hideCaption]="true"
              [columns]="columns()"
              [rows]="known.bought"
              [key]="partKey"
            >
              <ng-template [nabsCellOf]="known.bought" nabsCell="name" let-part>
                @if (part.sku) {
                  <nabs-record-link kind="article" [ref]="part.sku">{{
                    part.name
                  }}</nabs-record-link>
                  <span class="block font-mono text-xs text-muted-foreground">{{
                    part.sku
                  }}</span>
                } @else {
                  {{ part.name }}
                }
              </ng-template>
              <ng-template
                [nabsCellOf]="known.bought"
                nabsCell="order"
                let-part
              >
                @if (part.purchaseOrder; as order) {
                  <nabs-record-link
                    class="whitespace-nowrap"
                    kind="purchase-order"
                    [ref]="order.number"
                    >{{ order.number }}</nabs-record-link
                  >
                } @else {
                  –
                }
              </ng-template>
              <ng-template
                [nabsCellOf]="known.bought"
                nabsCell="state"
                let-part
              >
                @let state = partStates[part.state];
                <nabs-status-label [tone]="state.tone" [icon]="state.icon">{{
                  t()(state.label)
                }}</nabs-status-label>
                @if (part.invoiced) {
                  <span class="block text-xs text-muted-foreground">{{
                    t()('orderCostsInvoiced')
                  }}</span>
                }
              </ng-template>
            </nabs-record-list>
          </section>
        }
      </div>
    }
  `,
})
export class OrderCostsTable {
  readonly orderId = input.required<string>();
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  protected readonly gapTexts = gapTexts;
  protected readonly partStates = partStates;
  protected readonly quotationsRoute = salesQuotationsRoute;
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  private readonly attempt = signal(0);
  protected readonly costs = signal<OrderCosts | 'busy' | 'failed'>('busy');

  constructor() {
    effect((onCleanup) => {
      this.attempt();
      const id = this.orderId();
      this.api.scopedContext();
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      this.costs.set('busy');
      void readOrderCosts(id, {
        headers: this.api.requestHeaders(),
        signal: controller.signal,
      }).then((read) => {
        if (!controller.signal.aborted)
          this.costs.set(read.kind === 'ok' ? read.value : 'failed');
      });
    });
  }

  protected retry() {
    this.attempt.update((count) => count + 1);
  }

  protected marginText(amount: string, percent: string | null) {
    const { money, percent: share } = this.format();
    return percent === null
      ? money(amount)
      : `${money(amount)} (${share(percent)})`;
  }

  protected readonly rows = computed(() => {
    const costs = this.costs();
    if (typeof costs !== 'object') return [];
    const { planned, soFar, complete } = costs;
    const { money, quantity } = this.format();
    const hours = (figures: CostFigures | null) =>
      figures?.hours && Number(figures.hours.value)
        ? quantity(figures.hours.value, figures.hours.unit)
        : null;
    return (
      [
        ['orderCostsMaterial', 'material'],
        ['orderCostsLabour', 'labour'],
        ['orderCostsOther', 'other'],
        ['orderCostsSum', 'cost'],
      ] as const
    ).map(([label, field]) => {
      const difference = overPlan(planned?.[field] ?? null, soFar[field]);
      const text =
        difference?.sign === 0
          ? 'orderCostsAsPlanned'
          : difference?.sign === 1
            ? 'orderCostsMore'
            : complete
              ? 'orderCostsLess'
              : 'orderCostsLeft';
      const plan = planned?.[field];
      const spent = soFar[field];
      return {
        label,
        sum: field === 'cost',
        planned: plan ? money(plan) : '–',
        soFar: spent ? money(spent) : null,
        plannedHours: field === 'labour' ? hours(planned) : null,
        soFarHours: field === 'labour' ? hours(soFar) : null,
        over: difference?.sign === 1,
        difference: difference
          ? this.t()(text).replace('{amount}', money(difference.amount))
          : '–',
      };
    });
  });

  protected readonly partKey = (part: BoughtPart) =>
    [part.purchaseOrder?.id, part.sku ?? part.name, part.state].join(':');
  protected readonly columns = computed((): RecordColumn<BoughtPart>[] => {
    const t = this.t();
    const format = this.format();
    return [
      {
        key: 'name',
        label: t('name'),
        header: true,
        wrap: true,
        summary: 'title',
        sort: (part) => part.name,
      },
      {
        key: 'quantity',
        label: t('salesOrderFileQuantity'),
        numeric: true,
        value: (part) =>
          format.quantity(part.quantity.value, part.quantity.unit),
      },
      {
        key: 'net',
        label: t('orderCostsNet'),
        numeric: true,
        summary: 'figure',
        sort: (part) => Number(part.net ?? 0),
        value: (part) =>
          part.net ? format.money(part.net) : t('orderCostsUnknown'),
      },
      {
        key: 'order',
        label: t('orderCostsPurchaseOrder'),
        summary: 'reference',
        sort: (part) => part.purchaseOrder?.number ?? '',
      },
      {
        key: 'state',
        label: t('orderCostsState'),
        summary: 'status',
        sort: (part) => part.state,
      },
    ];
  });
}
