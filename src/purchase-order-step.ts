import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import { DateField } from './date-field';
import type { Message } from './messages';
import {
  cancelOrderPurchaseOrder,
  confirmOrderPurchaseOrder,
  type OrderPurchaseOrder,
  type PurchasingWrite,
} from './order-purchasing-api';
import { Preferences } from './preferences';
import { Feedback } from './ui';

const lineOfText = /^\S(?:[^\x00-\x1f\x7f]*\S)?$/;

/** The form of one step on a purchase order: the supplier's confirmation or
 * the cancellation. It stays open while the outcome is unknown, so the same
 * command can be repeated. */
@Component({
  selector: 'nabs-purchase-order-step',
  imports: [
    ActionIcon,
    DateField,
    Feedback,
    HlmButtonImports,
    HlmInputImports,
    HlmLabelImports,
    ReactiveFormsModule,
  ],
  host: { class: 'my-2 grid justify-items-start gap-2' },
  template: `
    @if (step() === 'confirm') {
      <p id="purchase-order-step-help" class="m-0">
        {{ t()('orderPurchasingConfirmHelp') }}
      </p>
      <label hlmLabel class="block">
        {{ t()('orderPurchasingConfirmedDate') }}
        <nabs-date-field class="mt-1" [formControl]="deliveryDate()" />
      </label>
      <label hlmLabel class="block">
        {{ t()('orderPurchasingSupplierReference') }}
        <input
          class="mt-1"
          hlmInput
          [formControl]="reference()"
          maxlength="64"
        />
      </label>
      <button
        hlmBtn
        type="button"
        aria-describedby="purchase-order-step-help"
        [disabled]="busy()"
        (click)="confirm()"
      >
        <nabs-action-icon action="save" />
        {{ t()('orderPurchasingConfirmSave') }}
      </button>
    } @else {
      <p id="purchase-order-step-help" class="m-0">
        {{ t()('orderPurchasingCancelHelp') }}
      </p>
      <label hlmLabel class="block">
        {{ t()('orderPurchasingCancelReason') }}
        <input class="mt-1" hlmInput [formControl]="reason" maxlength="500" />
      </label>
      <button
        hlmBtn
        variant="destructive"
        type="button"
        aria-describedby="purchase-order-step-help"
        [disabled]="busy()"
        (click)="cancel()"
      >
        <nabs-action-icon action="stop" />
        {{ t()('orderPurchasingCancelConfirm') }}
      </button>
    }
    <nabs-feedback tone="error" [message]="message() ? t()(message()!) : ''" />
  `,
})
export class PurchaseOrderStep {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  readonly order = input.required<OrderPurchaseOrder>();
  readonly step = input.required<'confirm' | 'cancel'>();
  /** Procurement's answer: the saved order or why it refused. */
  readonly answered = output<PurchasingWrite<OrderPurchaseOrder>>();

  // What was confirmed before is the start of a later confirmation.
  protected readonly deliveryDate = computed(
    () =>
      new FormControl(
        this.order().confirmation?.deliveryDate ?? this.order().expectedDate,
        { nonNullable: true },
      ),
  );
  protected readonly reference = computed(
    () =>
      new FormControl(this.order().confirmation?.supplierReference ?? '', {
        nonNullable: true,
      }),
  );
  protected readonly reason = new FormControl('', { nonNullable: true });
  protected readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  private readonly lifetime = new AbortController();
  // Reused only to repeat the same command after an unconfirmed answer.
  private retry: { key: string; id: string } | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  protected confirm() {
    if (this.deliveryDate().invalid) return;
    const deliveryDate = this.deliveryDate().value;
    const supplierReference = this.reference().value.trim() || null;
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) ||
      (supplierReference !== null &&
        (!lineOfText.test(supplierReference) || supplierReference.length > 64))
    ) {
      this.message.set('orderPurchasingConfirmInvalid');
      return;
    }
    return this.send(
      `${deliveryDate}:${supplierReference}`,
      (commandId, headers, signal) =>
        confirmOrderPurchaseOrder(
          this.order(),
          commandId,
          { deliveryDate, supplierReference },
          headers,
          signal,
        ),
    );
  }

  protected cancel() {
    const reason = this.reason.value.trim();
    if (!lineOfText.test(reason) || reason.length > 500) {
      this.message.set('orderPurchasingReasonRequired');
      return;
    }
    return this.send(reason, (commandId, headers, signal) =>
      cancelOrderPurchaseOrder(
        this.order(),
        commandId,
        reason,
        headers,
        signal,
      ),
    );
  }

  private async send(
    key: string,
    command: (
      commandId: string,
      headers: Record<string, string>,
      signal: AbortSignal,
    ) => Promise<PurchasingWrite<OrderPurchaseOrder>>,
  ) {
    if (this.busy()) return;
    if (this.retry?.key !== key) this.retry = { key, id: crypto.randomUUID() };
    const signal = this.lifetime.signal;
    this.busy.set(true);
    this.message.set(null);
    const result = await command(
      this.retry.id,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'unknown') this.message.set('orderPurchasingUnknown');
    else this.answered.emit(result);
  }
}
