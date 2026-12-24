import { Component, effect, inject, input, signal } from '@angular/core';
import { ArticleApi } from './article-api';
import { ownerRead } from './owner-client';
import { Preferences } from './preferences';
import { Feedback } from './ui';

/** Whether the warehouse could not follow the latest change or cancellation
 * of the order, because work on one of its lines had already begun
 * (core#658). */
@Component({
  selector: 'nabs-order-change-held',
  imports: [Feedback],
  template: `
    @if (held()) {
      <nabs-feedback
        tone="error"
        [message]="
          t()(
            order().status === 'cancelled'
              ? 'supplyCancellationHeld'
              : 'supplyChangeHeld'
          )
        "
      />
    }
  `,
})
export class OrderChangeHeld {
  readonly order = input.required<{
    id: string;
    status: string;
    revision?: number;
  }>();
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly held = signal(false);

  constructor() {
    effect((onCleanup) => {
      const { id, status, revision = 0 } = this.order();
      const allowed = this.api.canReadReservation();
      this.held.set(false);
      // The draft is the first revision and its confirmation the second.
      if (
        !allowed ||
        status === 'draft' ||
        revision < 3 ||
        !this.api.credentialStillCurrent()
      )
        return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void ownerRead(
        `/v1/inventory/sales-orders/${id}/stock-coverage`,
        { headers: this.api.requestHeaders(), signal: controller.signal },
        (body) =>
          body && typeof body === 'object' && 'blocked' in body
            ? { blocked: body.blocked === true }
            : null,
      ).then((read) => {
        if (!controller.signal.aborted && read.kind === 'ok')
          this.held.set(read.value.blocked);
      });
    });
  }
}
