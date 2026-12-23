import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ArticleApi } from './article-api';
import { BrowserIdentity } from './browser-identity';
import { isoDay } from './date-field';
import { simulatedWorkspace } from './loopback-profile';
import type { Message } from './messages';
import { orderShippingGrants } from './order-shipping-api';
import { ownerRead } from './owner-client';
import { listPartners } from './partner-api';
import { invoiceGrants } from './sales-invoice-api';
import {
  findSellableArticle,
  listQuotations,
  quotationGrants,
  salesQuotationsRoute,
} from './sales-quotation-api';

export const flowsRoute = '/flows';

/** One step on a real screen. The guide only ever uses the page's own fields
 * and buttons, so every rule and right of the page applies unchanged. */
export interface FlowStep {
  readonly title: Message;
  readonly text: Message;
  /** Where it happens, the furthest first: an opened form before the button
   * that opens it. */
  readonly target: readonly string[];
  /** Saves: the step is over once the next one appears on the page. */
  readonly saves?: true;
  /** What a demo types into the marked place before going on. */
  readonly fill?: (guide: FlowHands, place: HTMLElement) => Promise<void>;
}

export interface Flow {
  readonly id: string;
  readonly title: Message;
  readonly text: Message;
  readonly minutes: number;
  readonly route: string;
  readonly permissions: readonly string[];
  readonly steps: readonly FlowStep[];
}

/** What a demo may do on the page, and the example records it uses. */
export interface FlowHands {
  choose(place: HTMLElement, text: string): Promise<void>;
  type(field: HTMLInputElement, text: string): void;
  customer(): Promise<string>;
  article(): Promise<string>;
}

const days = (count: number) => {
  const date = new Date();
  date.setDate(date.getDate() + count);
  return date;
};

const sale: Flow = {
  id: 'sale',
  title: 'flowSale',
  text: 'flowSaleText',
  minutes: 4,
  route: `${salesQuotationsRoute}/new`,
  permissions: [
    'master-data.partner.read',
    quotationGrants.read,
    quotationGrants.draft,
    quotationGrants.issue,
    quotationGrants.decide,
    quotationGrants.convert,
    quotationGrants.orderDraft,
    quotationGrants.orderConfirm,
    'sales.order.read',
    ...Object.values(orderShippingGrants),
    invoiceGrants.read,
    invoiceGrants.issue,
  ],
  steps: [
    {
      title: 'flowSaleCustomer',
      text: 'flowSaleCustomerText',
      target: ['nabs-quotation-offer-form nabs-sales-customer-search'],
      fill: async (hands, place) => hands.choose(place, await hands.customer()),
    },
    {
      title: 'flowSaleArticle',
      text: 'flowSaleArticleText',
      target: [
        'nabs-quotation-offer-form hlm-combobox:has(input[id$="-product"])',
      ],
      fill: async (hands, place) => hands.choose(place, await hands.article()),
    },
    {
      title: 'flowSaleCreate',
      text: 'flowSaleCreateText',
      target: ['nabs-quotation-offer-form button[type=submit]'],
      saves: true,
    },
    {
      title: 'flowSaleIssue',
      text: 'flowSaleIssueText',
      target: ['form:has(#quotation-valid-through)', '[data-step=issue]'],
      saves: true,
      fill: async (hands, place) => {
        const field = place.querySelector<HTMLInputElement>(
          '#quotation-valid-through',
        );
        if (field && !field.value) hands.type(field, isoDay(days(30)));
      },
    },
    {
      title: 'flowSaleAccept',
      text: 'flowSaleAcceptText',
      target: ['#quotation-convert', '[data-step=convert]'],
      saves: true,
    },
    {
      title: 'flowSaleShip',
      text: 'flowSaleShipText',
      target: [
        '#order-shipping-panel',
        'button[aria-controls=order-shipping-panel]',
        '#quotation-order',
      ],
      saves: true,
      fill: async (hands, place) => {
        place
          .querySelectorAll<HTMLInputElement>('.serials input')
          .forEach((field, index) => {
            if (!field.value)
              hands.type(field, `D-${Date.now().toString(36)}-${index + 1}`);
          });
      },
    },
    {
      title: 'flowSaleInvoice',
      text: 'flowSaleInvoiceText',
      target: [
        '#order-invoicing-form',
        'button[aria-controls=order-invoicing-form]',
      ],
      saves: true,
    },
    {
      title: 'flowSaleDone',
      text: 'flowSaleDoneText',
      target: ['#sales-invoice-facts'],
    },
  ],
};

