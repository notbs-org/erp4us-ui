import { Component, computed, inject, input } from '@angular/core';
import type { MaterialPlan } from './material-plan-api';
import { Preferences } from './preferences';
import { RecordList, RecordCell } from './record-list';

@Component({
  selector: 'nabs-material-plan-quantities',
  imports: [RecordList, RecordCell],
  template: `
    @for (group of groups(); track group.label) {
      <nabs-record-list [caption]="t()(group.label)" [rows]="group.rows">
        <ng-template
          [nabsCellOf]="group.rows"
          [sortValue]="(row) => row.sku"
          nabsCell="sku"
          [label]="t()('sku')"
          let-row
        >
          {{ row.sku }}
          @if (row.revision) {
            · {{ row.revision }}
          }
        </ng-template>
        <ng-template
          [nabsCellOf]="group.rows"
          [sortValue]="(row) => +row.requested"
          nabsCell="reservationRequested"
          [label]="t()('reservationRequested')"
          let-row
          numeric
        >
          {{ row.requested }} EA
        </ng-template>
        <ng-template
          [nabsCellOf]="group.rows"
          [sortValue]="(row) => +row.reserved"
          nabsCell="reservationReserved"
          [label]="t()('reservationReserved')"
          let-row
          numeric
        >
          {{ row.reserved }} EA
        </ng-template>
        <ng-template
          [nabsCellOf]="group.rows"
          [sortValue]="(row) => +row.uncovered"
          nabsCell="uncovered"
          [label]="t()(group.uncovered)"
          let-row
          numeric
        >
          {{ row.uncovered }} EA
        </ng-template>
      </nabs-record-list>
    }
  `,
})
export class MaterialPlanQuantities {
  readonly plan = input.required<MaterialPlan>();
  protected readonly t = inject(Preferences).t;
  protected readonly groups = computed(
    () =>
      [
        {
          label: 'materialProduction',
          uncovered: 'materialToMake',
          rows: this.plan().production,
        },
        {
          label: 'materialPurchasing',
          uncovered: 'materialToBuy',
          rows: this.plan().materials,
        },
      ] as const,
  );
}
