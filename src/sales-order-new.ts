import {
  Component,
  computed,
  effect,
  type ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { QuotationOfferForm } from './quotation-offer-form';
import { recordScopeQuery } from './record-links';
import { refusalText, type Refusal } from './refusal';
import {
  createSalesOrder,
  salesOrdersRoute,
  type SalesOrder,
} from './sales-api';
import { SalesOrderConfirm } from './sales-order-confirm';
import type { QuotationOfferInput } from './sales-quotation-api';
import { Feedback, PageHeading, type Crumb } from './ui';
import { Values } from './values';

const crumbs = [
  { label: 'salesOrderList', route: salesOrdersRoute },
] as const satisfies readonly Crumb[];

/** A new sales order on its own page: what a quotation would offer, ordered
 * at once. Sales reads prices and terms itself; the person confirms the saved
 * draft right here or later. */
@Component({
  imports: [
    ActionIcon,
    Feedback,
    HlmButton,
    HlmCardImports,
    PageHeading,
    QuotationOfferForm,
    RouterLink,
    SalesOrderConfirm,
  ],
  template: `
    <nabs-page-heading
      [title]="t()('orderNew')"
      [description]="t()('orderNewIntro')"
      [crumbs]="crumbs"
    />
    @if (!api.canCreateSalesDraft()) {
      <nabs-feedback
        [message]="
          t()(api.freshCredential() ? 'salesWriteDenied' : 'salesListSignIn')
        "
      />
      <a routerLink="/local-access">{{ t()('access') }}</a>
    } @else if (saved(); as order) {
      <section hlmCard aria-labelledby="order-new-saved">
        <div hlmCardHeader>
          <h2 #savedHeading hlmCardTitle id="order-new-saved" tabindex="-1">
            @if (order.status === 'confirmed') {
              {{ t()('orderNewDone') }} {{ order.orderNumber }}
            } @else {
              {{ t()('orderNewSaved') }}
            }
          </h2>
        </div>
        <div hlmCardContent class="grid gap-3">
          <p class="m-0">
            <bdi>{{ order.customer.code }}</bdi> ·
            <bdi>{{ order.customer.name }}</bdi>
          </p>
          <ul class="m-0 ps-4">
            @for (line of order.lines; track line.id) {
              <li>
                {{ format().quantity(line.pieces, line.unit) }} ×
                @if (line.sku) {
                  <span class="font-mono">{{ line.sku }}</span> ·
                }
                {{ line.name }}
              </li>
            }
          </ul>
          <p class="m-0 font-semibold">
            {{
              format().priceLabel('salesOrderTotal', order.pricesIncludeVat)
            }}:
            {{ format().money(order.total, order.currency) }}
          </p>
          @if (order.status !== 'confirmed') {
            <p class="m-0 text-sm text-muted-foreground">
              {{
                t()(
                  api.canConfirmSales()
                    ? 'orderConfirmHint'
                    : 'orderNoConfirmGrant'
                )
              }}
            </p>
          }
          <div class="flex flex-wrap items-center gap-2">
            <nabs-sales-order-confirm
              [order]="order"
              (confirmed)="saved.set($event)"
            />
            <a
              hlmBtn
              variant="outline"
              [replaceUrl]="true"
              [routerLink]="[salesOrdersRoute, order.id]"
              [queryParams]="scopeQuery()"
            >
              <nabs-action-icon action="open" />
              {{ t()('salesOpenOrder') }}
            </a>
            <button
              hlmBtn
              variant="outline"
              type="button"
              (click)="saved.set(null)"
            >
              <nabs-action-icon action="create" />
              {{ t()('orderNewAnother') }}
            </button>
          </div>
        </div>
      </section>
    } @else {
      <nabs-quotation-offer-form
        headingId="order-new"
        [order]="true"
        [page]="true"
        [title]="t()('orderNew')"
        [submitLabel]="t()('salesSaveDraft')"
        [busy]="busy()"
        [status]="message()"
        [detail]="detail()"
        (submitted)="save($event)"
        (cancelled)="close()"
      />
    }
  `,
})
export class SalesOrderNew {
  protected readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  protected readonly crumbs = crumbs;
  protected readonly salesOrdersRoute = salesOrdersRoute;
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  private readonly editor = viewChild(QuotationOfferForm);
  protected readonly saved = signal<SalesOrder | null>(null);
  readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  // Why Sales refused the order, in words naming the record.
  private readonly refusal = signal<Refusal | null>(null);
  protected readonly detail = computed(() =>
    refusalText(this.t(), this.refusal()),
  );
  private readonly savedHeading =
    viewChild<ElementRef<HTMLElement>>('savedHeading');
  private lifetime = new AbortController();
  // Reused for exact retries of the same order.
  private command?: { identity: string; id: string };

  constructor() {
    // A company change drops the pending save; the page starts over.
    effect((onCleanup) => {
      this.api.scopedContext();
      const controller = new AbortController();
      this.lifetime = controller;
      onCleanup(() => controller.abort());
      this.busy.set(false);
      this.saved.set(null);
      this.message.set(null);
      this.command = undefined;
    });
    // The saved order replaces the form; the focus follows it.
    effect(() => this.savedHeading()?.nativeElement.focus());
  }

  dirty() {
    return this.editor()?.dirty() ?? false;
  }

  protected close() {
    void this.router.navigate([salesOrdersRoute], {
      queryParams: this.scopeQuery(),
    });
  }

  protected async save(offer: QuotationOfferInput) {
    if (this.busy() || !this.api.credentialStillCurrent()) return;
    const { signal } = this.lifetime;
    const identity = JSON.stringify(offer);
    if (this.command?.identity !== identity)
      this.command = { identity, id: crypto.randomUUID() };
    this.busy.set(true);
    this.message.set('busy');
    this.refusal.set(null);
    const result = await createSalesOrder(
      this.command.id,
      offer,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind !== 'ok') {
      this.message.set(
        result.kind === 'invalid'
          ? 'salesInvalid'
          : result.kind === 'denied'
            ? 'salesWriteDenied'
            : result.kind === 'conflict'
              ? 'orderConflict'
              : 'quotationSaveUnconfirmed',
      );
      this.refusal.set(result.refusal ?? null);
      return;
    }
    this.message.set(null);
    this.command = undefined;
    const order = result.value;
    const editor = this.editor();
    if (!editor?.next()) {
      this.saved.set(order);
      return;
    }
    editor.clear();
    toast.success(this.t()('orderNewSaved'), {
      action: {
        label: this.t()('articleNewOpen'),
        onClick: () =>
          void this.router.navigate([salesOrdersRoute, order.id], {
            queryParams: this.scopeQuery(),
          }),
      },
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) event.preventDefault();
  }
}
