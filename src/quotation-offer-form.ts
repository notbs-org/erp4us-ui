import { DateField } from './date-field';
import { ActionIcon } from './action-icon';
import { blank, RequiredFields } from './required-fields';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { partnerSearchQuery, type PartnerReference } from './partner-api';
import { Preferences } from './preferences';
import { Values } from './values';
import { findPartners } from './sales-customer-search';
import {
  isServiceHours,
  readPlanningProducts,
  type LineUnit,
} from './sales-api';
import {
  canonicalPercent,
  canonicalUnitPrice,
  findSellableArticle,
  isQuotationPieces,
  isQuotationRevision,
  isQuotationSku,
  maxQuotationLines,
  type QuotationLine,
  type QuotationLineInput,
  type QuotationOffer,
  type QuotationOfferInput,
} from './sales-quotation-api';
import { Feedback } from './ui';

interface Product {
  sku: string;
  // Empty for a Master Data article sold without a product revision.
  revision: string;
  name: string;
  price_eur: string | null;
  // The price basis in EA when it is not 1 (e.g. "100").
  per?: string;
  // H for a Master Data service sold in hours (core#684).
  unit?: LineUnit;
}

type ArticleStatus =
  | 'busy'
  | 'quotationArticleMissing'
  | 'quotationArticleUnpriced'
  | 'quotationArticleDenied'
  | 'quotationArticleUnavailable';

type Customer = Pick<PartnerReference, 'id' | 'code' | 'name'>;

/** What a customer's mail asks for, filled in for the person to check. */
export type QuotationPrefill = {
  customer: Customer | null;
  lines: { sku: string; pieces: string }[];
};

// Typing pauses this long before the owner is asked.
const searchDelay = 250;

type LineForm = FormGroup<{
  product: FormControl<string>;
  pieces: FormControl<string>;
  price: FormControl<string>;
  discount: FormControl<string>;
}>;

const lineForm = (line?: QuotationLine): LineForm =>
  new FormGroup({
    product: new FormControl(
      line ? `${line.sku}@${line.product_revision ?? ''}` : '',
      { nonNullable: true, validators: Validators.required },
    ),
    // One piece is the usual start; the person changes it when needed.
    pieces: new FormControl(line?.pieces ?? '1', {
      nonNullable: true,
      validators: Validators.required,
    }),
    // Empty: Sales prices the line from the catalog when it saves. A saved
    // price is shown beside the field, never copied into an override.
    price: new FormControl('', { nonNullable: true }),
    discount: new FormControl(line?.discount_percent ?? '', {
      nonNullable: true,
    }),
  });

