import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideTimer } from '@lucide/angular';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { ActionIcon } from './action-icon';
import { Preferences } from './preferences';
import { WorkingTime } from './working-time';
import {
  clock,
  workingTimeRoute,
  workName,
  workNameShort,
} from './working-time-api';
import { WorkingTimeSwitch } from './working-time-switch';

/** In the header: what the person works on right now. One click changes to
 * something else; what ran before ends by itself. */
@Component({
  selector: 'nabs-working-time-now',
  imports: [
    ActionIcon,
    HlmButton,
    HlmPopoverImports,
    LucideTimer,
    RouterLink,
    WorkingTimeSwitch,
  ],
  host: { '[class.running]': '!!work.running()' },
  template: `
    @if (work.available()) {
      <hlm-popover
        align="end"
        sideOffset="6"
        role=""
        [state]="open() ? 'open' : 'closed'"
        (stateChanged)="changed($event)"
      >
        <button
          hlmPopoverTrigger
          hlmBtn
          type="button"
          class="tabular-nums"
          [variant]="work.running() ? 'secondary' : 'ghost'"
          [size]="work.running() ? 'sm' : 'icon-sm'"
          [attr.aria-label]="work.running() ? null : label()"
          [title]="label()"
        >
          <svg lucideTimer aria-hidden="true"></svg>
          @if (work.running(); as now) {
            <span class="sr-only">{{ t()('workingTimeChip') }}</span>
            <span class="max-w-32 truncate max-md:sr-only">{{
              name(now.subject)
            }}</span>
            <span>{{ clock(work.minutes()) }}</span>
          }
        </button>
        <div
          hlmPopoverContent
          class="w-[min(22rem,calc(100vw-1rem))] gap-3"
          role="dialog"
          [attr.aria-label]="t()('workingTime')"
          *hlmPopoverPortal
        >
          <nabs-working-time-switch
            inputId="working-time-now"
            (done)="open.set(false)"
          />
          <a
            hlmBtn
            variant="link"
            size="sm"
            class="justify-self-start px-0"
            [routerLink]="route"
            (click)="open.set(false)"
          >
            <nabs-action-icon action="list" />
            {{ t()('workingTimeMine') }}
          </a>
        </div>
      </hlm-popover>
    }
  `,
})
export class WorkingTimeNow {
  protected readonly work = inject(WorkingTime);
  protected readonly t = inject(Preferences).t;
  protected readonly clock = clock;
  protected readonly name = workNameShort;
  protected readonly route = workingTimeRoute;
  protected readonly open = signal(false);
  protected readonly label = computed(() => {
    const running = this.work.running();
    return running
      ? `${this.t()('workingTimeChip')} ${workName(running.subject)}, ${clock(this.work.minutes())} h`
      : this.t()('workingTimeIdle');
  });

  protected changed(state: string) {
    this.open.set(state === 'open');
  }
}
