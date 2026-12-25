import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormRecord,
  ReactiveFormsModule,
} from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import { countryChoices } from './countries';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { refusalText, type Refusal } from './refusal';
import { RequiredFields } from './required-fields';
import type { SalesOrder } from './sales-api';
import {
  amendSalesOrder,
  type OrderAmendment,
} from './sales-order-command-api';
import { canonicalPercent, canonicalUnitPrice } from './sales-quotation-api';
import { shownAmount, shownDecimal } from './typed-number';
import { Feedback } from './ui';
import { Values } from './values';

const failures = {
  denied: 'salesOrderCommandDenied',
  missing: 'salesOrderMissing',
  stale: 'salesOrderCommandStale',
  refused: 'salesOrderCommandInvalid',
  invalid: 'salesOrderCommandInvalid',
  unavailable: 'salesOrderCommandUnknown',
} as const satisfies Record<string, Message>;
const text = () => new FormControl('', { nonNullable: true });

type Line = Omit<SalesOrder['lines'][number], 'id'> & { id?: string };
type DetailsOrder = Omit<
  SalesOrder,
  'revision' | 'customer' | 'lines' | 'line'
> & {
  revision?: number;
  lines: readonly Line[];
};

/** Corrects what an order says, also after shipping: the customer's order
 * number, the place of delivery and prices no invoice bills yet. Quantities
 * and dates change with "Change order". */
