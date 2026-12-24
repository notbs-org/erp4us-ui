import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { ActionIcon } from './action-icon';
import { DateField, isoDay } from './date-field';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';
import { WorkingTime } from './working-time';
import {
  clock,
  parseMinutes,
  workName,
  workOn,
  type WorkSubject,
} from './working-time-api';

/** What is corrected: an entry, or the work that runs now. */
export interface WorkToCorrect {
  id: string;
  subject: WorkSubject;
  day: string;
  minutes: number | null;
  note: string | null;
}

/** Adds time spent earlier, or corrects what was recorded. */
@Component({
  selector: 'nabs-working-time-form',
  imports: [
    ActionIcon,
    DateField,
    Feedback,
    HlmButton,
    HlmDialogImports,
    HlmInput,
    HlmLabel,
    ReactiveFormsModule,
  ],
  template: `
    <hlm-dialog>
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>
            {{ t()(item() ? 'workingTimeEdit' : 'workingTimeAdd') }}
          </h2>
          @if (item() && item()?.minutes === null) {
            <p hlmDialogDescription>{{ t()('workingTimeOpenHint') }}</p>
          }
        </hlm-dialog-header>
        <form
          id="working-time-form"
          class="grid gap-3"
          (submit)="$event.preventDefault(); save()"
        >
          <div class="grid gap-1.5">
            <label hlmLabel for="working-time-what">{{
              t()('workingTimeOn')
            }}</label>
            <input
              hlmInput
              id="working-time-what"
              autocomplete="off"
              maxlength="200"
              required
              aria-describedby="working-time-what-hint"
              [formControl]="what"
            />
            <small id="working-time-what-hint" class="text-muted-foreground">{{
              t()('workingTimeWhatPlain')
            }}</small>
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            <div class="grid content-start gap-1.5">
              <label hlmLabel for="working-time-duration">{{
                t()('workingTimeDuration')
              }}</label>
              <input
                hlmInput
                id="working-time-duration"
                autocomplete="off"
                maxlength="16"
                required
                aria-describedby="working-time-duration-hint"
                [attr.aria-invalid]="!!said() && read() === null"
                [formControl]="duration"
              />
              <small
                id="working-time-duration-hint"
                class="text-muted-foreground"
                >{{
                  read()
                    ? clock(read()!) + ' h'
                    : t()('workingTimeDurationHint')
                }}</small
              >
            </div>
            <div class="grid content-start gap-1.5">
              <label hlmLabel for="working-time-day">{{
                t()('workingTimeDay')
              }}</label>
              <nabs-date-field inputId="working-time-day" [formControl]="day" />
            </div>
          </div>
          <div class="grid gap-1.5">
            <label hlmLabel for="working-time-note">{{
              t()('workingTimeNote')
            }}</label>
            <input
              hlmInput
              id="working-time-note"
              autocomplete="off"
              maxlength="200"
              [formControl]="note"
            />
          </div>
        </form>
        @if (problem(); as text) {
          <nabs-feedback tone="error" [message]="t()(text)" />
        }
        <hlm-dialog-footer>
          @if (item()) {
            <button
              hlmBtn
              type="button"
              variant="outline"
              class="sm:me-auto"
              [disabled]="busy()"
              (click)="remove()"
            >
              <nabs-action-icon action="delete" />
              {{ t()('workingTimeRemove') }}
            </button>
          }
          <button
            hlmBtn
            type="submit"
            form="working-time-form"
            [disabled]="busy()"
          >
            <nabs-action-icon action="save" />
            {{ t()('workingTimeSave') }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class WorkingTimeForm {
  private readonly work = inject(WorkingTime);
  private readonly dialog = viewChild.required(HlmDialog);
  protected readonly t = inject(Preferences).t;
  protected readonly clock = clock;
  protected readonly item = signal<WorkToCorrect | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<Message | null>(null);
  protected readonly what = new FormControl('', { nonNullable: true });
  protected readonly duration = new FormControl('', { nonNullable: true });
  protected readonly day = new FormControl('', { nonNullable: true });
  protected readonly note = new FormControl('', { nonNullable: true });
  protected readonly said = toSignal(this.duration.valueChanges, {
    initialValue: '',
  });
  protected readonly read = computed(() => parseMinutes(this.said()));
  /** Of the entry to add, kept while its outcome is open. */
  private id = crypto.randomUUID();

  /** Opens for an entry to correct, or empty for time to add. */
  open(item: WorkToCorrect | null = null, day = isoDay(new Date())) {
    this.id = crypto.randomUUID();
    this.item.set(item);
    this.problem.set(null);
    this.what.setValue(item ? workName(item.subject) : '');
    this.duration.setValue(item?.minutes ? clock(item.minutes) : '');
    this.day.setValue(item?.day ?? day);
    this.note.setValue(item?.note ?? '');
    this.dialog().open();
  }

  protected save() {
    if (this.busy()) return;
    const item = this.item();
    const minutes = this.read();
    const what = this.what.value.trim();
    const day = this.day.value;
    const note = this.note.value.trim();
    if (!minutes || !what || !day || this.day.invalid)
      return this.problem.set('workingTimeInvalid');
    if (!item)
      return void this.send(
        this.work.add({
          id: this.id,
          subject: workOn(what),
          day,
          minutes,
          ...(note ? { note } : {}),
        }),
      );
    const change = {
      ...(what === workName(item.subject) ? {} : { subject: workOn(what) }),
      ...(day === item.day ? {} : { day }),
      ...(minutes === item.minutes ? {} : { minutes }),
      ...(note === (item.note ?? '') ? {} : { note }),
    };
    if (!Object.keys(change).length) return this.dialog().close();
    return void this.send(this.work.correct(item.id, change));
  }

  protected remove() {
    const item = this.item();
    if (item) void this.send(this.work.correct(item.id, { minutes: 0 }));
  }

  private async send(write: Promise<Message | null>) {
    this.busy.set(true);
    this.problem.set(null);
    const problem = await write;
    this.busy.set(false);
    this.problem.set(problem);
    if (!problem) this.dialog().close();
  }
}
