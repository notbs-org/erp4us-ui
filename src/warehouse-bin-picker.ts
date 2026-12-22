import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';
import { readWarehouseLayout, type Warehouse } from './warehouse-api';
import { WarehousePicker } from './warehouse-picker';

export interface WarehouseBinChoice {
  bin: { warehouse_id: string; location_id: string };
  label: string;
}

// A place in a warehouse. The only warehouse and its only location are taken
// without asking; the place is then just named.
@Component({
  selector: 'nabs-warehouse-bin-picker',
  imports: [Feedback, HlmLabel, HlmNativeSelectImports, WarehousePicker],
  template: `
    <nabs-warehouse-picker
      [headers]="headers()"
      [label]="t()(warehouseLabel())"
      [disabled]="disabled()"
      (selected)="warehouse.set($event)"
    />
    @if (layout.isLoading()) {
      <nabs-feedback [message]="t()('stockLoading')" />
    } @else if (layout.value(); as result) {
      @if (result.kind !== 'ok') {
        <nabs-feedback tone="error" [message]="t()(notices[result.kind])" />
      } @else if (bins().length > 1) {
        <label hlmLabel class="block">
          {{ t()(binLabel()) }}
          <hlm-native-select
            class="mt-1 block"
            [value]="selection()"
            [disabled]="disabled()"
            (valueChange)="selection.set($event ?? '')"
          >
            <option hlmNativeSelectOption value="">
              {{ t()('locatedChooseBin') }}
            </option>
            @for (bin of bins(); track bin.id) {
              <option hlmNativeSelectOption [value]="bin.id">
                {{ bin.name }} · {{ bin.code }}
              </option>
            }
          </hlm-native-select>
        </label>
      } @else if (choice(); as only) {
        <p class="m-0 text-sm">
          <span class="text-muted-foreground">{{ t()(binLabel()) }}:</span>
          {{ only.label }}
        </p>
      } @else {
        <nabs-feedback [message]="t()('locatedNoBins')" />
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
      min-inline-size: 0;
    }
  `,
})
export class WarehouseBinPicker {
  readonly headers = input.required<Record<string, string>>();
  readonly warehouseLabel = input.required<Message>();
  readonly binLabel = input.required<Message>();
  readonly disabled = input(false);
  readonly selected = output<WarehouseBinChoice | null>();
  protected readonly t = inject(Preferences).t;
  protected readonly notices = {
    denied: 'stockDenied',
    missing: 'warehouseReadFailed',
    unavailable: 'stockOwnerUnavailable',
    invalid: 'warehouseInvalid',
    failed: 'warehouseReadFailed',
    stale: 'warehouseStale',
    conflict: 'warehouseStale',
  } as const;
  protected readonly warehouse = signal<Warehouse | null>(null);
  protected readonly layout = resource({
    params: () => {
      const warehouse = this.warehouse();
      return warehouse
        ? { id: warehouse.id, headers: this.headers() }
        : undefined;
    },
    loader: ({ params, abortSignal }) =>
      readWarehouseLayout(params.id, params.headers, abortSignal),
  });
  protected readonly bins = computed(() => {
    const result = this.layout.value();
    return result?.kind === 'ok' && result.value.warehouse.active
      ? result.value.locations.filter((row) => row.active)
      : [];
  });
  protected readonly selection = linkedSignal(() => {
    const bins = this.bins();
    return bins.length === 1 ? bins[0].id : '';
  });
  protected readonly choice = computed((): WarehouseBinChoice | null => {
    const id = this.selection();
    const result = this.layout.value();
    const location = this.bins().find((row) => row.id === id);
    if (result?.kind !== 'ok' || !location) return null;
    const { warehouse } = result.value;
    return {
      bin: { warehouse_id: warehouse.id, location_id: location.id },
      label: `${warehouse.name} · ${warehouse.code} / ${location.name} · ${location.code}`,
    };
  });

  constructor() {
    effect(() => {
      const choice = this.choice();
      untracked(() => this.selected.emit(choice));
    });
  }
}