@Component({
  selector: 'nabs-sales-order-details',
  imports: [
    ActionIcon,
    Feedback,
    HlmButtonImports,
    HlmDialogImports,
    HlmInputImports,
    HlmLabelImports,
    HlmNativeSelectImports,
    ReactiveFormsModule,
    RequiredFields,
  ],
  template: `
    <hlm-dialog>
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>{{ t()('orderDetailsEdit') }}</h2>
          <p hlmDialogDescription>{{ t()('orderDetailsHelp') }}</p>
        </hlm-dialog-header>
        <form
          id="sales-order-details-form"
          class="grid gap-4"
          (submit)="$event.preventDefault(); save()"
        >
          <div class="grid gap-1.5">
            <label hlmLabel for="order-details-reference">{{
              t()('customerReference')
            }}</label>
            <input
              hlmInput
              id="order-details-reference"
              autocomplete="off"
              maxlength="60"
              [formControl]="reference"
            />
          </div>
          <fieldset
            class="m-0 grid min-w-0 gap-3 border-0 p-0"
            [formGroup]="place"
          >
            <legend class="mb-2 p-0 font-semibold">
              {{ t()('orderDeliveryPlace') }}
            </legend>
            <div class="grid gap-1.5">
              <label hlmLabel for="order-details-name">{{
                t()('orderDeliveryName')
              }}</label>
              <input
                hlmInput
                id="order-details-name"
                formControlName="name"
                autocomplete="off"
                maxlength="120"
                aria-describedby="order-details-name-hint"
              />
              <small
                id="order-details-name-hint"
                class="text-muted-foreground"
                >{{ t()('orderDeliveryNameHint') }}</small
              >
            </div>
            <div class="grid gap-1.5">
              <label hlmLabel for="order-details-street">{{
                t()('partnerStreet')
              }}</label>
              <input
                hlmInput
                id="order-details-street"
                formControlName="street"
                autocomplete="off"
                maxlength="120"
                [required]="!!order().deliveryPlace"
              />
            </div>
            <div class="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
              <div class="grid gap-1.5">
                <label hlmLabel for="order-details-postal-code">{{
                  t()('companyProfilePostalCode')
                }}</label>
                <input
                  hlmInput
                  id="order-details-postal-code"
                  formControlName="postal_code"
                  autocomplete="off"
                  maxlength="120"
                  [required]="!!order().deliveryPlace"
                />
              </div>
              <div class="grid gap-1.5">
                <label hlmLabel for="order-details-city">{{
                  t()('companyProfileCity')
                }}</label>
                <input
                  hlmInput
                  id="order-details-city"
                  formControlName="city"
                  autocomplete="off"
                  maxlength="120"
                  [required]="!!order().deliveryPlace"
                />
              </div>
            </div>
            <div class="grid gap-1.5">
              <label hlmLabel for="order-details-country">{{
                t()('companyProfileCountry')
              }}</label>
              <hlm-native-select
                selectId="order-details-country"
                class="min-w-0 max-w-full"
                formControlName="country"
              >
                @for (option of countries(); track option.code) {
                  <option hlmNativeSelectOption [value]="option.code">
                    {{ option.name }}
                  </option>
                }
              </hlm-native-select>
            </div>
          </fieldset>
          <fieldset class="m-0 grid min-w-0 gap-3 border-0 p-0">
            <legend class="mb-2 p-0 font-semibold">
              {{ format().priceLabel('orderPrices', order().pricesIncludeVat) }}
            </legend>
            @if (billed().size) {
              <p class="m-0 text-sm text-muted-foreground">
                {{ t()('orderPricesBilled') }}
              </p>
            }
            @for (line of lines(); track line.id) {
              @let field = prices.controls[line.id];
              @let name = line.name ?? line.sku;
              <div
                class="grid grid-cols-[minmax(0,1fr)_7rem] items-end gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_9rem_7rem]"
                role="group"
                [attr.aria-label]="name"
              >
                <span
                  class="col-span-full min-w-0 self-center [overflow-wrap:anywhere] sm:col-span-1"
                  >{{ name }}
                  <span class="block text-sm text-muted-foreground">{{
                    format().quantity(line.pieces, line.unit)
                  }}</span></span
                >
                <div class="grid gap-1.5">
                  <label hlmLabel [for]="'order-price-' + line.id">{{
                    priceUnit(line)
                  }}</label>
                  <input
                    hlmInput
                    [id]="'order-price-' + line.id"
                    inputmode="decimal"
                    autocomplete="off"
                    maxlength="20"
                    [formControl]="field.controls.price"
                  />
                </div>
                <div class="grid gap-1.5">
                  <label hlmLabel [for]="'order-discount-' + line.id"
                    >{{ t()('quotationLineDiscount') }} %</label
                  >
                  <input
                    hlmInput
                    [id]="'order-discount-' + line.id"
                    inputmode="decimal"
                    autocomplete="off"
                    maxlength="6"
                    [formControl]="field.controls.discount"
                  />
                </div>
              </div>
            }
          </fieldset>
          <nabs-feedback
            [tone]="busy() ? 'neutral' : 'error'"
            [message]="notice()"
          />
          @if (stale()) {
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="w-fit"
              (click)="ctx.close(); saved.emit()"
            >
              <nabs-action-icon action="retry" />
              {{ t()('salesRetryOrder') }}
            </button>
          }
        </form>
        <hlm-dialog-footer>
          <button
            hlmBtn
            type="button"
            variant="outline"
            [disabled]="busy()"
            (click)="ctx.close()"
          >
            <nabs-action-icon action="cancel" />
            {{ t()('cancel') }}
          </button>
          <button
            hlmBtn
            type="submit"
            form="sales-order-details-form"
            [disabled]="busy()"
          >
            <nabs-action-icon action="save" />
            {{ t()('orderDetailsSave') }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class SalesOrderDetails {
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly format = inject(Values).format;
  private readonly dialog = viewChild.required(HlmDialog);
  readonly order = input.required<DetailsOrder>();
  /** The order was corrected or is stale: read it again. */
  readonly saved = output();
  protected readonly lines = computed(() =>
    this.order().lines.flatMap((line) =>
      line.id ? [{ ...line, id: line.id }] : [],
    ),
  );
  /** Lines a valid invoice bills, by a delivery note or as a service. */
  protected readonly billed = computed(() => {
    const { billedShipmentIds, billedServiceIds, fulfillment } = this.order();
    return new Set([
      ...billedServiceIds,
      ...(fulfillment?.shipments ?? [])
        .filter(({ id }) => billedShipmentIds.includes(id.toLowerCase()))
        .flatMap(({ lines }) =>
          lines.map(({ lineId }) => lineId.toLowerCase()),
        ),
    ]);
  });
  protected readonly countries = computed(() =>
    countryChoices(
      this.preferences.locale(),
      this.order().deliveryPlace?.country ?? 'DE',
    ),
  );
  protected readonly reference = text();
  protected readonly place = new FormGroup({
    name: text(),
    street: text(),
    postal_code: text(),
    city: text(),
    country: text(),
  });
  protected readonly prices = new FormRecord<
    FormGroup<Record<'price' | 'discount', FormControl<string>>>
  >({});
  protected readonly busy = signal(false);
  private readonly failure = signal<{
    key: Message;
    refusal?: Refusal | null;
  } | null>(null);
  protected readonly stale = computed(
    () => this.failure()?.key === 'salesOrderCommandStale',
  );
  protected readonly notice = computed(() => {
    const failure = this.failure();
    return failure
      ? (refusalText(this.t(), failure.refusal) ?? this.t()(failure.key))
      : '';
  });
  // Reused for a retry of the same correction.
  private command: { key: string; id: string } | null = null;

  /** `Price (EUR)`, or per 100 pieces where the price is not for one. */
  protected priceUnit({ price_per: per, unit }: Line) {
    return this.t()('orderPriceIn').replace(
      '{unit}',
      per === '1' && unit === 'EA'
        ? 'EUR'
        : `EUR / ${this.format().quantity(per, unit)}`,
    );
  }

  open() {
    const { customerReference, deliveryPlace } = this.order();
    const german = this.preferences.german();
    this.failure.set(null);
    this.reference.setValue(customerReference ?? '');
    this.place.reset({
      name: deliveryPlace?.name ?? '',
      street: deliveryPlace?.street ?? '',
      postal_code: deliveryPlace?.postal_code ?? '',
      city: deliveryPlace?.city ?? '',
      country: deliveryPlace?.country ?? 'DE',
    });
    for (const line of this.lines()) {
      const field = new FormGroup({
        price: text(),
        discount: text(),
      });
      field.setValue({
        price: shownAmount(line.unit_price, german),
        discount: shownDecimal(line.discount_percent, german),
      });
      if (this.billed().has(line.id.toLowerCase())) field.disable();
      this.prices.setControl(line.id, field);
    }
    this.dialog().open();
  }

  /** What differs from the order, or null when a price is not right. */
  private changes(): OrderAmendment | null {
    const order = this.order();
    const german = this.preferences.german();
    const reference = this.reference.value.trim();
    const { name, ...address } = this.place.getRawValue();
    const place = {
      ...(name.trim() ? { name: name.trim() } : {}),
      street: address.street.trim(),
      postal_code: address.postal_code.trim(),
      city: address.city.trim(),
      country: address.country,
    };
    const now = order.deliveryPlace;
    const moved =
      name.trim() !== (now?.name ?? '') ||
      place.street !== (now?.street ?? '') ||
      place.postal_code !== (now?.postal_code ?? '') ||
      place.city !== (now?.city ?? '') ||
      place.country !== (now?.country ?? 'DE');
    let right = true;
    const prices = this.lines().flatMap((line) => {
      const { controls, enabled } = this.prices.controls[line.id];
      if (!enabled) return [];
      const price = canonicalUnitPrice(controls.price.value, german);
      const typed = controls.discount.value.trim();
      const discount = typed ? canonicalPercent(typed, german) : '0';
      if (price === null) controls.price.setErrors({ wrong: true });
      if (discount === null) controls.discount.setErrors({ wrong: true });
      controls.price.markAsTouched();
      controls.discount.markAsTouched();
      if (price === null || discount === null) {
        right = false;
        return [];
      }
      return price === shownDecimal(line.unit_price, false) &&
        discount === (shownDecimal(line.discount_percent, false) || '0')
        ? []
        : [
            {
              id: line.id,
              unit_price: {
                amount: price,
                currency: 'EUR' as const,
                per: { value: line.price_per, unit: line.unit },
              },
              ...(discount === '0' ? {} : { discount_percent: discount }),
            },
          ];
    });
    return right
      ? {
          ...(reference !== (order.customerReference ?? '')
            ? { customer_reference: reference }
            : {}),
          ...(moved ? { delivery_address: place } : {}),
          ...(prices.length ? { prices } : {}),
        }
      : null;
  }

  protected async save() {
    const { id, revision, status } = this.order();
    if (this.busy() || revision === undefined) return;
    const { street, postal_code, city } = this.place.getRawValue();
    this.failure.set(null);
    // The marks at the fields say what is missing.
    if (
      this.order().deliveryPlace &&
      ![street, postal_code, city].every((entry) => entry.trim())
    )
      return;
    const changes = this.changes();
    if (!changes || !Object.keys(changes).length) {
      this.failure.set({
        key: changes ? 'salesOrderChangeNothing' : 'orderPricesInvalid',
      });
      return;
    }
    const key = JSON.stringify([id, revision, changes]);
    if (this.command?.key !== key)
      this.command = { key, id: crypto.randomUUID() };
    this.busy.set(true);
    this.failure.set({ key: 'busy' });
    const result = await amendSalesOrder(
      { id, revision, status },
      this.command.id,
      changes,
      this.api.requestHeaders(),
      AbortSignal.timeout(15_000),
    );
    this.busy.set(false);
    if (result.kind === 'saved') {
      this.dialog().close();
      this.saved.emit();
      return;
    }
    this.failure.set({ key: failures[result.kind], refusal: result.refusal });
  }
}
