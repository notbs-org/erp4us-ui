import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { ActionIcon } from './action-icon';
import { Flows, flowsRoute, type FlowHands, type FlowStep } from './flows';
import { Preferences } from './preferences';

const wait = (time: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, time));
const visible = (element: Element) =>
  element.getClientRects().length > 0 &&
  getComputedStyle(element).visibility !== 'hidden';

function find(step: FlowStep | undefined): HTMLElement | null {
  for (const target of step?.target ?? [])
    for (const element of document.querySelectorAll<HTMLElement>(target))
      if (visible(element)) return element;
  return null;
}

async function until<T>(
  look: () => T | null | undefined | false,
  time = 15000,
): Promise<T> {
  const end = Date.now() + time;
  for (;;) {
    const found = look();
    if (found) return found;
    if (Date.now() > end) throw new Error('not on the page');
    await wait(100);
  }
}

const type = (field: HTMLInputElement | HTMLSelectElement, text: string) => {
  field.focus();
  field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
  field.blur();
};

/** The command a marked place offers: itself, or its main button, which a
 * dialog keeps below its form. */
const command = (place: HTMLElement) =>
  place.matches('a, button')
    ? place
    : (place.querySelector<HTMLElement>('button[type=submit]') ??
      place.querySelector<HTMLElement>('[data-step=confirm]') ??
      document.querySelector<HTMLElement>(
        `button[type=submit][form="${place.id}"]`,
      ));

