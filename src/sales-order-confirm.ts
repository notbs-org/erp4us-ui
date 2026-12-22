import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import {
  confirmSalesOrder,
  SalesHttpError,
  type SalesOrder,
} from './sales-api';
import { Feedback } from './ui';

/** Confirms a saved draft: the order gets its number and goes to the
 * warehouse. */
@Component({
  selector: 'nabs-sales-order-confirm',
  imports: [ActionIcon, Feedback, HlmButton],
  template: `
    @if (order().status === 'draft' && api.canConfirmSales()) {
      <button hlmBtn type="button" [disabled]="busy()" (click)="confirm()">
        <nabs-action-icon action="confirm" />
        {{ t()('salesConfirm') }}
      </button>
      @if (message(); as text) {
        <nabs-feedback
          [tone]="busy() ? 'neutral' : 'error'"
          [message]="t()(text)"
        />
      }
    }
  `,
  host: { class: 'contents' },
})
export class SalesOrderConfirm {
  readonly order = input.required<
    Pick<SalesOrder, 'id' | 'status'> & { revision?: number }
  >();
  readonly confirmed = output<SalesOrder>();
  protected readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly message = signal<Message | null>(null);
  protected readonly busy = computed(
    () => this.message() === 'partialOrderConfirming',
  );
  private readonly lifetime = new AbortController();
  // Reused for an exact retry of the same confirmation.
  private command?: { order: string; id: string };

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  protected async confirm() {
    const order = this.order();
    const { id, revision } = order;
    if (
      revision === undefined ||
      this.busy() ||
      !this.api.credentialStillCurrent()
    )
      return;
    if (this.command?.order !== id)
      this.command = { order: id, id: crypto.randomUUID() };
    this.message.set('partialOrderConfirming');
    try {
      const confirmed = await confirmSalesOrder(
        this.api.requestHeaders(),
        this.lifetime.signal,
        { id, revision },
        this.command.id,
      );
      if (this.lifetime.signal.aborted) return;
      this.message.set(null);
      this.confirmed.emit(confirmed);
    } catch (error) {
      if (this.lifetime.signal.aborted) return;
      const status = error instanceof SalesHttpError ? error.status : 0;
      this.message.set(
        status === 409
          ? 'salesConfirmationStale'
          : status === 401 || status === 403
            ? 'salesWriteDenied'
            : 'unavailable',
      );
    }
  }
}