// The actor chooses the customer and the lines: released product revisions,
// quantities and optional prices and discounts. Sales resolves the customer
// profile and catalog prices and computes every amount itself.
@Component({
  selector: 'nabs-quotation-offer-form',
  imports: [
    DateField,
    RequiredFields,
    ActionIcon,
    Feedback,
    HlmButtonImports,
    HlmComboboxImports,
    HlmInputImports,
    HlmLabelImports,
    ReactiveFormsModule,
    HlmCardImports,
    NgTemplateOutlet,
  ],
  template: `
    <form
      [class]="
        page()
          ? 'new-record'
          : 'grid min-w-0 gap-4 rounded-lg border bg-card p-4 text-card-foreground'
      "
      [formGroup]="form"
      (ngSubmit)="submit()"
    >
      <ng-template #customerPart>
        @if (api.freshCredential() && api.canReadPartners()) {
          <div class="grid gap-2">
            <label hlmLabel [for]="headingId() + '-customer'">{{
              t()('salesCustomerDiscovery')
            }}</label>
            <hlm-combobox
              [value]="customer()"
              (valueChange)="customer.set($event ?? null)"
              (searchChange)="findCustomers($event)"
              [filter]="serverFiltered"
              [itemToString]="customerLabel"
              [isItemEqualToValue]="sameCustomer"
              [disabled]="busy()"
            >
              <hlm-combobox-input
                class="min-h-(--control) max-[761px]:min-h-[44px]"
                [inputId]="headingId() + '-customer'"
                [placeholder]="t()('chooseCustomer')"
                [triggerAriaLabel]="t()('chooseCustomer')"
              />
              <hlm-combobox-content *hlmComboboxPortal>
                @if (customerStatus(); as status) {
                  <hlm-combobox-status>{{ t()(status) }}</hlm-combobox-status>
                }
                <div hlmComboboxList>
                  @for (item of customers(); track item.id) {
                    <hlm-combobox-item [value]="item"
                      ><bdi>{{ customerLabel(item) }}</bdi></hlm-combobox-item
                    >
                  }
                </div>
              </hlm-combobox-content>
            </hlm-combobox>
          </div>
        } @else {
          <p class="m-0">
            <strong>{{ t()('customer') }}:</strong>&ngsp;
            @if (customer(); as chosen) {
              <bdi>{{ chosen.code }}</bdi> · <bdi>{{ chosen.name }}</bdi>
            } @else {
              {{ t()('quotationChooseCustomer') }}
            }
          </p>
        }
      </ng-template>
      <ng-template #linesPart>
        <div formArrayName="lines" class="grid gap-3 @2xl:gap-0">
          <!-- On wide forms the lines read as a document table. -->
          <div
            aria-hidden="true"
            class="hidden gap-x-3 border-b pb-1 text-xs font-medium text-muted-foreground @2xl:grid @2xl:grid-cols-[minmax(0,1fr)_5rem_9rem_6rem_var(--action-height)]"
          >
            <span>{{ t()('quotationLineProduct') }}</span>
            <span>{{
              t()(anyHours() ? 'salesQuantity' : 'planningPieces')
            }}</span>
            <span>{{ t()('salesUnitPrice') }}</span>
            <span>{{ t()('quotationLineDiscount') }}</span>
          </div>
          @for (line of lines.controls; track line; let i = $index) {
            @let id = headingId() + '-line-' + i;
            <fieldset
              class="m-0 grid min-w-0 grid-cols-1 gap-x-3 gap-y-2 rounded-md border border-border p-3 @md:grid-cols-3 @2xl:rounded-none @2xl:border-0 @2xl:border-b @2xl:px-0 @2xl:py-2 @2xl:grid-cols-[minmax(0,1fr)_5rem_9rem_6rem_var(--action-height)]"
              [formGroupName]="i"
            >
              <legend class="px-1 text-sm font-semibold @2xl:sr-only">
                {{ t()('quotationLine') }} {{ i + 1 }}
              </legend>
              <div
                class="mb-2 grid min-w-0 gap-2 @md:col-span-3 @2xl:col-span-1 @2xl:mb-0"
              >
                <label hlmLabel class="@2xl:sr-only" [for]="id + '-product'">{{
                  t()('planningProduct')
                }}</label>
                <hlm-combobox
                  formControlName="product"
                  [itemToString]="productLabel"
                  (searchChange)="findArticle($event)"
                >
                  <hlm-combobox-input
                    class="min-h-(--control) max-[761px]:min-h-[44px]"
                    [inputId]="id + '-product'"
                    [placeholder]="
                      t()(
                        api.canPlan()
                          ? 'quotationChooseProduct'
                          : 'quotationEnterArticleSku'
                      )
                    "
                    [triggerAriaLabel]="t()('quotationChooseProduct')"
                  />
                  <hlm-combobox-content *hlmComboboxPortal>
                    @if (articleStatus(); as status) {
                      <hlm-combobox-status>{{
                        t()(status)
                      }}</hlm-combobox-status>
                    } @else {
                      <hlm-combobox-empty>{{
                        t()('quotationNoProductMatch')
                      }}</hlm-combobox-empty>
                    }
                    <div hlmComboboxList>
                      @for (item of options(); track item.key) {
                        <hlm-combobox-item [value]="item.key">{{
                          item.label
                        }}</hlm-combobox-item>
                      }
                    </div>
                  </hlm-combobox-content>
                </hlm-combobox>
              </div>
              <div
                class="grid gap-2 @md:row-span-3 @md:grid-rows-subgrid @2xl:row-span-1 @2xl:grid-rows-none @2xl:content-start"
              >
                <label hlmLabel class="@2xl:sr-only" [for]="id + '-pieces'">{{
                  t()(unitOf(i) === 'H' ? 'serviceHours' : 'planningPieces')
                }}</label>
                <input
                  hlmInput
                  [id]="id + '-pieces'"
                  formControlName="pieces"
                  required
                  [attr.inputmode]="unitOf(i) === 'H' ? 'decimal' : 'numeric'"
                  autocomplete="off"
                  [aria-describedby]="headingId() + '-pieces-help'"
                />
              </div>
              <div
                class="grid gap-2 @md:row-span-3 @md:grid-rows-subgrid @2xl:row-span-1 @2xl:grid-rows-none @2xl:content-start"
              >
                <label hlmLabel class="@2xl:sr-only" [for]="id + '-price'">{{
                  t()('quotationUnitPriceInput')
                }}</label>
                <input
                  hlmInput
                  [id]="id + '-price'"
                  formControlName="price"
                  inputmode="decimal"
                  autocomplete="off"
                  [aria-describedby]="
                    headingId() +
                    '-price-help' +
                    (savedPrice(i) ? ' ' + id + '-saved' : '')
                  "
                />
                @if (savedPrice(i); as price) {
                  <small
                    class="text-sm text-muted-foreground @2xl:text-xs"
                    [id]="id + '-saved'"
                    >{{ t()('quotationSavedPrice') }}: {{ price }}</small
                  >
                }
              </div>
              <div
                class="grid gap-2 @md:row-span-3 @md:grid-rows-subgrid @2xl:row-span-1 @2xl:grid-rows-none @2xl:content-start"
              >
                <label hlmLabel class="@2xl:sr-only" [for]="id + '-discount'">{{
                  t()('quotationLineDiscountInput')
                }}</label>
                <input
                  hlmInput
                  [id]="id + '-discount'"
                  formControlName="discount"
                  inputmode="decimal"
                  autocomplete="off"
                  [aria-describedby]="headingId() + '-discount-help'"
                />
              </div>
              @if (lines.length > 1) {
                @let remove = t()('quotationRemoveLine') + ' ' + (i + 1);
                <button
                  hlmBtn
                  size="sm"
                  class="col-span-full justify-self-end self-start @2xl:col-span-1 @2xl:w-(--action-height) @2xl:px-0"
                  variant="ghost"
                  type="button"
                  (click)="removeLine(i)"
                  [disabled]="busy()"
                  [attr.aria-label]="remove"
                  [title]="remove"
                >
                  <nabs-action-icon action="remove" />
                  <span class="@2xl:sr-only">{{
                    t()('quotationRemoveLine')
                  }}</span>
                </button>
              }
            </fieldset>
          }
        </div>
        <div class="grid gap-1 text-sm text-muted-foreground">
          <small [id]="headingId() + '-pieces-help'"
            >{{ t()('quotationPiecesHelp') }}
            @if (anyHours()) {
              {{ t()('quotationHoursHelp') }}
            }
          </small>
          <small [id]="headingId() + '-price-help'">{{
            t()('quotationUnitPriceHelp')
          }}</small>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            hlmBtn
            variant="outline"
            type="button"
            (click)="addLine()"
            [disabled]="busy() || lines.length >= maxLines"
            [attr.aria-describedby]="
              lines.length >= maxLines ? headingId() + '-line-limit' : null
            "
          >
            <nabs-action-icon action="create" />
            {{ t()('quotationAddLine') }}
          </button>
          @if (lines.length >= maxLines) {
            <small
              class="text-sm text-muted-foreground"
              [id]="headingId() + '-line-limit'"
              >{{ t()('quotationLineLimit') }}</small
            >
          }
        </div>
      </ng-template>
      <ng-template #termsPart>
        <div class="grid max-w-xs gap-2">
          <label hlmLabel [for]="headingId() + '-delivery-date'">{{
            t()('quotationConvertDeliveryDate')
          }}</label>
          <nabs-date-field
            [inputId]="headingId() + '-delivery-date'"
            formControlName="deliveryDate"
            [min]="today"
          />
        </div>
        <div class="grid max-w-xs gap-2">
          <label hlmLabel [for]="headingId() + '-document-discount'">{{
            t()('quotationDocumentDiscountInput')
          }}</label>
          <input
            hlmInput
            [id]="headingId() + '-document-discount'"
            formControlName="discount"
            inputmode="decimal"
            autocomplete="off"
            [aria-describedby]="headingId() + '-discount-help'"
          />
          <small
            class="text-sm text-muted-foreground"
            [id]="headingId() + '-discount-help'"
            >{{ t()('quotationDiscountHelp') }}</small
          >
        </div>
      </ng-template>
      <ng-template #feedbackPart>
        <nabs-feedback
          [tone]="message() === 'busy' ? 'neutral' : 'error'"
          [message]="notice()"
        />
      </ng-template>
      @if (page()) {
        <div class="main-column">
          <section
            hlmCard
            [attr.aria-labelledby]="headingId() + '-customer-title'"
          >
            <div hlmCardHeader>
              <h2 hlmCardTitle [id]="headingId() + '-customer-title'">
                {{ t()('customer') }}
              </h2>
            </div>
            <div hlmCardContent class="stack">
              <ng-container [ngTemplateOutlet]="customerPart" />
            </div>
          </section>
          <section
            hlmCard
            [attr.aria-labelledby]="headingId() + '-lines-title'"
          >
            <div hlmCardHeader>
              <h2 hlmCardTitle [id]="headingId() + '-lines-title'">
                {{ t()('quotationLines') }}
              </h2>
            </div>
            <div hlmCardContent class="stack">
              <ng-container [ngTemplateOutlet]="linesPart" />
            </div>
          </section>
        </div>
        <aside class="side-column">
          <section
            hlmCard
            [attr.aria-labelledby]="headingId() + '-terms-title'"
          >
            <div hlmCardHeader>
              <h2 hlmCardTitle [id]="headingId() + '-terms-title'">
                {{ t()('quotationNewTerms') }}
              </h2>
            </div>
            <div hlmCardContent class="stack">
              <ng-container [ngTemplateOutlet]="termsPart" />
            </div>
          </section>
        </aside>
        <div class="action-bar">
          <button
            hlmBtn
            type="submit"
            [disabled]="busy()"
            (click)="submitNext(false)"
          >
            <nabs-action-icon action="create" />
            {{ submitLabel() }}
          </button>
          <button
            hlmBtn
            variant="outline"
            type="submit"
            [disabled]="busy()"
            (click)="submitNext(true)"
          >
            <nabs-action-icon action="create" />
            {{ t()('articleNewCreateNext') }}
          </button>
          <ng-container [ngTemplateOutlet]="feedbackPart" />
          <button
            hlmBtn
            variant="outline"
            class="cancel"
            type="button"
            (click)="cancelled.emit()"
            [disabled]="busy()"
          >
            <nabs-action-icon action="cancel" />
            {{ t()('cancel') }}
          </button>
        </div>
      } @else {
        <h2
          #heading
          class="m-0 text-base font-semibold"
          [id]="headingId()"
          tabindex="-1"
        >
          {{ title() }}
        </h2>
        <ng-container [ngTemplateOutlet]="customerPart" />
        <ng-container [ngTemplateOutlet]="linesPart" />
        <ng-container [ngTemplateOutlet]="termsPart" />
        <div class="flex flex-wrap gap-2">
          <button hlmBtn type="submit" [disabled]="busy()">
            <nabs-action-icon action="save" />
            {{ submitLabel() }}
          </button>
          <button
            hlmBtn
            variant="outline"
            type="button"
            (click)="cancelled.emit()"
            [disabled]="busy()"
          >
            <nabs-action-icon action="cancel" />
            {{ t()('cancel') }}
          </button>
        </div>
        <ng-container [ngTemplateOutlet]="feedbackPart" />
      }
    </form>
  `,
  styleUrl: './record-new.css',
  host: { class: '@container block' },
})
export class QuotationOfferForm {
  readonly headingId = input.required<string>();
  readonly title = input.required<string>();
  readonly submitLabel = input.required<string>();
  readonly initial = input<QuotationOffer | null>(null);
  readonly prefill = input<QuotationPrefill | null>(null);
  readonly busy = input(false);
  readonly status = input<Message | null>(null);
  /** Why Sales refused the offer, in words naming the record; replaces status. */
  readonly detail = input<string | null>(null);
  readonly submitted = output<QuotationOfferInput>();
  readonly cancelled = output<void>();
  /** Laid out as the new quotation page: cards and a sticky action bar. */
  readonly page = input(false);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  /** Whether the person asked to start the next quotation after saving. */
  readonly next = signal(false);

