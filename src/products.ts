import { RecordTags } from './record-tags';
import { ActionIcon } from './action-icon';
import { blank, onlyMissing, RequiredFields } from './required-fields';
import { ActionGroup } from './action-group';
import { WorkspaceRecords } from './workspace-records';
import { NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  HostListener,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import {
  ActivatedRoute,
  type CanDeactivateFn,
  Router,
  RouterLink,
} from '@angular/router';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  ArticleApi,
  type Article,
  isArticleId,
  isLoopback,
  type Result,
} from './article-api';
import { ArticleCommercialFacts } from './article-commercial';
import {
  articleCommercialWrite,
  articleKinds,
  eurPerEach,
  setArticleCommercial,
  type ArticleKind,
  type CommercialInput,
} from './article-commercial-api';
import { SalesCustomerSearch } from './sales-customer-search';
import type { PartnerReference } from './partner-api';
import { ArticleCatalog } from './article-catalog';
import { ArticleBom } from './article-bom';
import { bomExplorerRoute } from './bom-explorer-api';
import { validSku } from './bom-revision-api';
import { ArticleManagement } from './article-management';
import { BusinessDocuments, documentFragment } from './business-documents';
import { ArticleShelfStock } from './article-shelves';
import { ArticleGallery } from './article-gallery';
import { ArticlePicture } from './article-picture';
import { ArticleFacts } from './article-facts';
import { ArticleHistory } from './article-history';
import { PageTabs } from './page-tabs';
import {
  canFindDeliveredUnits,
  DeliveredUnitWhereUsed,
} from './delivered-unit-where-used';
import { ArticleVersions } from './article-versions';
import { documentReadGrant } from './documents-api';
import { Preferences } from './preferences';
import { BrowserIdentity } from './browser-identity';
import { ArticleUnitRolesSection } from './article-unit-roles';
import { ArticleAssignmentSection } from './article-assignment';
import {
  classificationGlossary,
  MasterDataGlossary,
  Term,
} from './master-data-glossary';
import { Feedback, PageHeading, Section, type Crumb } from './ui';
import type { Message } from './messages';
import {
  recordLinkScope,
  recordReturnTarget,
  recordScopeQuery,
  recordScopeStatus,
} from './record-links';
import { DocumentTitle } from './document-title';

// Former tabs that are now sections of the overview, kept for bookmarks.
const overviewAnchors = ['classification', 'units', 'management', 'images'];

interface RegistrationNotice {
  registered: Article;
  context: ReturnType<ArticleApi['scopedContext']>;
}

const productsCrumb = [
  { label: 'products', route: '/products' },
] as const satisfies readonly Crumb[];

const productGlossary = ['sku', 'stockUnit', 'purchaseUnit'] as const;
const classifiedProductGlossary = [
  ...productGlossary,
  ...classificationGlossary,
];

@Component({
  selector: 'nabs-product-guide',
  imports: [MasterDataGlossary],
  template: `<p>{{ t()('scopeMeaning') }}</p>
    @if (assignment()) {
      <h3>{{ t()('attributesTitle') }}</h3>
      <p>{{ t()('classificationAssignmentHelp') }}</p>
      <h3>{{ t()('articleVersionsTab') }}</h3>
      <p>{{ t()('articleVersionsHelp') }}</p>
    }
    <p>{{ t()('guideLookup') }}</p>
    <p>{{ t()('guideCatalogColumns') }}</p>
    <p>
      {{
        t()(
          identity.available()?.workspaceArticleSearch
            ? 'guideArticleApproximateSearch'
            : 'guideArticleSearchLimit'
        )
      }}
    </p>
    <p>{{ t()('guideRegister') }}</p>
    <nabs-master-data-glossary [entries]="entries()" />
    @if (identity.available()?.articleUnitRoles) {
      <h3>{{ t()('unitRoles') }}</h3>
      <p>{{ t()('unitRolesHelp') }}</p>
      <p>{{ t()('unitRolesExamples') }}</p>
    }`,
})
export class ProductGuide {
  readonly assignment = input(false);
  protected readonly entries = computed(() =>
    this.assignment() ? classifiedProductGlossary : productGlossary,
  );
  readonly t = inject(Preferences).t;
  readonly identity = inject(BrowserIdentity);
}

@Component({
  selector: 'nabs-classified-product-guide',
  imports: [ProductGuide],
  template: `<nabs-product-guide [assignment]="true" />`,
})
export class ClassifiedProductGuide {}