interface Box {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

const margin = 8;

/**
 * The guided flow over the real screens: the marked place stays usable, a
 * small card says what happens there. The person does each step; only in a
 * throwaway demo "Next" also fills in and saves, with the page's own buttons.
 */
@Component({
  selector: 'nabs-flow-guide',
  imports: [
    ActionIcon,
    HlmButton,
    HlmCardImports,
    HlmProgressImports,
    RouterLink,
  ],
  host: { '(document:keydown.escape)': 'escape($event)' },
  template: `
    @if (flows.running(); as run) {
      @if (run.paused) {
        <div
          class="fixed start-1/2 bottom-16 z-900 max-sm:top-28 max-sm:bottom-auto flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 rounded-full border bg-card p-1 shadow-lg rtl:translate-x-1/2"
        >
          <button
            hlmBtn
            variant="ghost"
            class="min-w-0 rounded-full"
            type="button"
            (click)="flows.pause(false)"
          >
            <nabs-action-icon action="play" />
            <span class="truncate">{{
              t()('flowResume').replace('{flow}', t()(run.flow.title))
            }}</span>
          </button>
          <button
            hlmBtn
            variant="ghost"
            size="icon-sm"
            class="rounded-full"
            type="button"
            [attr.aria-label]="t()('flowStop')"
            [title]="t()('flowStop')"
            (click)="flows.stop()"
          >
            <nabs-action-icon action="cancel" />
          </button>
        </div>
      } @else {
        @if (box(); as mark) {
          <div
            aria-hidden="true"
            class="pointer-events-none fixed z-900 rounded-lg shadow-[0_0_0_200vmax_rgb(8_25_28/45%)] outline-3 outline-primary transition-all duration-200 motion-reduce:transition-none"
            [style.top.px]="mark.top"
            [style.left.px]="mark.left"
            [style.width.px]="mark.width"
            [style.height.px]="mark.height"
          ></div>
        }
        <section
          #card
          hlmCard
          class="fixed z-901 w-[min(24rem,calc(100vw-1rem))] gap-3 shadow-xl"
          aria-labelledby="flow-title"
          aria-describedby="flow-text"
          [style.top.px]="place()?.top"
          [style.left.px]="place()?.left"
          [style.bottom.px]="place() ? null : 8"
          [style.right.px]="place() ? null : 8"
        >
          <div hlmCardHeader class="gap-2">
            <div
              class="flex justify-between gap-3 text-sm text-muted-foreground"
            >
              <span>{{ t()(run.flow.title) }}</span>
              <span class="whitespace-nowrap">{{ position() }}</span>
            </div>
            <hlm-progress
              [value]="((run.at + 1) / run.flow.steps.length) * 100"
              [attr.aria-label]="t()(run.flow.title)"
              ><hlm-progress-indicator
            /></hlm-progress>
          </div>
          <div hlmCardContent class="grid gap-2" aria-live="polite">
            <h2 id="flow-title" class="m-0 text-base font-semibold">
              {{ t()(run.step.title) }}
            </h2>
            <p id="flow-text" class="m-0 text-sm">{{ t()(run.step.text) }}</p>
            @if (working()) {
              <p class="m-0 text-sm text-muted-foreground">
                {{ t()('flowWorking') }}
              </p>
            } @else if (failed()) {
              <p class="m-0 text-sm text-muted-foreground">
                {{ t()('flowFailed') }}
              </p>
            } @else if (away()) {
              <p class="m-0 text-sm text-muted-foreground">
                {{ t()('flowAway') }}
              </p>
            } @else if (run.step.saves && !run.show) {
              <p class="m-0 text-sm text-muted-foreground">
                {{ t()('flowSaves') }}
              </p>
            }
          </div>
          <div hlmCardFooter class="flex-wrap gap-2">
            @if (last()) {
              <button hlmBtn size="sm" type="button" (click)="flows.stop()">
                <nabs-action-icon action="finish" />
                {{ t()('flowFinish') }}
              </button>
              <a
                hlmBtn
                variant="outline"
                size="sm"
                [routerLink]="flowsRoute"
                (click)="flows.stop()"
              >
                <nabs-action-icon action="play" />
                {{ t()('flowMore') }}
              </a>
            } @else {
              @if (failed() || away()) {
                <button
                  hlmBtn
                  variant="outline"
                  size="sm"
                  type="button"
                  (click)="flows.go(run.at + 1)"
                >
                  <nabs-action-icon action="next" />
                  {{ t()('flowSkip') }}
                </button>
              } @else if (run.show || !run.step.saves) {
                <button
                  hlmBtn
                  size="sm"
                  type="button"
                  [disabled]="working() || !box()"
                  (click)="next()"
                >
                  <nabs-action-icon action="next" />
                  {{ t()(run.show && run.step.saves ? 'flowDo' : 'flowNext') }}
                </button>
              }
              @if (canGoBack()) {
                <button
                  hlmBtn
                  variant="outline"
                  size="sm"
                  type="button"
                  [disabled]="working()"
                  (click)="flows.go(run.at - 1)"
                >
                  <nabs-action-icon action="back" />
                  {{ t()('flowBack') }}
                </button>
              }
              <button
                hlmBtn
                variant="outline"
                size="sm"
                type="button"
                class="ms-auto"
                [disabled]="working()"
                (click)="flows.pause(true)"
              >
                <nabs-action-icon action="pause" />
                {{ t()('flowPause') }}
              </button>
            }
          </div>
        </section>
      }
    }
  `,
})
export class FlowGuide {
  protected readonly t = inject(Preferences).t;
  protected readonly flows = inject(Flows);
  protected readonly flowsRoute = flowsRoute;
  private readonly card = viewChild<ElementRef<HTMLElement>>('card');
  protected readonly box = signal<Box | null>(null);
  protected readonly place = signal<{ top: number; left: number } | null>(null);
  protected readonly working = signal(false);
  protected readonly failed = signal(false);
  protected readonly away = signal(false);
  private marked: HTMLElement | null = null;
  private lost = 0;

  private readonly at = computed(() => {
    const run = this.flows.running();
    return run && !run.paused ? `${run.flow.id}:${run.at}` : null;
  });
  protected readonly last = computed(() => {
    const run = this.flows.running();
    return !!run && run.at === run.flow.steps.length - 1;
  });
  protected readonly position = computed(() => {
    const run = this.flows.running();
    return run
      ? this.t()('flowStep')
          .replace('{step}', String(run.at + 1))
          .replace('{count}', String(run.flow.steps.length))
      : '';
  });
  /** What is saved stays saved, so there is no way back behind it. */
  protected readonly canGoBack = computed(() => {
    const run = this.flows.running();
    return !!run && run.at > 0 && !run.flow.steps[run.at - 1].saves;
  });

  private readonly hands: FlowHands = {
    type,
    say: (message) => this.t()(message),
    customer: () => this.flows.customer(),
    article: () => this.flows.article(),
    choose: async (place, text) => {
      const field = place.querySelector<HTMLInputElement>('input');
      if (!field) throw new Error('no field');
      field.focus();
      field.click();
      field.value = text;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      const option = await until(() =>
        [...document.querySelectorAll<HTMLElement>('[role=option]')].find(
          (entry) => visible(entry) && entry.innerText.includes(text),
        ),
      );
      await wait(500);
      option.click();
    },
  };

