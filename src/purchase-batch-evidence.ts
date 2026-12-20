import { ActionIcon } from './action-icon';
import { Component, inject, input } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { RouterLink } from '@angular/router';
import { Preferences } from './preferences';
import type { PurchaseBatch } from './purchase-batch-api';
import { supplierConfirmationRoute } from './supplier-confirmation-api';
import { RecordList, RecordCell } from './record-list';

@Component({
  selector: 'nabs-purchase-batch-evidence',
  imports: [ActionIcon, HlmButtonImports, RouterLink, RecordList, RecordCell],
  template: `
    @let issued = batch();
    <p>
      {{ t()('purchaseBatchId') }}: {{ issued.batch_id }} ·
      {{ t()('purchaseIssuedAt') }}:
      <time [attr.datetime]="issued.issued_at">{{ issued.issued_at }}</time>
    </p>
    <p>
      {{ t()('purchaseIssuedTotal') }}: {{ issued.currency }}
      {{ issued.total }} · {{ t()('purchaseTermsVersion') }}:
      {{ issued.terms_revision }} · {{ t()('purchasePolicyVersion') }}:
      {{ issued.policy_id }} / {{ issued.policy_revision }}
    </p>
    @for (order of issued.purchase_orders; track order.purchase_order_id) {
      @let headingId = 'purchase-order-' + order.purchase_order_id;
      @if (confirmationLinks()) {
        <h4 [id]="headingId">
          {{ order.supplier.code }} · {{ order.supplier.name }}
        </h4>
      } @else {
        <h2 [id]="headingId">
          {{ order.supplier.code }} · {{ order.supplier.name }}
        </h2>
      }
      <p>
        {{ t()('purchaseOrderId') }}: {{ order.purchase_order_id }} ·
        {{ t()('purchaseOrderTotal') }}: {{ issued.currency }} {{ order.total }}
      </p>

      <nabs-record-list
        key="purchase_line_id"
        [caption]="order.supplier.code + ' · ' + order.supplier.name"
        [hideCaption]="true"
        [rows]="order.lines"
      >
        <ng-template
          [nabsCellOf]="order.lines"
          [sortValue]="(line) => line.sku"
          nabsCell="sku"
          [label]="t()('sku')"
          let-line
        >
          {{ line.sku }}
          @if (line.revision) {
            · {{ line.revision }}
          }
          <small>
            {{ t()('purchaseLineId') }}: {{ line.purchase_line_id }}
          </small>
          @if (confirmationLinks()) {
            <a
              hlmBtn
              variant="outline"
              [routerLink]="confirmationRoute"
              [queryParams]="{
                plan: issued.plan_id,
                order: order.purchase_order_id,
                line: line.purchase_line_id,
              }"
              [attr.aria-label]="
                t()('supplierConfirmationLineEntry') +
                ': ' +
                line.sku +
                (line.revision ? ' · ' + line.revision : '')
              "
              ><nabs-action-icon action="open" />
              {{ t()('supplierConfirmationLineEntry') }}
            </a>
          }
        </ng-template>
        <ng-template
          [nabsCellOf]="order.lines"
          [sortValue]="(line) => +line.pieces"
          nabsCell="purchaseOrderedQuantity"
          [label]="t()('purchaseOrderedQuantity')"
          let-line
          numeric
        >
          {{ line.pieces }} {{ line.unit }}
        </ng-template>
        <ng-template
          [nabsCellOf]="order.lines"
          [sortValue]="(line) => +line.unit_price"
          nabsCell="purchaseTermsUnitPrice"
          [label]="t()('purchaseTermsUnitPrice')"
          let-line
          numeric
        >
          {{ issued.currency }} {{ line.unit_price }}
        </ng-template>
        <ng-template
          [nabsCellOf]="order.lines"
          [sortValue]="(line) => +line.line_total"
          nabsCell="purchaseTermsLineTotal"
          [label]="t()('purchaseTermsLineTotal')"
          let-line
          numeric
        >
          {{ issued.currency }} {{ line.line_total }}
        </ng-template>
      </nabs-record-list>
    }
  `,
  styles: `
    :host {
      display: block;
      overflow-wrap: anywhere;
    }
    small {
      display: block;
      font-weight: normal;
    }
  `,
})
export class PurchaseBatchEvidence {
  readonly batch = input.required<PurchaseBatch>();
  readonly confirmationLinks = input(false);
  protected readonly confirmationRoute = supplierConfirmationRoute;
  protected readonly t = inject(Preferences).t;
}
