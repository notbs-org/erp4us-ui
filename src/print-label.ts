import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButton } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { openPdfBlob, readOwnerPdf } from './owner-pdf';
import { Preferences } from './preferences';

/** Opens a label its owner prints as PDF: a parcel, an article, shelves or a
 * serial number. */
@Component({
  selector: 'nabs-print-label',
  host: { class: 'contents' },
  imports: [ActionIcon, HlmButton],
  template: `<button
    hlmBtn
    variant="outline"
    type="button"
    [size]="compact() ? 'icon-sm' : 'sm'"
    [disabled]="busy()"
    [attr.aria-label]="name()"
    [attr.title]="compact() ? name() : null"
    (click)="open()"
  >
    <nabs-action-icon action="print" />
    @if (!compact()) {
      {{ t()(text()) }}
    }
  </button>`,
})
export class PrintLabel {
  /** The owner's path of the label. */
  readonly path = input.required<string>();
  readonly text = input<Message>('printLabel');
  /** What the label is for, when a page shows several. */
  readonly of = input('');
  /** Only the symbol, for table rows. */
  readonly compact = input(false);
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly busy = signal(false);
  private readonly lifetime = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  protected name() {
    const text = this.t()(this.text());
    return this.of() ? `${text}: ${this.of()}` : text;
  }

  protected async open() {
    const signal = this.lifetime.signal;
    this.busy.set(true);
    const result = await readOwnerPdf(
      this.path(),
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'ready') openPdfBlob(result.pdf);
    else
      toast.error(
        this.t()(
          result.kind === 'denied' ? 'printLabelDenied' : 'printLabelFailed',
        ),
      );
  }
}