export const flows: readonly Flow[] = [sale];

interface Running {
  readonly flow: string;
  readonly step: number;
  /** The demo fills in and saves; otherwise the person does. */
  readonly show: boolean;
  readonly paused: boolean;
}

const stored = 'nabs.flow';

/** Which guided flow runs. It survives a reload, then paused. */
@Injectable({ providedIn: 'root' })
export class Flows {
  private readonly api = inject(ArticleApi);
  private readonly identity = inject(BrowserIdentity);
  private readonly router = inject(Router);

  /** Only in a throwaway demo a flow fills in and saves by itself. */
  readonly canShow = computed(
    () =>
      simulatedWorkspace || this.identity.available()?.workspaceDemo === true,
  );
  readonly offered = computed(() => {
    const permissions = this.api.grant()?.permissions ?? [];
    return this.api.freshCredential()
      ? flows.filter((flow) =>
          flow.permissions.every((needed) => permissions.includes(needed)),
        )
      : [];
  });
  private readonly state = signal<Running | null>(this.restore());
  readonly running = computed(() => {
    const state = this.state();
    const flow = this.offered().find((entry) => entry.id === state?.flow);
    const step = flow?.steps[state?.step ?? 0];
    return state && flow && step
      ? {
          ...state,
          show: state.show && this.canShow(),
          flow,
          step,
          at: state.step,
        }
      : null;
  });

  async start(flow: Flow, show: boolean) {
    this.set({ flow: flow.id, step: 0, show, paused: false });
    await this.router.navigateByUrl(flow.route);
  }

  go(step: number) {
    const running = this.running();
    if (!running) return;
    if (step >= running.flow.steps.length) this.stop();
    else this.change({ step: Math.max(0, step) });
  }

  pause(paused: boolean) {
    this.change({ paused });
  }

  stop() {
    this.set(null);
  }

  /** An existing customer who was invoiced before, else the first one. */
  async customer(): Promise<string> {
    const headers = this.api.requestHeaders();
    const signal = AbortSignal.timeout(10000);
    const offers = await listQuotations(headers, signal);
    const known =
      offers.kind === 'ready' &&
      offers.items.find((entry) => entry.conversion && entry.offer.customer);
    if (known && known.offer.customer) return known.offer.customer.code;
    const partners = await listPartners(
      headers,
      signal,
      { role: 'customer', text: '', sort: 'code' },
      null,
      1,
    );
    if (partners.kind === 'ready' && partners.items.length)
      return partners.items[0].code;
    throw new Error('no customer');
  }

  /** Of the articles with the most stock the one worth the most. */
  async article(): Promise<string> {
    const headers = this.api.requestHeaders();
    const signal = AbortSignal.timeout(10000);
    const stock = await ownerRead(
      '/v1/inventory/stock?sort=available&order=desc&limit=50',
      { headers, signal },
      (body) => {
        const rows = (body as { rows?: unknown } | null)?.rows;
        return Array.isArray(rows)
          ? rows.flatMap((row: { sku?: unknown }) =>
              typeof row.sku === 'string' ? [row.sku] : [],
            )
          : null;
      },
    );
    const known = await Promise.all(
      [...new Set(stock.kind === 'ok' ? stock.value : [])]
        .slice(0, 12)
        .map((sku) => findSellableArticle(sku, headers, signal)),
    );
    const [best] = known
      .flatMap((found) =>
        found.kind === 'found' && found.article.price?.unit === 'EA'
          ? [found.article]
          : [],
      )
      .sort((a, b) => Number(b.price?.amount) - Number(a.price?.amount));
    if (best) return best.sku;
    throw new Error('no article');
  }

  private change(change: Partial<Running>) {
    const state = this.state();
    if (state) this.set({ ...state, ...change });
  }

  private set(state: Running | null) {
    this.state.set(state);
    try {
      if (state) sessionStorage.setItem(stored, JSON.stringify(state));
      else sessionStorage.removeItem(stored);
    } catch {
      /* The flow still runs in memory when storage is disabled. */
    }
  }

  private restore(): Running | null {
    try {
      const saved = JSON.parse(
        sessionStorage.getItem(stored) ?? 'null',
      ) as Running | null;
      return saved && Number.isInteger(saved.step)
        ? { ...saved, show: saved.show === true, paused: true }
        : null;
    } catch {
      return null;
    }
  }
}