  focusHeading() {
    this.heading()?.nativeElement.focus();
  }

  protected submitNext(next: boolean) {
    this.next.set(next);
  }

  /** Starts over with an empty quotation. */
  clear() {
    this.customer.set(null);
    this.lines.clear();
    this.lines.push(lineForm());
    this.saved.set([]);
    this.form.reset();
    this.local.set(null);
  }

  dirty() {
    return this.form.dirty || !!this.customer();
  }

  protected readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  private readonly format = inject(Values).format;
  protected readonly maxLines = maxQuotationLines;
  protected readonly customer = signal<Customer | null>(null);
  // Customers the partner directory found for the typed text.
  protected readonly customers = signal<Customer[]>([]);
  protected readonly customerStatus = signal<Message | null>(null);
  // The directory filters customers; the combobox shows what it returned.
  protected readonly serverFiltered = () => true;
  protected readonly customerLabel = (item: Customer) =>
    `${item.code} · ${item.name}`;
  protected readonly sameCustomer = (
    item: Customer | null | undefined,
    value: Customer | null | undefined,
  ) => !!item && item.id === value?.id;
  protected readonly products = signal<Product[]>([]);
  // Master Data articles found by their exact SKU in this form.
  private readonly articles = signal<Product[]>([]);
  protected readonly articleStatus = signal<ArticleStatus | null>(null);
  private customerSearch: { timer?: number; request?: AbortController } = {};
  private articleSearch: { timer?: number; request?: AbortController } = {};
  // Saved lines stay selectable even when the catalog no longer lists them.
  private readonly catalogue = computed(() => {
    const catalog = [...this.products(), ...this.articles()];
    const known = new Set(
      catalog.map((item) => `${item.sku}@${item.revision}`),
    );
    const saved = new Map<string, Product>();
    for (const line of this.initial()?.lines ?? []) {
      const key = `${line.sku}@${line.product_revision ?? ''}`;
      if (!known.has(key))
        saved.set(key, {
          sku: line.sku,
          // Empty for a Master Data article without a product revision.
          revision: line.product_revision ?? '',
          name: line.name,
          price_eur: null,
          unit: line.unit,
        });
    }
    return [...catalog, ...saved.values()];
  });
  protected readonly options = computed(() =>
    this.catalogue().map((item) => ({
      key: `${item.sku}@${item.revision}`,
      label:
        `${item.sku} · ${item.name}` +
        (item.revision ? ` (${item.revision})` : '') +
        (item.price_eur
          ? ` · ${this.format().unitPrice(item.price_eur, item.per, item.unit ?? 'EA', 'EUR')}`
          : ''),
    })),
  );
  private readonly labels = computed(
    () => new Map(this.options().map(({ key, label }) => [key, label])),
  );
  private readonly units = computed(
    () =>
      new Map(
        this.catalogue().map((item) => [
          `${item.sku}@${item.revision}`,
          item.unit ?? 'EA',
        ]),
      ),
  );
  /** Hours for a service line, pieces otherwise. */
  protected unitOf(index: number): LineUnit {
    const key = this.lines.at(index)?.controls.product.value ?? '';
    return this.units().get(key) ?? 'EA';
  }
  protected anyHours() {
    return this.lines.controls.some((_, index) => this.unitOf(index) === 'H');
  }
  protected readonly productLabel = (key: string) =>
    this.labels().get(key) ?? key.replace(/@$/, '');
  private readonly local = signal<Message | null>(null);
  protected readonly message = computed(() => this.local() ?? this.status());
  protected readonly notice = computed(() => {
    const message = this.message();
    if (!message) return '';
    return (
      (!this.local() && message !== 'busy' && this.detail()) ||
      this.t()(message)
    );
  });
  protected readonly today = new Date().toLocaleDateString('sv');
  // Saved prices per line position, for reference while editing.
  private readonly saved = signal<
    { amount: string; per: string; unit: LineUnit }[]
  >([]);
  protected readonly lines = new FormArray<LineForm>([lineForm()]);
  protected readonly form = new FormGroup({
    lines: this.lines,
    discount: new FormControl('', { nonNullable: true }),
    // The delivery date the customer asked for; Sales prints it.
    deliveryDate: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      const offer = this.initial();
      untracked(() => {
        this.customer.set(offer?.customer ?? null);
        this.lines.clear();
        for (const line of offer?.lines ?? [undefined])
          this.lines.push(lineForm(line));
        this.saved.set(
          offer?.lines.map((line) => ({
            amount: line.unit_price,
            per: line.price_per,
            unit: line.unit,
          })) ?? [],
        );
        this.form.controls.discount.reset(offer?.discount?.percent ?? '');
        this.form.controls.deliveryDate.reset(offer?.deliveryDate ?? '');
      });
    });
    effect((onCleanup) => {
      const prefill = this.prefill();
      if (!prefill) return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      untracked(() => {
        if (prefill.customer) this.customer.set(prefill.customer);
        if (!prefill.lines.length) return;
        this.lines.clear();
        for (const { sku, pieces } of prefill.lines) {
          const form = lineForm();
          form.controls.pieces.setValue(pieces);
          this.lines.push(form);
          void this.addArticle(form, sku, controller.signal);
        }
      });
    });
    // A prefilled article that is a Manufacturing product takes its revision.
    effect(() => {
      const products = this.products();
      untracked(() => {
        for (const line of this.lines.controls) {
          const value = line.controls.product.value;
          if (!value.endsWith('@')) continue;
          const product = products.find(
            (item) => `${item.sku}@` === value && item.revision,
          );
          if (product)
            line.controls.product.setValue(
              `${product.sku}@${product.revision}`,
            );
        }
      });
    });
    effect(() => {
      if (this.busy()) this.form.disable({ emitEvent: false });
      else this.form.enable({ emitEvent: false });
    });
    effect((onCleanup) => {
      this.api.scopedContext();
      // Manufacturing products need planning read. Without it the actor
      // offers catalog articles, found by their article no. in Master Data.
      if (!this.api.canPlan()) {
        this.products.set([]);
        return;
      }
      if (!this.api.credentialStillCurrent()) return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      const headers = this.api.requestHeaders();
      readPlanningProducts<Product>(headers, controller.signal).then(
        (products) => {
          if (!controller.signal.aborted)
            this.products.set(products.slice(0, 500));
        },
        () => {
          if (!controller.signal.aborted) this.local.set('unavailable');
        },
      );
    });
    this.form.valueChanges.subscribe(() => this.local.set(null));
    inject(DestroyRef).onDestroy(() => {
      stop(this.customerSearch);
      stop(this.articleSearch);
    });
  }

  protected findCustomers(search: string) {
    stop(this.customerSearch);
    this.customers.set([]);
    this.customerStatus.set(null);
    const text = partnerSearchQuery(search);
    if (!text || !this.api.credentialStillCurrent()) return;
    const request = new AbortController();
    const scope = this.api.scopedContext();
    this.customerStatus.set('busy');
    this.customerSearch = {
      request,
      timer: window.setTimeout(async () => {
        const found = await findPartners(
          this.api.requestHeaders(),
          request.signal,
          'customer',
          text,
        );
        if (request.signal.aborted || scope !== this.api.scopedContext())
          return;
        this.customers.set(found.items);
        this.customerStatus.set(
          found.status &&
            (
              {
                refine: 'salesCustomerRefine',
                none: 'salesNoCustomers',
                denied: 'salesCustomerDenied',
                unavailable: 'unavailable',
              } as const
            )[found.status],
        );
      }, searchDelay),
    };
  }

  // When no product matches, an exact SKU is looked up in Master Data; a
  // sellable article becomes a choice without a product revision.
  protected findArticle(search: string) {
    stop(this.articleSearch);
    this.articleStatus.set(null);
    const typed = search.trim();
    // Article numbers are upper case; a lower-case entry means the same one.
    const sku = isQuotationSku(typed) ? typed : typed.toUpperCase();
    const text = sku.toLowerCase();
    if (
      !isQuotationSku(sku) ||
      this.options().some(({ label }) => label.toLowerCase().includes(text))
    )
      return;
    const request = new AbortController();
    this.articleStatus.set('busy');
    this.articleSearch = {
      request,
      timer: window.setTimeout(async () => {
        const found = await findSellableArticle(
          sku,
          this.api.requestHeaders(),
          request.signal,
        );
        if (request.signal.aborted) return;
        if (found.kind !== 'found') {
          this.articleStatus.set(
            (
              {
                invalid: 'quotationArticleMissing',
                missing: 'quotationArticleMissing',
                unpriced: 'quotationArticleUnpriced',
                denied: 'quotationArticleDenied',
                unavailable: 'quotationArticleUnavailable',
              } as const
            )[found.kind],
          );
          return;
        }
        const { article } = found;
        this.articleStatus.set(null);
        this.articles.update((items) => [
          ...items.filter((item) => item.sku !== article.sku),
          {
            sku: article.sku,
            revision: '',
            name: article.name,
            price_eur: article.price,
            per: article.per,
            unit: article.unit,
          },
        ]);
      }, searchDelay),
    };
  }

  /** A prefilled line's article, chosen once it is known with its name. */
  private async addArticle(line: LineForm, sku: string, signal: AbortSignal) {
    const found = await findSellableArticle(
      sku,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    if (found.kind === 'found') {
      const { article } = found;
      this.articles.update((items) => [
        ...items.filter((item) => item.sku !== article.sku),
        {
          sku: article.sku,
          revision: '',
          name: article.name,
          price_eur: article.price,
          per: article.per,
          unit: article.unit,
        },
      ]);
    }
    line.controls.product.setValue(`${sku}@`);
  }

  protected savedPrice(index: number) {
    const price = this.saved()[index];
    return price
      ? this.format().unitPrice(price.amount, price.per, price.unit, 'EUR')
      : null;
  }

  protected addLine() {
    if (this.lines.length >= maxQuotationLines) return;
    this.lines.push(lineForm());
  }

  protected removeLine(index: number) {
    if (this.lines.length <= 1) return;
    this.lines.removeAt(index);
    this.saved.update((prices) => prices.filter((_, at) => at !== index));
  }

  protected submit() {
    const customer = this.customer();
    if (!customer) {
      this.local.set('quotationChooseCustomer');
      return;
    }
    const lines: QuotationLineInput[] = [];
    for (const [index, value] of this.lines.getRawValue().entries()) {
      const line = this.line(value, this.unitOf(index));
      if (!line) {
        // An empty required field is marked and counted by the form.
        this.local.set(blank(value.pieces) ? null : 'quotationInvalid');
        return;
      }
      lines.push(line);
    }
    const discount = this.form.controls.discount.value.trim();
    const percent = discount ? canonicalPercent(discount) : null;
    if (!lines.length || (discount && percent === null)) {
      this.local.set('quotationInvalid');
      return;
    }
    const date = this.form.controls.deliveryDate.value;
    this.local.set(null);
    this.submitted.emit({
      customer_id: customer.id,
      lines,
      ...(percent !== null ? { discount_percent: percent } : {}),
      ...(date ? { delivery_date: date } : {}),
    });
  }

  private line(
    value: {
      product: string;
      pieces: string;
      price: string;
      discount: string;
    },
    unit: LineUnit,
  ): QuotationLineInput | null {
    const [sku = '', revision = ''] = value.product.split('@');
    const pieces = value.pieces.trim();
    const priceText = value.price.trim();
    const discountText = value.discount.trim();
    const price = priceText ? canonicalUnitPrice(priceText) : null;
    const discount = discountText ? canonicalPercent(discountText) : null;
    if (
      !isQuotationSku(sku) ||
      (revision !== '' && !isQuotationRevision(revision)) ||
      !(unit === 'EA' ? isQuotationPieces(pieces) : isServiceHours(pieces)) ||
      (priceText && price === null) ||
      (discountText && discount === null)
    )
      return null;
    return {
      sku,
      // A saved line without a product revision keeps naming the article.
      ...(revision ? { product_revision: revision } : {}),
      quantity: { value: pieces, unit },
      ...(price !== null
        ? {
            unit_price: {
              amount: price,
              currency: 'EUR' as const,
              per: { value: '1' as const, unit },
            },
          }
        : {}),
      ...(discount !== null ? { discount_percent: discount } : {}),
    };
  }
}

function stop(search: { timer?: number; request?: AbortController }) {
  window.clearTimeout(search.timer);
  search.request?.abort();
}
