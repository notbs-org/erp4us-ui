import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { ActionIcon } from './action-icon';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
  type OnInit,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ArticleApi } from './article-api';
import {
  ArticleUnitRolesApi,
  isPositiveUnitDecimal,
  matchesUnitRoleChange,
  type ArticleUnitRoles,
  type ReviseArticleUnitRoles,
} from './article-unit-roles-api';
import { UnitCatalog } from './units-api';
import { BusinessReferenceSelect } from './business-reference-select';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback, Section } from './ui';
import { shownAmount, typedDecimal } from './typed-number';
import { UnitPipe } from './unit-pipe';

type RolesState =
  | { kind: 'ready'; value: ArticleUnitRoles }
  | { kind: 'loading' | 'missing' | 'denied' | 'unavailable' | 'refresh' };

/** The units as the form holds them, in Master Data's notation. */
interface ChosenUnits {
  stock: { unit: string; increment?: string };
  purchase?: { unit: string; increment?: string; stock_per_unit: string };
  sales?: { unit: string; increment?: string; stock_per_unit: string };
}

/** "0.125" has three decimal places. */
const places = (value = '') => value.split('.')[1]?.length ?? 0;
const field = () => new FormControl('', { nonNullable: true });

@Component({
  selector: 'nabs-article-unit-roles',
  imports: [
    HlmLabel,
    HlmInput,
    HlmButton,
    UnitPipe,
    HlmInputGroupImports,
    HlmCheckbox,
    ActionIcon,
    Feedback,
    Section,
    ReactiveFormsModule,
    BusinessReferenceSelect,
  ],
  templateUrl: './article-unit-roles.html',
  styles: `
    nabs-business-reference-select {
      display: block;
    }
    select,
    input {
      max-inline-size: 100%;
    }
    input[type='checkbox'] {
      inline-size: auto;
      min-block-size: auto;
    }
    fieldset,
    .actions {
      margin-block: var(--space-3);
    }
  `,
})
export class ArticleUnitRolesSection implements OnInit {
  readonly articleId = input.required<string>();
  readonly api = inject(ArticleUnitRolesApi);
  private readonly session = inject(ArticleApi);
  private readonly prefs = inject(Preferences);
  readonly t = this.prefs.t;
  private readonly context = this.session.scopedContext();
  readonly inContext = computed(
    () =>
      this.session.scopedContext() === this.context &&
      this.session.freshCredential(),
  );
  private readonly lifetime = new AbortController();
  private draft?: AbortController;
  private uncertainCommand?: ReviseArticleUnitRoles;
  private readonly statusArea =
    viewChild.required<ElementRef<HTMLElement>>('statusArea');
  private readonly editorHeading =
    viewChild<ElementRef<HTMLElement>>('editorHeading');
  private readonly editButton =
    viewChild<ElementRef<HTMLButtonElement>>('editButton');

