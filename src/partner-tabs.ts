import { Component, computed, inject, input } from '@angular/core';
import type { Params } from '@angular/router';
import { RecordTabs, type RecordTab } from './page-tabs';
import { partnersRoute } from './partner-api';
import type { Message } from './messages';
import { Preferences } from './preferences';

/** "Kundenakte", "Lieferantenakte", or just "Akte" for both or no role. */
export function partnerFileTitle(roles: readonly string[]): Message {
  const customer = roles.includes('customer');
  const supplier = roles.includes('supplier');
  return customer && !supplier
    ? 'partnerFileCustomerTitle'
    : supplier && !customer
      ? 'partnerFileSupplierTitle'
      : 'partnerFileTitle';
}

/** One customer or supplier: what is going on, and the master data. */
@Component({
  selector: 'nabs-partner-tabs',
  imports: [RecordTabs],
  template: `
    <nabs-record-tabs
      [label]="t()('partnerDetail')"
      [tabs]="tabs()"
      [current]="current()"
    />
  `,
})
export class PartnerTabs {
  readonly partner = input.required<string>();
  readonly current = input.required<'file' | 'master-data'>();
  readonly queryParams = input<Params>();
  protected readonly t = inject(Preferences).t;
  protected readonly tabs = computed((): RecordTab[] => [
    {
      id: 'file',
      label: this.t()('partnerFileOpen'),
      route: [partnersRoute, this.partner(), 'file'],
      queryParams: this.queryParams(),
    },
    {
      id: 'master-data',
      label: this.t()('partnerFileMasterData'),
      route: [partnersRoute, this.partner()],
      queryParams: this.queryParams(),
    },
  ]);
}
