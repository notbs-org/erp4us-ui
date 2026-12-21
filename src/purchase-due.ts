import { Component, computed, inject, input } from '@angular/core';
import type { OrderPurchaseOrder } from './order-purchasing-api';
import { Preferences } from './preferences';
import { Values } from './values';

/** A purchase order's one due date with where it comes from: the supplier's
 * confirmation (by mail or entered) or, until then, the expected date. */
@Component({
  selector: 'nabs-purchase-due',
  template: `{{ format().date(order().dueDate) }}
    <span class="text-muted-foreground">({{ t()(origin()) }})</span>`,
})
export class PurchaseDue {
  protected readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  readonly order =
    input.required<
      Pick<OrderPurchaseOrder, 'dueDate' | 'dueSource' | 'confirmation'>
    >();
  protected readonly origin = computed(() => {
    const order = this.order();
    if (order.dueSource === 'expected') return 'purchaseDueExpected';
    return order.confirmation?.mailId
      ? 'purchaseDueConfirmedByMail'
      : 'purchaseDueConfirmed';
  });
}