@Component({
  imports: [ActionIcon, PageHeading, RouterLink, ArticleCatalog],
  template: `
    <nabs-page-heading
      [title]="t()('products')"
      [showTitle]="false"
      [settings]="catalog.columnSettings()"
      settingsLabel="catalogColumns"
      [description]="t()('productIntro')"
    >
      @if (api.canRegisterArticles()) {
        <a class="button primary" routerLink="/products/new"
          ><nabs-action-icon action="create" />{{ t()('register') }}</a
        >
      }
    </nabs-page-heading>
    <nabs-article-catalog #catalog />
  `,
})
export class Products {
  readonly api = inject(ArticleApi);
  readonly t = inject(Preferences).t;
}

/** Why an article number cannot be used, said at the field. */
function skuProblem(value: string): Message | null {
  if (!value || /^[A-Z0-9-]{1,32}$/.test(value)) return null;
  if (/\s/.test(value)) return 'skuNoSpaces';
  return 'skuHint';
}

const registrationKinds: Record<ArticleKind, Message> = {
  goods: 'articleKindGoods',
  machine: 'articleKindMachine',
  spare_part: 'articleKindSparePart',
  bought_in_part: 'articleKindBoughtInPart',
  service: 'articleKindService',
};

@Component({
  imports: [
    RequiredFields,
    ActionIcon,
    Feedback,
    PageHeading,
    ReactiveFormsModule,
    RouterLink,
    SalesCustomerSearch,
  ],
  template: `
    <nabs-page-heading
      [title]="t()('register')"
      [description]="t()('registerIntro')"
      [crumbs]="crumbs"
    />
    <form
      class="card form-width"
      [formGroup]="form"
      novalidate
      (ngSubmit)="save()"
      [attr.aria-busy]="busy()"
    >
      <fieldset [disabled]="busy()">
        <legend>{{ t()('general') }}</legend>
        <label for="sku">{{ t()('sku') }}</label>
        <input
          #sku
          id="sku"
          formControlName="sku"
          maxlength="32"
          required
          spellcheck="false"
          [attr.aria-invalid]="skuInvalid() || !!skuError()"
          [attr.aria-describedby]="
            skuError()
              ? 'sku-error sku-hint'
              : skuInvalid()
                ? 'sku-hint product-feedback'
                : 'sku-hint'
          "
        />
        @if (skuError(); as error) {
          <small id="sku-error" class="text-destructive">{{
            t()(error)
          }}</small>
        }
        <small id="sku-hint">
          {{ t()('skuMeaning') }} {{ t()('skuExample') }} {{ t()('skuHint') }}
        </small>
        <label for="name">{{ t()('name') }}</label>
        <input
          #name
          id="name"
          formControlName="name"
          maxlength="120"
          required
          [attr.aria-invalid]="nameInvalid()"
          [attr.aria-describedby]="
            nameInvalid()
              ? 'product-name-hint product-feedback'
              : 'product-name-hint'
          "
        />
        <small id="product-name-hint">{{ t()('articleNameHint') }}</small>
      </fieldset>
      <!-- Prices and supplier in the same save, for those who may set them. -->
      @if (canSetCommercial()) {
        <fieldset [disabled]="busy()" [formGroup]="commercial">
          <legend>{{ t()('articleCommercial') }}</legend>
          <label for="new-article-kind">{{ t()('articleKind') }}</label>
          <select id="new-article-kind" formControlName="kind">
            @for (kind of kinds; track kind) {
              <option [value]="kind">{{ t()(kindLabels[kind]) }}</option>
            }
          </select>
          <label for="new-article-sales-price">{{
            t()('articleSalesPriceInput')
          }}</label>
          <input
            id="new-article-sales-price"
            formControlName="salesPrice"
            inputmode="decimal"
            autocomplete="off"
          />
          @if (!service()) {
            <label for="new-article-purchase-price">{{
              t()('articlePurchasePriceInput')
            }}</label>
            <input
              id="new-article-purchase-price"
              formControlName="purchasePrice"
              inputmode="decimal"
              autocomplete="off"
            />
            <nabs-sales-customer-search
              fieldId="new-article-supplier"
              role="supplier"
              [label]="t()('articlePreferredSupplier')"
              [disabled]="busy()"
              (selected)="supplier.set($event)"
            />
            @if (supplier()) {
              <label for="new-article-lead-time">{{
                t()('articleLeadTimeInput')
              }}</label>
              <input
                id="new-article-lead-time"
                formControlName="leadTime"
                inputmode="numeric"
                autocomplete="off"
                required
              />
            }
          }
        </fieldset>
      }
      <fieldset [disabled]="busy()">
        <div class="actions">
          <button type="submit" class="primary" [disabled]="!!skuError()">
            <nabs-action-icon action="save" />
            {{ t()('save') }}
          </button>
          <a class="button" routerLink="/products"
            ><nabs-action-icon action="cancel" />{{ t()('cancel') }}</a
          >
        </div>
      </fieldset>
      <nabs-feedback
        id="product-feedback"
        [tone]="busy() ? 'neutral' : 'error'"
        [message]="status() ? t()(status()!) : ''"
      />
      @if (loopback && (status() === 'tokenMissing' || status() === 'denied')) {
        <a routerLink="/local-access">{{ t()('access') }}</a>
      }
    </form>
  `,
})
export class ProductRegistration {
  readonly loopback = isLoopback();
  readonly t = inject(Preferences).t;
  readonly crumbs = productsCrumb;
  readonly status = signal<Message | null>(null);
  readonly busy = signal(false);
  readonly sku = viewChild<ElementRef<HTMLInputElement>>('sku');
  readonly name = viewChild.required<ElementRef<HTMLInputElement>>('name');
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  protected readonly kinds = articleKinds;
  protected readonly kindLabels = registrationKinds;
  protected readonly canSetCommercial = computed(
    () =>
      this.api.grant()?.permissions.includes(articleCommercialWrite) ?? false,
  );
  protected readonly supplier = signal<PartnerReference | null>(null);
  readonly commercial = new FormGroup({
    kind: new FormControl<ArticleKind>('goods', { nonNullable: true }),
    salesPrice: new FormControl('', { nonNullable: true }),
    purchasePrice: new FormControl('', { nonNullable: true }),
    leadTime: new FormControl('', { nonNullable: true }),
  });
  protected readonly service = toSignal(
    this.commercial.controls.kind.valueChanges.pipe(
      map((kind) => kind === 'service'),
    ),
    { initialValue: false },
  );
  readonly form = new FormGroup({
    sku: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.pattern(/^[A-Z0-9-]{1,32}$/),
      ],
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
  });

  /** A number that cannot be saved is named at the field while typing. */
  protected readonly skuError = toSignal(
    this.form.controls.sku.valueChanges.pipe(map(skuProblem)),
    { initialValue: null },
  );

  /** The commercial facts to save with the article; null for none, or why
   * they cannot be saved. */
  private commercialInput(): CommercialInput | null | Message {
    if (!this.canSetCommercial()) return null;
    const value = this.commercial.getRawValue();
    const service = value.kind === 'service';
    const price = (text: string) =>
      text.trim() ? (eurPerEach(text, service ? 'H' : 'EA') ?? 'bad') : null;
    const sales = price(value.salesPrice);
    const purchase = service ? null : price(value.purchasePrice);
    if (sales === 'bad' || purchase === 'bad')
      return 'articleCommercialInvalid';
    const supplier = service ? null : this.supplier();
    const days = value.leadTime.trim();
    if (supplier && !/^(?:\d|[1-9]\d|[12]\d\d|3[0-5]\d|36[0-5])$/.test(days))
      return 'articleCommercialInvalid';
    if (!sales && !purchase && !supplier && value.kind === 'goods') return null;
    return {
      kind: value.kind,
      ...(sales ? { sales_price: sales } : {}),
      ...(purchase ? { purchase_price: purchase } : {}),
      ...(supplier
        ? {
            preferred_supplier: {
              partner_id: supplier.id.toLowerCase(),
              lead_time_days: Number(days),
            },
          }
        : {}),
    };
  }

  constructor() {
    effect(() => {
      this.api.scopedContext();
      if (this.dirty()) {
        this.form.reset();
        this.commercial.reset();
        untracked(() => this.supplier.set(null));
        this.status.set('articleContextChanged');
      }
    });
  }

  dirty() {
    return this.form.dirty || this.commercial.dirty || !!this.supplier();
  }

  skuInvalid() {
    return (
      this.status() === 'duplicate' ||
      (this.status() === 'invalid' && this.form.controls.sku.invalid)
    );
  }
  nameInvalid() {
    return (
      this.status() === 'invalid' &&
      (!this.form.controls.name.value.trim() || this.form.controls.name.invalid)
    );
  }

  async save() {
    if (this.busy()) return;
    const name = this.form.controls.name.value;
    if (this.form.invalid || blank(name)) {
      // Empty fields are marked and counted by the form already.
      this.status.set(
        onlyMissing(this.form, ...(blank(name) ? [name] : []))
          ? null
          : 'invalid',
      );
      (this.form.controls.sku.invalid
        ? this.sku()
        : this.name()
      )?.nativeElement.focus();
      return;
    }
    const commercial = this.commercialInput();
    if (typeof commercial === 'string') {
      this.status.set(commercial);
      return;
    }
    this.status.set('busy');
    this.busy.set(true);
    const context = this.api.scopedContext();
    let result = await this.api.register(this.form.getRawValue());
    if (context !== this.api.scopedContext()) {
      this.busy.set(false);
      return;
    }
    // Prices and supplier follow in the same save; if Master Data refuses
    // them the article stays and its page shows the facts to complete.
    if (commercial && !('error' in result)) {
      const saved = await setArticleCommercial(
        result.article,
        commercial,
        this.api.requestHeaders(),
        AbortSignal.timeout(15000),
      );
      if (saved.kind === 'saved')
        result = { ...result, article: saved.article };
    }
    this.busy.set(false);
    if (context !== this.api.scopedContext()) return;
    if ('error' in result) {
      this.status.set(result.error);
      if (result.error === 'duplicate') {
        // The fieldset unlocks on Angular's next render; focus it after that render.
        requestAnimationFrame(() => this.sku()?.nativeElement.focus());
      }
      return;
    }
    this.form.markAsPristine();
    this.commercial.markAsPristine();
    this.supplier.set(null);
    await this.router.navigate(['/products', result.article.id], {
      queryParams: recordScopeQuery(this.api.grant()),
      info: {
        registered: result.article,
        context,
      } satisfies RegistrationNotice,
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) event.preventDefault();
  }
}

