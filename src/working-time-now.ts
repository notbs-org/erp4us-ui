import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideTimer } from '@lucide/angular';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSeparator } from '@spartan-ng/helm/separator';
import { ActionIcon } from './action-icon';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';
import { WorkingTime } from './working-time';
import {
  clock,
  sameWork,
  workingTimeRoute,
  workKey,
  workLink,
  workName,
  workOn,
  type WorkSubject,
} from './working-time-api';

/** In the header: what the person works on right now. One click changes to
 * something else; what ran before ends by itself. */
@Component({
  selector: 'nabs-working-time-now',
  imports: [
    ActionIcon,
    Feedback,
    HlmButton,
    HlmInput,
    HlmLabel,
    HlmPopoverImports,
    HlmSeparator,
    LucideTimer,
    ReactiveFormsModule,
    RouterLink,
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
          [attr.aria-label]="label()"
          [title]="label()"
        >
          <svg lucideTimer aria-hidden="true"></svg>
          @if (work.running(); as now) {
            <span class="name max-w-32 truncate">{{ name(now.subject) }}</span>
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
          @if (work.running(); as now) {
            <div class="grid gap-2">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 [overflow-wrap:anywhere]">
                  @if (link(now.subject); as route) {
                    <a
                      class="font-semibold"
                      [routerLink]="route"
                      (click)="open.set(false)"
                      >{{ name(now.subject) }}</a
                    >
                  } @else {
                    <span class="font-semibold">{{ name(now.subject) }}</span>
                  }
                  @if (now.subject.number) {
                    <span class="block text-sm">{{ now.subject.label }}</span>
                  }
                  <span class="block text-sm text-muted-foreground">{{
                    since()
                  }}</span>
                </div>
                <strong class="text-xl tabular-nums">{{
                  clock(work.minutes())
                }}</strong>
              </div>
              <button
                hlmBtn
                type="button"
                class="justify-self-start"
                [disabled]="busy()"
                [title]="t()('workingTimeStopHint')"
                (click)="stop()"
              >
                <nabs-action-icon action="pause" />
                {{ t()('workingTimeStop') }}
              </button>
            </div>
            <div hlmSeparator></div>
          }
          <form
            class="grid gap-1.5"
            (submit)="$event.preventDefault(); begin()"
          >
            <label hlmLabel for="working-time-now">{{
              t()('workingTimeWhat')
            }}</label>
            <div class="flex gap-2">
              <input
                hlmInput
                id="working-time-now"
                class="min-w-0 flex-1"
                autocomplete="off"
                maxlength="200"
                [placeholder]="t()('workingTimeWhatHint')"
                [formControl]="what"
              />
              <button
                hlmBtn
                type="submit"
                variant="outline"
                [disabled]="busy()"
              >
                <nabs-action-icon action="play" />
                {{ t()('workingTimeStart') }}
              </button>
            </div>
          </form>
          @if (problem(); as text) {
            <nabs-feedback tone="error" [message]="t()(text)" />
          }
          @if (work.recent().length) {
            <div class="grid gap-1">
              <h3 class="m-0 text-sm font-medium text-muted-foreground">
                {{ t()('workingTimeRecent') }}
              </h3>
              @for (subject of work.recent(); track key(subject)) {
                <button
                  hlmBtn
                  type="button"
                  variant="ghost"
                  class="h-auto min-h-(--control) justify-start gap-2 px-2 text-start whitespace-normal"
                  [disabled]="busy()"
                  (click)="again(subject)"
                >
                  <nabs-action-icon action="play" />
                  <span class="min-w-0 [overflow-wrap:anywhere]"
                    >{{ name(subject) }}
                    @if (subject.number && subject.label) {
                      <span class="font-normal text-muted-foreground">{{
                        subject.label
                      }}</span>
                    }
                  </span>
                </button>
              }
            </div>
          }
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
  styles: `
    @media (max-width: 760px) {
      .name {
        display: none;
      }
    }
  `,
})
export class WorkingTimeNow {
  protected readonly work = inject(WorkingTime);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly clock = clock;
  protected readonly name = workName;
  protected readonly key = workKey;
  protected readonly link = workLink;
  protected readonly route = workingTimeRoute;
  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal<Message | null>(null);
  protected readonly what = new FormControl('', { nonNullable: true });
  protected readonly label = computed(() => {
    const running = this.work.running();
    return running
      ? this.t()('workingTimeChip')
          .replace('{name}', workName(running.subject))
          .replace('{time}', clock(this.work.minutes()))
      : this.t()('workingTimeIdle');
  });
  protected readonly since = computed(() => {
    const running = this.work.running();
    if (!running) return '';
    const started = new Date(running.startedAt);
    const today = started.toDateString() === new Date().toDateString();
    return this.t()('workingTimeRunning').replace(
      '{time}',
      new Intl.DateTimeFormat(this.preferences.locale(), {
        ...(today ? {} : { weekday: 'short' }),
        hour: '2-digit',
        minute: '2-digit',
      }).format(started),
    );
  });

  protected changed(state: string) {
    this.open.set(state === 'open');
    this.problem.set(null);
  }

  protected begin() {
    if (this.what.value.trim())
      void this.send(this.work.start(workOn(this.what.value)));
  }

  protected again(subject: WorkSubject) {
    void this.send(this.work.start(sameWork(subject)));
  }

  protected stop() {
    void this.send(this.work.stop());
  }

  private async send(write: Promise<Message | null>) {
    this.busy.set(true);
    const problem = await write;
    this.busy.set(false);
    this.problem.set(problem);
    if (problem) return;
    this.what.reset();
    this.open.set(false);
  }
}
