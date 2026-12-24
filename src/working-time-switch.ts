import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmSeparator } from '@spartan-ng/helm/separator';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import { lookupDelay, lookupMinimum } from './lookup';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';
import { Values } from './values';
import { WorkingTime } from './working-time';
import {
  clock,
  sameWork,
  workKey,
  workLink,
  workName,
  workOn,
  type WorkSubject,
} from './working-time-api';
import { ordersOfCustomers } from './working-time-orders';

/** What runs now, and what else to work on: a number, a customer's order with
 * a click, one's own words, or something from before. */
@Component({
  selector: 'nabs-working-time-switch',
  imports: [
    ActionIcon,
    Feedback,
    HlmButton,
    HlmInput,
    HlmLabel,
    HlmSeparator,
    ReactiveFormsModule,
    RouterLink,
  ],
  host: { class: 'grid gap-3' },
  template: `
    @if (work.running(); as now) {
      <div class="grid gap-2">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 [overflow-wrap:anywhere]">
            @if (link(now.subject); as route) {
              <a
                class="font-semibold"
                [routerLink]="route"
                (click)="done.emit()"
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
    <form class="grid gap-1.5" (submit)="$event.preventDefault(); begin()">
      <label hlmLabel [for]="inputId()">{{ t()('workingTimeWhat') }}</label>
      <div class="flex gap-2">
        <input
          hlmInput
          [id]="inputId()"
          class="min-w-0 flex-1"
          autocomplete="off"
          maxlength="200"
          [placeholder]="
            t()(byCustomer() ? 'workingTimeWhatHint' : 'workingTimeWhatPlain')
          "
          [formControl]="what"
        />
        <button hlmBtn type="submit" variant="outline" [disabled]="busy()">
          <nabs-action-icon action="play" />
          {{ t()('workingTimeStart') }}
        </button>
      </div>
    </form>
    @if (meant().length) {
      @if (choose()) {
        <nabs-feedback [message]="t()('workingTimeChoose')" />
      }
      <div
        class="grid gap-1"
        role="group"
        [attr.aria-label]="t()('salesOrders')"
      >
        @for (subject of meant(); track key(subject)) {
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
              <span class="font-normal text-muted-foreground">{{
                subject.label
              }}</span>
            </span>
          </button>
        }
        <button
          hlmBtn
          type="button"
          variant="ghost"
          class="h-auto min-h-(--control) justify-start gap-2 px-2 text-start whitespace-normal"
          [disabled]="busy()"
          (click)="plain()"
        >
          <nabs-action-icon action="play" />
          <span class="min-w-0 [overflow-wrap:anywhere]">{{
            t()('workingTimeWithout').replace('{name}', said().trim())
          }}</span>
        </button>
      </div>
    }
    @if (problem(); as text) {
      <nabs-feedback tone="error" [message]="t()(text)" />
    }
    @if (work.recent().length && !meant().length) {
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
  `,
})
export class WorkingTimeSwitch {
  readonly inputId = input.required<string>();
  /** Something was begun or ended, or a record is opened. */
  readonly done = output<void>();
  protected readonly work = inject(WorkingTime);
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  private readonly format = inject(Values).format;
  protected readonly clock = clock;
  protected readonly name = workName;
  protected readonly key = workKey;
  protected readonly link = workLink;
  protected readonly busy = signal(false);
  protected readonly problem = signal<Message | null>(null);
  protected readonly what = new FormControl('', { nonNullable: true });
  protected readonly said = toSignal(this.what.valueChanges, {
    initialValue: '',
  });
  /** Orders of the customers whose name was typed. */
  protected readonly meant = signal<readonly WorkSubject[]>([]);
  /** The text whose orders were looked for. */
  private looked = '';
  /** Enter was pressed although several orders fit. */
  protected readonly choose = signal(false);
  protected readonly byCustomer = computed(
    () => this.api.canReadPartners() && this.api.canReadSales(),
  );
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

  constructor() {
    effect((cleanup) => {
      const text = this.said().trim();
      this.meant.set([]);
      this.choose.set(false);
      if (!this.mayMeanCustomer(text)) return;
      const controller = new AbortController();
      const wait = setTimeout(
        () => void this.look(text, controller.signal),
        lookupDelay,
      );
      cleanup(() => {
        clearTimeout(wait);
        controller.abort();
      });
    });
  }

  private mayMeanCustomer(text: string) {
    return (
      this.byCustomer() &&
      text.length >= lookupMinimum &&
      workOn(text).kind === 'other'
    );
  }

  private async look(text: string, signal: AbortSignal) {
    const orders = await ordersOfCustomers(
      text,
      this.api.requestHeaders(),
      signal,
      this.format().date,
    );
    if (signal.aborted || this.what.value.trim() !== text) return;
    this.looked = text;
    this.meant.set(orders);
  }

  /** A customer's name means their order, also when typed fast. */
  protected async begin() {
    const text = this.what.value.trim();
    if (!text || this.busy()) return;
    if (this.mayMeanCustomer(text) && this.looked !== text) {
      this.busy.set(true);
      await this.look(text, new AbortController().signal);
      this.busy.set(false);
      if (this.what.value.trim() !== text) return;
    }
    const [only, ...others] = this.meant();
    if (others.length) this.choose.set(true);
    else if (only) this.again(only);
    else this.plain();
  }

  protected plain() {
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
    this.done.emit();
  }
}
