import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  untracked,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { ActionIcon } from './action-icon';
import { Preferences } from './preferences';
import { Feedback } from './ui';
import {
  decodeWarehousePage,
  warehouseRequest,
  warehousesPath,
  type Warehouse,
  type WarehouseResult,
} from './warehouse-api';

/** Every active warehouse of the company. */
async function readWarehouses(
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<WarehouseResult<Warehouse[]>> {
  const rows: Warehouse[] = [];
  let after: string | null = null;
  for (let pages = 0; pages < 10; pages++) {
    const query = new URLSearchParams({ limit: '25' });
    if (after) query.set('after', after);
    const page: WarehouseResult<{
      rows: Warehouse[];
      next_after: string | null;
    }> = await warehouseRequest(
      `${warehousesPath}?${query}`,
      headers,
      signal,
      decodeWarehousePage,
    );
    if (page.kind !== 'ok') return page;
    rows.push(...page.value.rows.filter((row) => row.active));
    after = page.value.next_after;
    if (!after) break;
  }
  return { kind: 'ok', value: rows, status: 200 };
}

// The one choice of a warehouse. Most companies have a single one: it is
// taken without asking.
@Component({
  selector: 'nabs-warehouse-picker',
  imports: [
    ActionIcon,
    Feedback,
    HlmButtonImports,
    HlmLabel,
    HlmNativeSelectImports,
  ],
  template: `
    @if (warehouses.isLoading()) {
      <nabs-feedback [message]="t()('busy')" />
    } @else if (failed(); as message) {
      <nabs-feedback tone="error" [message]="t()(message)" />
      <button
        hlmBtn
        variant="outline"
        type="button"
        (click)="warehouses.reload()"
      >
        <nabs-action-icon action="retry" />
        {{ t()('warehouseRefresh') }}
      </button>
    } @else if (choices().length > 1) {
      <label hlmLabel class="block">
        {{ label() }}
        <hlm-native-select
          class="mt-1 block"
          [disabled]="disabled()"
          [value]="selection()"
          (valueChange)="selection.set($event ?? '')"
        >
          <option hlmNativeSelectOption value="">
            {{ t()('warehouseChoose') }}
          </option>
          @for (warehouse of choices(); track warehouse.id) {
            <option hlmNativeSelectOption [value]="warehouse.id">
              {{ warehouse.code }} · {{ warehouse.name }}
            </option>
          }
        </hlm-native-select>
      </label>
    } @else if (!choices().length) {
      <p class="m-0">{{ t()('warehouseNoneActive') }}</p>
    }
  `,
})
export class WarehousePicker {
  readonly headers = input.required<Record<string, string>>();
  readonly label = input.required<string>();
  readonly disabled = input(false);
  readonly selected = output<Warehouse | null>();
  protected readonly t = inject(Preferences).t;
  protected readonly warehouses = resource({
    params: () => this.headers(),
    loader: ({ params, abortSignal }) => readWarehouses(params, abortSignal),
  });
  protected readonly choices = computed(() => {
    const result = this.warehouses.value();
    return result?.kind === 'ok' ? result.value : [];
  });
  protected readonly failed = computed(() => {
    const result = this.warehouses.value();
    return !result || result.kind === 'ok'
      ? null
      : result.kind === 'denied'
        ? ('stockDenied' as const)
        : ('warehouseReadFailed' as const);
  });
  protected readonly selection = linkedSignal(() => {
    const choices = this.choices();
    return choices.length === 1 ? choices[0].id : '';
  });

  constructor() {
    effect(() => {
      const id = this.selection();
      const warehouse = this.choices().find((row) => row.id === id) ?? null;
      untracked(() => this.selected.emit(warehouse));
    });
  }
}