export const confirmLeave: CanDeactivateFn<ProductRegistration> = (page) =>
  !page.busy() && (!page.dirty() || window.confirm(page.t()('discard')));

@Component({
  imports: [
    RecordTags,
    RequiredFields,
    ActionIcon,
    ActionGroup,
    NgTemplateOutlet,
    ArticleCommercialFacts,
    ArticleShelfStock,
    ArticleGallery,
    ArticlePicture,
    Term,
    Feedback,
    PageHeading,
    Section,
    RouterLink,
    ReactiveFormsModule,
    ArticleUnitRolesSection,
    ArticleAssignmentSection,
    ArticleManagement,
    BusinessDocuments,
    ArticleBom,
    ArticleFacts,
    ArticleHistory,
    PageTabs,
    ArticleVersions,
    DeliveredUnitWhereUsed,
  ],
  template: `
    <nabs-page-heading
      [title]="resultArticle()?.name ?? t()('details')"
      [subtitle]="headingSku()"
      [crumbs]="crumbs"
    >
      @if (resultArticle(); as record) {
        <nabs-action-group>
          @if (canRename() && !editing()) {
            <button type="button" class="primary" (click)="startRename(record)">
              <nabs-action-icon action="edit" />
              {{ t()('articleEdit') }}
            </button>
          }
          @if (bomScope(record.sku); as scope) {
            <ng-template #directory>
              <a
                class="button"
                [class.primary]="!canRename()"
                [routerLink]="bomExplorer"
                [queryParams]="{
                  tenant: scope.tenant,
                  organization: scope.organization,
                  sku: record.sku,
                }"
                ><nabs-action-icon action="open" />{{ t()('bomDirectory') }}</a
              >
            </ng-template>
            @if (canRename()) {
              <ng-template #secondary
                ><ng-container [ngTemplateOutlet]="directory"
              /></ng-template>
            } @else {
              <ng-container [ngTemplateOutlet]="directory" />
            }
            <ng-template #more>
              <a
                class="button"
                [routerLink]="[bomExplorer, 'where-used', record.sku]"
                [queryParams]="scope"
                ><nabs-action-icon action="search" />{{
                  t()('bomWhereUsed')
                }}</a
              >
            </ng-template>
          }
        </nabs-action-group>
      }
    </nabs-page-heading>
    <div #statusArea id="article-status" tabindex="-1">
      <nabs-feedback
        [tone]="tone()"
        [message]="status() === 'loaded' ? '' : t()(status())"
      />
      @if (status() === 'recordScopeSelect' && selectionLabel(); as label) {
        <p>{{ label }}</p>
      }
    </div>
    @if (resultArticle(); as record) {
      @let same = record.id.toLowerCase() === id().toLowerCase();
      @if (same) {
        <!-- The picture and the key figures head every view of the article. -->
        <div class="article-head">
          @if (headPicture(); as picture) {
            @if (picture.article === record.id) {
              <a
                class="article-head-picture"
                routerLink="."
                fragment="images"
                [queryParams]="tabQuery()"
                [attr.aria-label]="t()('pimGallery')"
                ><nabs-article-picture
                  size="header"
                  [articleId]="record.id"
                  [imageId]="picture.id"
                  [label]="record.name"
              /></a>
            }
          }
          <nabs-article-facts
            [articleId]="record.id"
            [sku]="record.sku"
            [revision]="record.revision"
          />
        </div>
      }
      <nabs-page-tabs
        id="article-tasks"
        [label]="t()('articleSections')"
        [route]="['/products', id()]"
        [queryParams]="tabQuery()"
        [sections]="sections()"
        [current]="section()"
      />
      <!-- Keep the strip in place even while a section is only a loading message. -->
      <div
        class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start max-[761px]:min-h-[calc(var(--shell-scroll-height)-var(--control)-2*var(--section-gap))]"
      >
        <!-- Overview: what a person needs to know and change about the
             article, as sections on one page. -->
        <div
          [id]="'article-' + 'overview'"
          class="article-overview"
          [hidden]="section() !== 'overview'"
        >
          <div class="article-main">
            <nabs-section [title]="t()('general')">
              <dl class="entity-details">
                <dt><nabs-term term="sku" /></dt>
                <dd>{{ record.sku }}</dd>
                <dt>{{ t()('name') }}</dt>
                <dd>{{ record.name }}</dd>
                <dt>{{ t()('tags') }}</dt>
                <dd>
                  <nabs-record-tags
                    kind="article"
                    [id]="record.id"
                    [tags]="record.tags ?? []"
                  />
                </dd>
                <!-- The version (v1.0) in the heading names the article; the
                     record's change counter is not shown (BOMs pin their own
                     revision codes). -->
              </dl>
              @if (canRename() && editing()) {
                <form
                  class="form-width"
                  (submit)="$event.preventDefault(); saveName(record)"
                >
                  <label for="article-rename">{{ t()('name') }}</label>
                  <input
                    id="article-rename"
                    #renameInput
                    [formControl]="name"
                    [readOnly]="renameBusy() || renameRequiresRead()"
                    required
                  />
                  <div class="actions">
                    @if (renameRequiresRead()) {
                      <button type="button" (click)="reloadRecord()">
                        <nabs-action-icon action="retry" />
                        {{ t()('retryArticle') }}
                      </button>
                    } @else {
                      <button
                        type="submit"
                        class="primary"
                        [disabled]="renameBusy()"
                      >
                        <nabs-action-icon action="save" />
                        {{ t()('save') }}
                      </button>
                      <button
                        type="button"
                        [disabled]="renameBusy()"
                        (click)="editing.set(false)"
                      >
                        <nabs-action-icon action="cancel" />
                        {{ t()('cancel') }}
                      </button>
                    }
                  </div>
                  @if (renameStatus(); as message) {
                    <nabs-feedback [message]="t()(message)" />
                  }
                </form>
              }
            </nabs-section>
            @if (canReadClassification() && same) {
              @for (article of [record]; track article.id) {
                <div [id]="'article-' + 'classification'">
                  <nabs-article-assignment [articleId]="article.id" />
                </div>
              }
            }
            @if (same) {
              <nabs-article-commercial
                [article]="record"
                (refreshedArticle)="acceptManagementReadback($event)"
                (kind)="articleKind.set({ article: record.id, kind: $event })"
              />
            }
            @if (identity.available()?.articleUnitRoles) {
              @for (article of [record]; track article.id) {
                <div [id]="'article-' + 'units'">
                  <nabs-article-unit-roles [articleId]="article.id" />
                </div>
              }
            }
            @if (canReadManagement() && same) {
              <div [id]="'article-' + 'management'">
                <nabs-article-management
                  [article]="record"
                  [open]="anchor() === 'management'"
                  (reloadArticle)="reloadRecord()"
                  (refreshedArticle)="acceptManagementReadback($event)"
                />
              </div>
            }
          </div>
          <div class="article-side">
            @if (canReadManagement() && same) {
              <div [id]="'article-' + 'images'">
                <nabs-article-gallery
                  class="block rounded-lg border bg-card px-4 py-(--section-gap) text-card-foreground"
                  [article]="record"
                  (primary)="
                    headPicture.set(
                      $event ? { article: record.id, id: $event } : null
                    )
                  "
                />
              </div>
            }
            @if (same) {
              <nabs-article-shelves [sku]="record.sku" />
            }
          </div>
        </div>
        @if (section() === 'bom' && same) {
          <div [id]="'article-' + 'bom'">
            @if (bomScope(record.sku)) {
              <nabs-article-bom [sku]="record.sku" />
            }
            @if (showUnits()) {
              <div [id]="'article-' + 'delivered'">
                <nabs-delivered-unit-where-used [articleId]="record.id" />
              </div>
            }
          </div>
        }
        @if (canReadDocuments() && same) {
          @for (article of [record]; track article.id) {
            <div
              [id]="'article-' + 'documents'"
              [hidden]="section() !== 'documents'"
            >
              <nabs-business-documents
                kind="article"
                [active]="section() === 'documents'"
                [entityId]="article.id"
                [scope]="api.grant()"
                [files]="true"
              />
            </div>
          }
        }
        @if (
          canReadManagement() &&
          (section() === 'history' || versionEditor()?.hasOpenEdit()) &&
          same
        ) {
          <div
            [id]="'article-' + 'history'"
            class="article-history"
            [hidden]="section() !== 'history'"
          >
            <nabs-article-versions
              [articleId]="record.id"
              [active]="section() === 'history'"
              [sku]="record.sku"
              (released)="acceptVersion($event)"
            />
            @if (section() === 'history') {
              <nabs-article-history [articleId]="record.id" />
            }
          </div>
        }
      </div>
    } @else if (tone() === 'error') {
      <div class="actions">
        @if (
          status() === 'unavailable' || status() === 'articleContextChanged'
        ) {
          <button type="button" (click)="retry()">
            <nabs-action-icon action="retry" />
            {{ t()('retryArticle') }}
          </button>
        }
        @if (
          (loopback || identity.available()) &&
          (status() === 'tokenMissing' || (loopback && status() === 'denied'))
        ) {
          <a
            class="button"
            routerLink="/local-access"
            [queryParams]="accessQuery()"
            ><nabs-action-icon action="login" />{{
              t()(loopback ? 'access' : 'workspaceAccess')
            }}</a
          >
        } @else {
          <a class="button" routerLink="/products"
            ><nabs-action-icon action="back" />{{ t()('backToProducts') }}</a
          >
        }
      </div>
    }
  `,
  styles: `
    .article-head {
      display: flex;
      align-items: stretch;
      gap: var(--content-gap);
      min-inline-size: 0;
    }
    .article-head > nabs-article-facts {
      flex: 1 1 auto;
      min-inline-size: 0;
    }
    .article-head-picture {
      display: flex;
      flex: none;
      border-radius: var(--radius-md, 6px);
    }
    .article-head-picture:has(> [hidden]) {
      display: none;
    }
    .article-overview:not([hidden]) {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--content-gap);
      align-items: start;
    }
    .article-main,
    .article-side {
      display: grid;
      gap: var(--content-gap);
      min-inline-size: 0;
    }
    .article-history:not([hidden]) {
      display: grid;
      gap: var(--content-gap);
    }
    @media (min-width: 1180px) {
      .article-overview:not([hidden]) {
        grid-template-columns: minmax(0, 1fr) minmax(18rem, 22rem);
      }
    }
    @media (max-width: 640px) {
      .article-head {
        flex-direction: column;
      }
    }
  `,
})
export class ProductDetail {
  protected readonly bomExplorer = bomExplorerRoute;
  /** The gallery's primary image, kept while other tabs are open. */
  protected readonly headPicture = signal<{
    article: string;
    id: string;
  } | null>(null);
  readonly loopback = isLoopback();
  readonly identity = inject(BrowserIdentity);
  private readonly prefs = inject(Preferences);
  readonly t = this.prefs.t;
  readonly crumbs = productsCrumb;
  readonly status = signal<Message>('busy');
  readonly resultArticle = signal<Article | null>(null);
  readonly tone = signal<'neutral' | 'success' | 'error'>('neutral');
  readonly statusArea =
    viewChild.required<ElementRef<HTMLDivElement>>('statusArea');
  protected readonly api = inject(ArticleApi);
  protected bomScope(sku: string) {
    return validSku(sku) &&
      this.api.canPlan() &&
      this.api.freshCredential() &&
      !this.accessError()
      ? recordScopeQuery(this.api.grant())
      : undefined;
  }
  protected readonly canRename = this.api.canRenameArticles;
  protected readonly editing = signal(false);
  protected readonly name = new FormControl('', { nonNullable: true });
  protected readonly renameBusy = signal(false);
  protected readonly renameRequiresRead = signal(false);
  protected readonly renameStatus = signal<Message | null>(null);
  private readonly renameInput =
    viewChild<ElementRef<HTMLInputElement>>('renameInput');
  private destroyed = false;
  protected readonly canReadClassification = this.api.canReadClassification;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.paramMap, {
    requireSync: true,
  });
  private readonly query = toSignal(this.route.queryParamMap, {
    requireSync: true,
  });
  protected readonly id = computed(() => this.params().get('id') ?? '');
  private readonly scope = computed(() => recordLinkScope(this.query()), {
    // Selecting another view within the same scoped Article is not a scope change.
    equal: (previous, next) =>
      previous === next ||
      (!!previous &&
        !!next &&
        previous !== 'invalid' &&
        next !== 'invalid' &&
        previous.tenant_id === next.tenant_id &&
        previous.organization_id === next.organization_id),
  });
  protected readonly selectionLabel = computed(() => {
    const scope = this.scope();
    return scope && scope !== 'invalid' ? this.api.scopeLabel(scope) : null;
  });
  readonly accessQuery = computed(() => ({
    returnTo: recordReturnTarget(
      this.router.lastSuccessfulNavigation()?.finalUrl?.toString(),
    ),
  }));
  private readonly accessError = computed((): Message | null => {
    if (!isArticleId(this.id())) return 'invalidId';
    if (!this.api.freshCredential()) return 'tokenMissing';
    const scope = this.scope();
    const selected = this.api.grant();
    if (scope)
      return recordScopeStatus(
        scope,
        selected,
        this.api.grants(),
        'master-data.article.read',
      );
    return this.api.canSearchArticles() ||
      (!selected && this.api.usingManualCredential())
      ? null
      : 'denied';
  });
  // `NM-PLATE-12 · v1.1`: the article number with its current version.
  protected readonly headingSku = computed(() => {
    const record = this.resultArticle();
    if (!record) return undefined;
    const version = record.currentVersion?.label;
    return version ? `${record.sku} · ${version}` : record.sku;
  });
  protected readonly versionEditor = viewChild(ArticleVersions);
  protected readonly canReadManagement = computed(
    () => this.api.canSearchArticles() && !this.accessError(),
  );
  protected readonly canReadDocuments = computed(
    () =>
      this.canReadManagement() &&
      !!this.api.grant()?.permissions.includes(documentReadGrant),
  );
  protected readonly canFindUnits = computed(() =>
    canFindDeliveredUnits(this.api.grant()?.permissions),
  );
  protected readonly articleKind = signal<{
    article: string;
    kind: ArticleKind | null;
  } | null>(null);
  // Trading goods and services are never built into delivered machines.
  protected readonly showUnits = computed(() => {
    const known = this.articleKind();
    const trade =
      known?.article === this.resultArticle()?.id &&
      (known?.kind === 'goods' || known?.kind === 'service');
    return this.canFindUnits() && !trade;
  });
  private readonly fragment = toSignal(this.route.fragment, {
    requireSync: true,
  });
  // Four views at most (one record's tabs): the overview with every fact
  // and edit, the structure, the files and the past.
  protected readonly sections = computed(() => {
    const t = this.t();
    const bom = !!this.bomScope(this.resultArticle()?.sku ?? '');
    const all: {
      fragment: string;
      label: string;
      shown: boolean;
    }[] = [
      { fragment: 'overview', label: t('articleOverview'), shown: true },
      {
        fragment: 'bom',
        label: t(bom ? 'articleBomTab' : 'unitWhereUsedTab'),
        shown: bom || this.showUnits(),
      },
      {
        fragment: 'documents',
        label: t('articleFilesTab'),
        shown: this.canReadDocuments(),
      },
      {
        fragment: 'history',
        label: t('articleVersionsHistoryTab'),
        shown: this.canReadManagement(),
      },
    ];
    return all.filter((section) => section.shown);
  });
  // Sections stay bookmarkable by fragment, as text tabs of one record.
  protected readonly tabQuery = computed(() => {
    const query = this.query();
    return Object.fromEntries(query.keys.map((key) => [key, query.get(key)]));
  });
  /** The anchor within the overview that an older link or the picture names. */
  protected readonly anchor = computed(() => {
    const fragment =
      this.fragment() ??
      (this.query().has('assignment') ? 'classification' : null);
    return fragment && overviewAnchors.includes(fragment) ? fragment : null;
  });
  protected readonly section = computed(() => {
    // Document bookmarks (#document-<id>) open inside the documents tab;
    // links to the former views open the view that holds them now.
    const raw = documentFragment(this.fragment())
      ? 'documents'
      : this.fragment();
    const fragment =
      raw === 'delivered' ? 'bom' : raw === 'versions' ? 'history' : raw;
    return this.sections().some((section) => section.fragment === fragment)
      ? (fragment as string)
      : 'overview';
  });
  private active?: AbortController;

  constructor() {
    // A link to a former tab (#classification, #units, #management) or the
    // picture (#images) scrolls to its section of the overview.
    afterRenderEffect(() => {
      const anchor = this.anchor();
      if (!anchor || !this.resultArticle()) return;
      document
        .getElementById(`article-${anchor}`)
        ?.scrollIntoView({ block: 'start' });
    });
    inject(DocumentTitle).record(() => this.resultArticle()?.sku);
    inject(WorkspaceRecords).watch(() => {
      const article = this.resultArticle();
      return article &&
        !this.accessError() &&
        article.id.toLowerCase() === this.id().toLowerCase()
        ? {
            area: 'articleCatalog',
            route: ['/products', article.id],
            label: `${article.sku} · ${article.name}`,
          }
        : null;
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.active?.abort();
    });
    let registration = this.router.currentNavigation()?.extras.info as
      RegistrationNotice | undefined;
    let previous:
      | { id: string; context: ReturnType<ArticleApi['scopedContext']> }
      | undefined;
    effect(() => {
      const id = this.id();
      const scope = this.scope();
      const context = this.api.scopedContext();
      const error = this.accessError();
      const changed = previous?.id === id && previous.context !== context;
      previous = { id, context };
      this.active?.abort();
      this.editing.set(false);
      this.renameRequiresRead.set(false);
      this.renameStatus.set(null);
      this.name.reset();
      this.resultArticle.set(null);
      const saved = registration;
      registration = undefined;
      if (
        saved?.registered?.id === id &&
        saved.context === context &&
        this.api.freshCredential()
      )
        this.show({ article: saved.registered }, 'saved');
      else if (error || (!scope && changed))
        this.show({ error: error ?? 'articleContextChanged' }, 'loaded');
      else untracked(() => void this.fetch(id));
    });
  }

  protected startRename(record: Article) {
    if (!this.canRename() || this.accessError() || this.renameBusy()) return;
    this.name.setValue(record.name);
    this.renameStatus.set(null);
    this.editing.set(true);
    requestAnimationFrame(() => this.renameInput()?.nativeElement.focus());
  }

  protected reloadRecord() {
    this.editing.set(false);
    this.renameRequiresRead.set(false);
    this.statusArea().nativeElement.focus();
    void this.fetch(this.id());
  }

  // A release changes only the current version, not the article revision.
  protected acceptVersion(version: { id: string; label: string }) {
    this.resultArticle.update(
      (article) => article && { ...article, currentVersion: version },
    );
  }

  protected acceptManagementReadback(article: Article) {
    const current = this.resultArticle();
    if (this.accessError() || current?.id !== article.id) return;
    this.editing.set(false);
    this.renameRequiresRead.set(false);
    this.renameStatus.set(null);
    this.show({ article }, 'loaded');
  }

  protected async saveName(record: Article) {
    if (
      !this.editing() ||
      this.renameBusy() ||
      this.renameRequiresRead() ||
      !this.canRename() ||
      this.accessError() ||
      this.resultArticle() !== record
    )
      return;
    const name = this.name.value;
    if (name === record.name) {
      this.editing.set(false);
      return;
    }
    if (!name.trim() || Array.from(name).length > 120 || /\p{Cc}/u.test(name)) {
      this.renameStatus.set(blank(name) ? null : 'articleRenameInvalid');
      this.renameInput()?.nativeElement.focus();
      return;
    }
    const context = this.api.scopedContext();
    const current = () =>
      !this.destroyed &&
      context === this.api.scopedContext() &&
      this.api.credentialStillCurrent() &&
      !this.accessError() &&
      this.resultArticle() === record;
    this.renameBusy.set(true);
    this.renameStatus.set('busy');
    try {
      const saved = await this.api.rename(record, name);
      if (!current()) return;
      if ('error' in saved && saved.error !== 'unavailable') {
        this.renameStatus.set(saved.error);
        this.renameRequiresRead.set(saved.error !== 'invalid');
        return;
      }
      const readback = await this.api.get(record.id);
      if (!current()) return;
      if (
        'article' in readback &&
        readback.article.sku === record.sku &&
        readback.article.revision === record.revision + 1 &&
        readback.article.name === name
      ) {
        this.editing.set(false);
        this.statusArea().nativeElement.focus();
        this.show(readback, 'articleRenamed');
      } else {
        this.renameStatus.set('articleRenameUnverified');
        this.renameRequiresRead.set(true);
      }
    } finally {
      this.renameBusy.set(false);
    }
  }

  retry() {
    if (
      this.status() !== 'unavailable' &&
      this.status() !== 'articleContextChanged'
    )
      return;
    this.statusArea().nativeElement.focus();
    void this.fetch(this.id());
  }

  private async fetch(id: string) {
    const error = this.accessError();
    if (error) {
      this.show({ error }, 'loaded');
      return;
    }
    const context = this.api.scopedContext();
    const controller = new AbortController();
    this.active = controller;
    this.resultArticle.set(null);
    this.tone.set('neutral');
    this.status.set('busy');
    const result = await this.api.get(id, controller.signal);
    if (
      !controller.signal.aborted &&
      this.api.scopedContext() === context &&
      this.api.credentialStillCurrent() &&
      this.id() === id &&
      !this.accessError()
    )
      this.show(result, 'loaded');
  }

  private show(result: Result, success: 'saved' | 'loaded' | 'articleRenamed') {
    if ('error' in result) {
      this.tone.set('error');
      this.status.set(result.error);
    } else {
      this.resultArticle.set(result.article);
      this.tone.set('success');
      this.status.set(success);
    }
  }
}
