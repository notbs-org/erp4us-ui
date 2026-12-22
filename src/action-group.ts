import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { BreakpointObserver } from '@angular/cdk/layout';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  contentChild,
  inject,
  TemplateRef,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { ActionIcon } from './action-icon';
import { Preferences } from './preferences';

/** Project the primary command directly. Keep each secondary command in
 * exactly one place, even when switching between phone and desktop.
 *
 * The three-dot disclosure is a spartan Popover, not a Dropdown Menu: the
 * commands are ordinary buttons and links that move between primary,
 * secondary and overflow at runtime (see the sales order), and a menu would
 * need each of them to be a menu item. */
@Component({
  selector: 'nabs-action-group',
  imports: [
    HlmTooltip,
    ActionIcon,
    HlmButton,
    HlmPopoverImports,
    NgTemplateOutlet,
  ],
  template: `
    <ng-content />
    @if (!phone() && secondary(); as commands) {
      <ng-container [ngTemplateOutlet]="commands" />
    }
    @if (more() || (phone() && secondary())) {
      <hlm-popover align="end" sideOffset="6">
        <button
          hlmBtn
          hlmPopoverTrigger
          variant="outline"
          size="icon-sm"
          type="button"
          [attr.aria-label]="t()('moreActions')"
          [hlmTooltip]="t()('moreActions')"
        >
          <nabs-action-icon action="more" />
        </button>
        <div
          hlmPopoverContent
          class="action-menu w-auto max-w-[min(22rem,calc(100vw-1rem))] gap-0 p-1"
          [attr.aria-label]="t()('moreActions')"
          *hlmPopoverPortal="let ctx"
          (click)="follow($event, ctx)"
        >
          @if (phone() && secondary(); as commands) {
            <ng-container [ngTemplateOutlet]="commands" />
          }
          <ng-container [ngTemplateOutlet]="more() ?? null" />
        </div>
      </hlm-popover>
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--space-2);
      max-inline-size: 100%;
    }
    @media (max-width: 760px) {
      :host ::ng-deep :is(a, button) {
        min-block-size: 44px;
        min-inline-size: 44px;
      }
    }
  `,
})
export class ActionGroup {
  private readonly viewport = toSignal(
    inject(BreakpointObserver).observe('(max-width: 760px)'),
    { requireSync: true },
  );
  protected readonly phone = computed(() => this.viewport().matches);
  protected readonly t = inject(Preferences).t;
  protected readonly secondary =
    contentChild<TemplateRef<unknown>>('secondary');
  protected readonly more = contentChild<TemplateRef<unknown>>('more');

  /** Following a command closes the disclosure. */
  protected follow(event: Event, ctx: { close: () => void }) {
    if ((event.target as Element).closest('a[href],button:enabled'))
      ctx.close();
  }
}