  readonly state = signal<RolesState>({ kind: 'loading' });
  readonly roles = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? state.value : null;
  });
  readonly editing = signal(false);
  readonly saving = signal(false);
  readonly notice = signal<Message | null>(null);
  readonly units = inject(UnitCatalog);
  /** The units of the company, then any other this article already uses. */
  readonly unitOptions = computed(() => {
    const listed = (this.units.units() ?? []).map(({ code, name }) => ({
      id: code,
      code,
      ...(name !== code && { name }),
    }));
    const roles = this.roles();
    const used = roles
      ? [roles.stock.unit, roles.purchase.unit, roles.sales.unit]
      : [];
    return [
      ...listed,
      ...[...new Set(used)]
        .filter((code) => !listed.some((unit) => unit.code === code))
        .map((code) => ({ id: code, code })),
    ];
  });
  private readonly trades = ['purchase', 'sales'] as const;
  readonly form = new FormGroup({
    stockUnit: field(),
    stockIncrement: field(),
    purchaseOther: new FormControl(false, { nonNullable: true }),
    purchase: field(),
    purchaseIncrement: field(),
    purchaseFactor: field(),
    salesOther: new FormControl(false, { nonNullable: true }),
    sales: field(),
    salesIncrement: field(),
    salesFactor: field(),
  });
  private readonly stockUnit = toSignal(
    this.form.controls.stockUnit.valueChanges,
    { initialValue: '' },
  );
  readonly otherUnits = computed(() =>
    this.unitOptions().filter(({ code }) => code !== this.stockUnit()),
  );

  readonly canEdit = computed(() => {
    const { kind } = this.state();
    return (
      (kind === 'missing' || kind === 'ready') &&
      this.api.allowed('read') &&
      this.api.allowed('write') &&
      this.inContext()
    );
  });
  readonly status = computed<Message | null>(() => {
    if (!this.inContext() || !this.api.allowed('read'))
      return 'unitRolesDenied';
    const messages = {
      loading: 'unitRolesLoading',
      missing: 'unitRolesMissing',
      denied: 'unitRolesDenied',
      unavailable: 'unitRolesUnavailable',
      ready: null,
      refresh: null,
    } as const;
    return this.notice() ?? messages[this.state().kind];
  });
  readonly statusTone = computed(() => {
    switch (this.status()) {
      case 'unitRolesSaved':
      case 'unitRolesReadbackMatches':
        return 'success';
      case 'unitRolesLoading':
      case 'unitRolesSaving':
      case 'unitRolesMissing':
      case null:
        return 'neutral';
      default:
        return 'error';
    }
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.lifetime.abort();
      this.draft?.abort();
    });
  }

  ngOnInit() {
    void this.load();
  }

  async load(focus = false) {
    if (!this.current()) return;
    if (focus) this.statusArea().nativeElement.focus();
    this.notice.set(null);
    this.state.set({ kind: 'loading' });
    const result = await this.api.read(this.articleId(), this.lifetime.signal);
    if (!this.current()) return;
    switch (result.kind) {
      case 'ready':
        this.state.set(result);
        if (this.uncertainCommand) {
          this.notice.set(
            matchesUnitRoleChange(result.value, this.uncertainCommand)
              ? 'unitRolesReadbackMatches'
              : 'unitRolesReadbackDiffers',
          );
          this.uncertainCommand = undefined;
        }
        break;
      case 'missing':
        if (this.uncertainCommand) {
          this.notice.set('unitRolesReadbackMissing');
          this.uncertainCommand = undefined;
        }
        this.state.set({ kind: result.kind });
        break;
      case 'denied':
        this.state.set({ kind: result.kind });
        break;
      default:
        this.state.set({ kind: 'unavailable' });
    }
  }

  edit() {
    if (!this.canEdit() || !this.current() || this.editing()) return;
    const roles = this.roles();
    const other = (trade: 'purchase' | 'sales') => {
      const unit = roles?.[trade];
      const differs = !!unit && unit.unit !== roles?.stock.unit;
      return {
        differs,
        unit: differs ? unit.unit : '',
        increment: differs ? this.decimal(unit.increment) : '',
        factor: differs ? this.decimal(unit.stock_per_unit) : '',
      };
    };
    const purchase = other('purchase');
    const sales = other('sales');
    this.notice.set(null);
    this.form.reset({
      stockUnit: roles?.stock.unit ?? '',
      stockIncrement: this.decimal(roles?.stock.increment ?? ''),
      purchaseOther: purchase.differs,
      purchase: purchase.unit,
      purchaseIncrement: purchase.increment,
      purchaseFactor: purchase.factor,
      salesOther: sales.differs,
      sales: sales.unit,
      salesIncrement: sales.increment,
      salesFactor: sales.factor,
    });
    // Without the permission only a packaging Master Data has can be used.
    const { purchase: unit, purchaseFactor } = this.form.controls;
    for (const control of [unit, purchaseFactor])
      if (this.api.allowed('savePack')) control.enable();
      else control.disable();
    this.editing.set(true);
    this.draft = new AbortController();
    if (!purchase.differs) void this.suggestPack();
    requestAnimationFrame(() => this.editorHeading()?.nativeElement.focus());
  }

  cancel() {
    if (this.saving()) return;
    this.closeEditor();
    this.notice.set(null);
    requestAnimationFrame(() => this.editButton()?.nativeElement.focus());
  }

  /** The packaging Master Data already knows for this article. */
  private async suggestPack() {
    const signal = this.draft?.signal;
    if (!signal || !this.api.allowed('pack')) return;
    const pack = await this.api.pack(this.articleId(), signal);
    const { purchase, purchaseFactor } = this.form.controls;
    if (!this.current(signal) || pack.kind !== 'ready' || purchase.dirty)
      return;
    purchase.setValue(pack.value.purchase_unit);
    purchaseFactor.setValue(this.decimal(pack.value.stock_per_purchase.value));
  }

  /** Without the permission to record a packaging and without a recorded one
   * there is nothing to choose for purchasing. */
  protected shownTrades() {
    return this.api.allowed('savePack') || this.form.controls.purchase.value
      ? this.trades
      : (['sales'] as const);
  }

  protected otherUnit(trade: 'purchase' | 'sales') {
    return this.form.controls[`${trade}Other`].value;
  }

  async save() {
    const signal = this.draft?.signal;
    if (!signal || !this.current(signal) || !this.canEdit() || this.saving())
      return;
    const chosen = this.chosen();
    this.statusArea().nativeElement.focus();
    if (!chosen) {
      this.notice.set('unitRolesInvalid');
      return;
    }
    this.saving.set(true);
    this.notice.set('unitRolesSaving');
    const pack = await this.packRevision(chosen, signal);
    if (!this.current(signal)) return;
    if (pack.kind !== 'ready') {
      this.saving.set(false);
      this.notice.set(
        pack.kind === 'invalid'
          ? 'unitRolesRejected'
          : pack.kind === 'denied'
            ? 'unitRolesWriteDenied'
            : 'unitRolesNotSaved',
      );
      return;
    }
    const { stock, purchase, sales } = chosen;
    const command: ReviseArticleUnitRoles = {
      expected_revision: this.roles()?.revision ?? 0,
      stock,
      ...(purchase && {
        purchase: {
          pack_rule_revision: pack.value,
          ...(purchase.increment && { increment: purchase.increment }),
        },
      }),
      ...(sales && { sales }),
    };
    const result = await this.api.save(this.articleId(), command, signal);
    if (!this.current(signal)) return;
    this.saving.set(false);
    if (result.kind === 'invalid') {
      this.notice.set('unitRolesRejected');
      return;
    }
    this.closeEditor();
    if (result.kind === 'ready') {
      this.state.set(result);
      this.notice.set('unitRolesSaved');
    } else {
      this.state.set({ kind: 'refresh' });
      if (result.kind === 'unavailable') this.uncertainCommand = command;
      this.notice.set(
        result.kind === 'conflict'
          ? 'unitRolesConflict'
          : result.kind === 'denied'
            ? 'unitRolesWriteDenied'
            : 'unitRolesUncertain',
      );
    }
  }

  decimal(value: string) {
    return shownAmount(value, this.prefs.german());
  }

  /** Master Data keeps a packaging on its own; a new one is recorded first. */
  private async packRevision(
    { stock, purchase }: ChosenUnits,
    signal: AbortSignal,
  ): Promise<
    | { kind: 'ready'; value: number }
    | { kind: 'missing' | 'denied' | 'unavailable' | 'conflict' | 'invalid' }
  > {
    if (!purchase) return { kind: 'ready', value: 0 };
    const roles = this.roles();
    const pin = roles?.purchase_pack_rule;
    if (
      pin &&
      roles.stock.unit === stock.unit &&
      roles.purchase.unit === purchase.unit &&
      roles.purchase.stock_per_unit === purchase.stock_per_unit &&
      roles.purchase.increment === (purchase.increment ?? '1')
    )
      return { kind: 'ready', value: pin.revision };
    const pack = await this.api.pack(this.articleId(), signal);
    if (pack.kind !== 'ready' && pack.kind !== 'missing') return pack;
    const known = pack.kind === 'ready' ? pack.value : undefined;
    if (
      known?.purchase_unit === purchase.unit &&
      known.stock_per_purchase.unit === stock.unit &&
      known.stock_per_purchase.value === purchase.stock_per_unit &&
      known.purchase_scale >= places(purchase.increment)
    )
      return { kind: 'ready', value: known.revision };
    const saved = await this.api.savePack(
      this.articleId(),
      {
        expected_revision: known?.revision ?? 0,
        purchase_unit: purchase.unit,
        purchase_scale: places(purchase.increment),
        stock_per_purchase: {
          unit: stock.unit,
          value: purchase.stock_per_unit,
        },
        stock_scale: Math.max(
          places(stock.increment),
          places(purchase.stock_per_unit),
        ),
      },
      signal,
    );
    return saved.kind === 'ready'
      ? { kind: 'ready', value: saved.value.revision }
      : saved;
  }

  /** What the form says; null while something is missing or not a number. */
  private chosen(): ChosenUnits | null {
    const form = this.form.getRawValue();
    const increment = this.optionalDecimal(form.stockIncrement);
    if (!this.hasUnit(form.stockUnit) || increment === null) return null;
    const chosen: ChosenUnits = {
      stock: { unit: form.stockUnit, ...(increment && { increment }) },
    };
    for (const trade of this.trades) {
      if (!form[`${trade}Other`]) continue;
      const unit = form[trade];
      const factor = this.parseDecimal(form[`${trade}Factor`]);
      const step = this.optionalDecimal(form[`${trade}Increment`]);
      if (
        !this.hasUnit(unit) ||
        unit === form.stockUnit ||
        !factor ||
        step === null
      )
        return null;
      chosen[trade] = {
        unit,
        ...(step && { increment: step }),
        stock_per_unit: factor,
      };
    }
    return chosen;
  }

  /** Empty is `undefined`: Master Data then uses 1. */
  private optionalDecimal(raw: string): string | null | undefined {
    return raw.trim() ? this.parseDecimal(raw) : undefined;
  }

  private parseDecimal(raw: string): string | null {
    const value = typedDecimal(raw, this.prefs.german(), 6);
    return value !== null && isPositiveUnitDecimal(value) ? value : null;
  }

  private hasUnit(code: string) {
    return this.unitOptions().some((unit) => unit.code === code);
  }

  private current(signal = this.lifetime.signal) {
    return (
      !signal.aborted &&
      this.inContext() &&
      this.session.credentialStillCurrent()
    );
  }

  private closeEditor() {
    this.draft?.abort();
    this.draft = undefined;
    this.editing.set(false);
  }
}
