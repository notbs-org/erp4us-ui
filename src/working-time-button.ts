import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';
import { WorkingTime } from './working-time';
import {
  clock,
  readWorkOnRecord,
  type WorkOnRecord,
  type WorkRecordKind,
} from './working-time-api';

/** On an order, an assembly order or a service case: "I am working on this",
 * and the hours spent on it so far. Nothing while the company does not
 * record working time. */
@Component({
  selector: 'nabs-working-time-button',
  imports: [ActionIcon, Feedback, HlmButton],
  host: { class: 'flex flex-wrap items-center gap-2 empty:hidden' },
  template: `
    @if (work.available()) {
      @if (spent(); as text) {
        <span
          class="text-sm text-muted-foreground tabular-nums"
          [title]="people()"
          >{{ text }}</span
        >
      }
      @if (here()) {
        <button
          hlmBtn
          type="button"
          variant="secondary"
          class="tabular-nums"
          [size]="size()"
          [disabled]="busy()"
          [title]="t()('workingTimeStopHint')"
          (click)="stop()"
        >
          <nabs-action-icon action="pause" />
          {{ t()('workingTimeStop') }} · {{ clock(work.minutes()) }}
        </button>
      } @else {
        <button
          hlmBtn
          type="button"
          variant="outline"
          [size]="size()"
          [disabled]="busy()"
          [attr.aria-label]="
            number() ? t()('workingTimeNow') + ': ' + number() : null
          "
          (click)="start()"
        >
          <nabs-action-icon action="play" />
          {{ t()('workingTimeNow') }}
        </button>
      }
      @if (problem(); as text) {
        <nabs-feedback tone="error" [message]="t()(text)" />
      }
    }
  `,
})
export class WorkingTimeButton {
  readonly kind = input.required<WorkRecordKind>();
  readonly record = input.required<string>();
  /** Told to screen readers where several records have this button. */
  readonly number = input<string>();
  readonly size = input<'default' | 'sm'>('default');
  private readonly api = inject(ArticleApi);
  protected readonly work = inject(WorkingTime);
  protected readonly t = inject(Preferences).t;
  protected readonly clock = clock;
  protected readonly busy = signal(false);
  protected readonly problem = signal<Message | null>(null);
  private readonly total = signal<WorkOnRecord | null>(null);
  protected readonly here = computed(
    () => this.work.running()?.subject.id === this.record(),
  );
  protected readonly spent = computed(() => {
    const minutes = this.total()?.minutes;
    return minutes
      ? this.t()('workingTimeBooked').replace('{time}', clock(minutes))
      : '';
  });
  protected readonly people = computed(() =>
    (this.total()?.people ?? [])
      .map(({ name, minutes }) => `${name}: ${clock(minutes)}`)
      .join('\n'),
  );

  constructor() {
    effect((cleanup) => {
      this.work.changed();
      const [kind, record] = [this.kind(), this.record()];
      if (!this.work.available()) return;
      const controller = new AbortController();
      cleanup(() => controller.abort());
      void readWorkOnRecord(kind, record, {
        headers: this.api.requestHeaders(),
        signal: controller.signal,
      }).then((read) => {
        if (!controller.signal.aborted)
          this.total.set(read.kind === 'ok' ? read.value : null);
      });
    });
  }

  protected start() {
    void this.send(
      this.work.start({ kind: this.kind(), id: this.record(), number: null }),
    );
  }

  protected stop() {
    void this.send(this.work.stop());
  }

  private async send(write: Promise<Message | null>) {
    this.busy.set(true);
    this.problem.set(await write);
    this.busy.set(false);
  }
}
