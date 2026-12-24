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
import type { Message } from './messages';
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

/** How the page names its record, with the number a form leaves out. */
function heading(path: string) {
  const title =
    document
      .querySelector<HTMLElement>('nabs-page-heading h1')
      ?.innerText.trim() ?? '';
  const number = /[A-Z]{2,4}-\d{8,}/.exec(path)?.[0];
  return number && !title.includes(number) ? `${title} ${number}` : title;
}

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
          class="fixed z-901 m-0 w-[min(24rem,calc(100vw-1rem))] gap-3 shadow-xl"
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
              {{
                t()(
                  run.elsewhere
                    ? 'flowElsewhere'
                    : last() && !box()
                      ? 'flowOpen'
                      : run.step.title
                )
              }}
            </h2>
            <p id="flow-text" class="m-0 text-sm">
              @if (run.elsewhere) {
                {{ named('flowElsewhereText', run.record) }}
              } @else if (!last() || box()) {
                {{ t()(run.step.text) }}
              }
            </p>
            @if (run.elsewhere) {
              <!-- Only the way back is offered. -->
            } @else if (working()) {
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
            } @else if (choose()) {
              <p class="m-0 text-sm font-medium">{{ t()('flowChoose') }}</p>
            } @else if (run.step.saves && run.show && action()) {
              <p class="m-0 text-sm font-medium">
                {{ named('flowDoes', run.record) }}
              </p>
            } @else if (run.step.saves && !run.show) {
              <p class="m-0 text-sm text-muted-foreground">
                {{ t()('flowSaves') }}
              </p>
            }
          </div>
          <div hlmCardFooter class="flex-wrap gap-2">
            @if (run.elsewhere || (away() && flows.path() !== run.page)) {
              <button hlmBtn size="sm" type="button" (click)="flows.back()">
                <nabs-action-icon action="back" />
                {{ t()('flowReturn') }}
              </button>
              <button
                hlmBtn
                variant="outline"
                size="sm"
                type="button"
                (click)="flows.stop()"
              >
                <nabs-action-icon action="cancel" />
                {{ t()('flowStop') }}
              </button>
            } @else if (last() && !box()) {
              <button
                hlmBtn
                variant="outline"
                size="sm"
                type="button"
                (click)="flows.stop()"
              >
                <nabs-action-icon action="cancel" />
                {{ t()('flowStop') }}
              </button>
            } @else if (last()) {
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
              @if (away() && !run.step.saves && !run.step.input) {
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
              } @else if (!run.step.saves || (run.show && !failed())) {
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
  private readonly host =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly card = viewChild<ElementRef<HTMLElement>>('card');
  protected readonly box = signal<Box | null>(null);
  protected readonly place = signal<{ top: number; left: number } | null>(null);
  protected readonly working = signal(false);
  protected readonly failed = signal(false);
  protected readonly away = signal(false);
  /** What the marked button does, in its own words. */
  protected readonly action = signal('');
  /** "Next" was pressed without the choice the step asks for. */
  protected readonly choose = signal(false);
  private marked: HTMLElement | null = null;
  // The page of the flow seen last, without a stop elsewhere.
  private here = '';
  // Choices seen on the page; a reload or another page loses them.
  private readonly chosen = new Set<number>();
  private lost = 0;

  private readonly at = computed(() => {
    const run = this.flows.running();
    return run && !run.paused ? `${run.flow.id}:${run.at}` : null;
  });
  protected readonly last = computed(() => {
    const run = this.flows.running();
    return !!run && run.at === run.flow.steps.length - 1;
  });
  protected named(message: Message, record: string) {
    return this.t()(message)
      .replace('{action}', () => this.action())
      .replace('{record}', () => record)
      .replace('{company}', () => this.flows.company());
  }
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
      if (!this.at()) {
        this.here = '';
        this.chosen.clear();
        return;
      }
      untracked(() => {
        this.marked = null;
        this.lost = Date.now();
        this.failed.set(false);
        this.away.set(false);
        this.choose.set(false);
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
    if (!run || run.elsewhere || this.working()) return;
    if (!run.show || this.failed()) {
      if (run.step.input && !find(run.step)?.hasAttribute('data-chosen')) {
        this.choose.set(true);
        return;
      }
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
      // What the person chose stays.
      if (!step.input || !place.hasAttribute('data-chosen'))
        await step.fill?.(this.hands, place);
      await wait(400);
      return;
    }
    const end = Date.now() + 30000;
    while (!find(following)) {
      if (Date.now() > end) throw new Error('not saved');
      await this.stillHere();
      const here = find(step);
      if (here) {
        await step.fill?.(this.hands, here);
        await wait(700);
        await this.stillHere();
        const button = command(here);
        if (button && !button.matches(':disabled')) button.click();
      }
      await wait(1200);
    }
  }

  /** Never fills in or saves in another company or record. */
  private async stillHere() {
    // Following a saved step to its new record takes a moment.
    if (this.flows.running()?.elsewhere) await wait(300);
    const run = this.flows.running();
    if (!run || run.elsewhere) throw new Error('left the flow');
  }

  private unmark() {
    if (this.marked) this.lost = Date.now();
    this.marked = null;
    if (this.box()) this.box.set(null);
    if (this.place()) this.place.set(null);
  }

  /** After a reload the choices of a form are gone: the first step whose
   * choice is missing, since the last one that saved. */
  private missing(steps: readonly FlowStep[], at: number) {
    for (let index = at - 1; index >= 0 && !steps[index].saves; index--) {
      if (!steps[index].input) continue;
      const place = find(steps[index]);
      if (place?.hasAttribute('data-chosen')) this.chosen.add(index);
    }
    return steps.findIndex(
      (step, index) =>
        index < at &&
        step.input &&
        !this.chosen.has(index) &&
        !steps.slice(index, at).some((later) => later.saves) &&
        !!find(step),
    );
  }

  /** Keeps the mark and the card at the place while the page moves. */
  private follow() {
    const run = this.flows.running();
    if (!run || run.paused) return;
    const path = this.flows.path();
    if (run.elsewhere) {
      // Only a step that saves leads on, straight from the flow's own page.
      if (
        run.onward &&
        run.step.saves &&
        this.here === run.page &&
        (this.working() || this.failed() || !run.show)
      ) {
        this.here = path;
        this.flows.at(path);
        return;
      }
      this.here = '';
      this.chosen.clear();
      this.unmark();
      this.lost = Date.now();
      this.away.set(false);
      return;
    }
    this.here = path;
    const missing = this.missing(run.flow.steps, run.at);
    if (missing >= 0 && !this.working()) {
      this.flows.go(missing);
      return;
    }
    if (run.step.saves && !this.working() && (!run.show || this.failed())) {
      if (find(run.flow.steps[run.at + 1])) {
        this.flows.go(run.at + 1);
        return;
      }
    }
    this.join();
    const target = find(run.step);
    if (!target) {
      this.unmark();
      if (!this.working() && Date.now() - this.lost > 2500) this.away.set(true);
      return;
    }
    if (this.away()) this.away.set(false);
    if (target !== this.marked) {
      this.marked = target;
      // In the middle, unless the card then has no room above or below it.
      const room = (window.innerHeight - target.offsetHeight) / 2;
      const needed = (this.card()?.nativeElement.offsetHeight ?? 0) + 40;
      target.scrollIntoView({ block: room < needed ? 'start' : 'center' });
    }
    this.flows.at(path, heading(path));
    this.action.set(command(target)?.innerText.trim() ?? '');
    if (this.choose() && target.hasAttribute('data-chosen'))
      this.choose.set(false);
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

  /** The card belongs to an open dialog: it lies above it, and a click on it
   * is not a click beside the dialog, which would close it. */
  private join() {
    const card = this.card()?.nativeElement;
    const dialogs = document.querySelectorAll(
      '.cdk-overlay-pane:has([role=dialog])',
    );
    const place = [...dialogs].at(-1) ?? this.host;
    if (card && card.parentElement !== place) place.append(card);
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