  constructor() {
    let frame = 0;
    const follow = () => {
      this.follow();
      frame = requestAnimationFrame(follow);
    };
    effect((onCleanup) => {
      if (!this.at()) return;
      untracked(() => {
        this.marked = null;
        this.lost = Date.now();
        this.failed.set(false);
        this.away.set(false);
        this.box.set(null);
      });
      frame = requestAnimationFrame(follow);
      onCleanup(() => cancelAnimationFrame(frame));
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(frame));
  }

  protected escape(event: Event) {
    if (event.defaultPrevented || this.working() || !this.at()) return;
    // An open menu or dialog takes Escape first.
    const panes = document.querySelectorAll<HTMLElement>('.cdk-overlay-pane');
    if ([...panes].some((pane) => pane.offsetHeight > 0)) return;
    this.flows.pause(true);
  }

  protected async next() {
    const run = this.flows.running();
    if (!run || this.working()) return;
    if (!run.show) {
      this.flows.go(run.at + 1);
      return;
    }
    this.working.set(true);
    try {
      await this.perform(run.step, run.flow.steps[run.at + 1]);
      if (this.flows.running()?.at === run.at) this.flows.go(run.at + 1);
    } catch {
      this.failed.set(true);
    } finally {
      this.working.set(false);
    }
  }

  /** Does the step with the page's own fields and buttons, until the page
   * shows the next one. */
  private async perform(step: FlowStep, following: FlowStep | undefined) {
    const place = await until(() => find(step));
    if (!step.saves) {
      await step.fill?.(this.hands, place);
      await wait(400);
      return;
    }
    const end = Date.now() + 30000;
    while (!find(following)) {
      if (Date.now() > end) throw new Error('not saved');
      const here = find(step);
      if (here) {
        await step.fill?.(this.hands, here);
        await wait(700);
        const button = command(here);
        if (button && !button.matches(':disabled')) button.click();
      }
      await wait(1200);
    }
  }

  /** Keeps the mark and the card at the place while the page moves. */
  private follow() {
    const run = this.flows.running();
    if (!run || run.paused) return;
    if (run.step.saves && !this.working() && !run.show) {
      if (find(run.flow.steps[run.at + 1])) {
        this.flows.go(run.at + 1);
        return;
      }
    }
    const target = find(run.step);
    if (!target) {
      if (this.marked) this.lost = Date.now();
      this.marked = null;
      if (this.box()) this.box.set(null);
      if (this.place()) this.place.set(null);
      if (!this.working() && Date.now() - this.lost > 2500) this.away.set(true);
      return;
    }
    if (this.away()) this.away.set(false);
    if (target !== this.marked) {
      this.marked = target;
      target.scrollIntoView({ block: 'center' });
    }
    const rect = target.getBoundingClientRect();
    const box = {
      top: rect.top - margin,
      left: rect.left - margin,
      width: rect.width + 2 * margin,
      height: rect.height + 2 * margin,
    };
    const old = this.box();
    const card = this.card()?.nativeElement;
    if (!card) return;
    if (
      !old ||
      (Object.keys(box) as (keyof Box)[]).some(
        (key) => Math.abs(old[key] - box[key]) > 0.5,
      )
    )
      this.box.set(box);
    this.arrange(box, card);
  }

  /** Below the place, else above, else beside it, else in the corner. */
  private arrange(box: Box, card: HTMLElement) {
    const { offsetWidth: width, offsetHeight: height } = card;
    const [right, bottom] = [box.left + box.width, box.top + box.height];
    const gap = 12;
    const room = window.innerWidth - width - margin;
    const left = Math.max(margin, Math.min(box.left, room));
    let top: number | null = null;
    let start = left;
    if (bottom + gap + height + margin <= window.innerHeight)
      top = bottom + gap;
    else if (box.top - gap - height >= margin) top = box.top - gap - height;
    else if (right + gap <= room || box.left - gap - width >= margin) {
      start = right + gap <= room ? right + gap : box.left - gap - width;
      top = Math.max(
        margin,
        Math.min(box.top, window.innerHeight - height - margin),
      );
    }
    const old = this.place();
    if (top === null) {
      if (old) this.place.set(null);
    } else if (
      !old ||
      Math.abs(old.top - top) > 0.5 ||
      Math.abs(old.left - start) > 0.5
    )
      this.place.set({ top, left: start });
  }
}
