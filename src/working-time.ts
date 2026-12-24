import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { ArticleApi } from './article-api';
import { CompanyFunctionsSetting } from './company-functions';
import { isoDay } from './date-field';
import type { Message } from './messages';
import type { OwnerWrite } from './owner-client';
import {
  addWork,
  correctWork,
  readWork,
  startWork,
  stopWork,
  workingTimeGrants,
  workKey,
  type RunningWork,
  type WorkEntry,
  type WorkLeft,
  type WorkOn,
  type WorkSubject,
} from './working-time-api';

const RECENT = 5;

/** What the signed-in person works on right now, for the header, the records
 * and the page of their times. */
@Injectable({ providedIn: 'root' })
export class WorkingTime {
  private readonly api = inject(ArticleApi);
  private readonly functions = inject(CompanyFunctionsSetting);
  private readonly granted = (permission: string) =>
    !!this.api.grant()?.permissions.includes(permission);
  /** The company records working time and the person may record theirs. */
  readonly available = computed(
    () =>
      this.functions.workingTime() && this.granted(workingTimeGrants.record),
  );
  readonly everybody = computed(() =>
    this.granted(workingTimeGrants.everybody),
  );
  readonly running = signal<RunningWork | null>(null);
  private readonly entries = signal<readonly WorkEntry[]>([]);
  /** What the person worked on lately, to go on with a click. */
  readonly recent = computed((): WorkSubject[] => {
    const running = this.running();
    const seen = new Set(running ? [workKey(running.subject)] : []);
    return this.entries()
      .map(({ subject }) => subject)
      .filter((subject) => {
        const key = workKey(subject);
        return !seen.has(key) && !!seen.add(key);
      })
      .slice(0, RECENT);
  });
  /** Counts up with every change, so lists and sums read again. */
  readonly changed = signal(0);
  private readonly now = signal(Date.now());
  readonly minutes = computed(() => {
    const running = this.running();
    return running
      ? Math.max(
          0,
          Math.round((this.now() - Date.parse(running.startedAt)) / 60_000),
        )
      : 0;
  });
  private controller = new AbortController();

  constructor() {
    const tick = setInterval(() => this.now.set(Date.now()), 15_000);
    // Another tab or the phone may have started something else.
    const back = () => {
      if (document.visibilityState === 'visible' && this.available())
        void this.read();
    };
    document.addEventListener('visibilitychange', back);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', back);
    });
    effect(() => {
      this.api.scopedContext();
      const available = this.available();
      untracked(() => {
        this.controller.abort();
        this.controller = new AbortController();
        this.running.set(null);
        this.entries.set([]);
        if (available) void this.read();
      });
    });
  }

  private call() {
    return {
      headers: this.api.requestHeaders(),
      signal: this.controller.signal,
    };
  }

  private async read() {
    if (!this.api.credentialStillCurrent()) return;
    const call = this.call();
    const found = await readWork({}, call);
    if (call.signal.aborted || found.kind !== 'ok') return;
    this.now.set(Date.now());
    this.running.set(found.value.running);
    this.entries.set(found.value.items);
  }

  /** Something changed elsewhere, e.g. through the assistant. */
  async refresh() {
    if (!this.available()) return;
    await this.read();
    this.changed.update((value) => value + 1);
  }

  /** Null when it worked, else what to tell the person. */
  start(subject: WorkOn) {
    return this.done(
      startWork(
        { id: crypto.randomUUID(), subject, day: isoDay(new Date()) },
        this.call(),
      ),
    );
  }

  stop() {
    return this.done(stopWork(this.call()));
  }

  add(work: { subject: WorkOn; day: string; minutes: number; note?: string }) {
    return this.done(
      addWork({ id: crypto.randomUUID(), ...work }, this.call()),
    );
  }

  correct(id: string, change: Parameters<typeof correctWork>[1]) {
    return this.done(correctWork(id, change, this.call()));
  }

  private async done(
    write: Promise<OwnerWrite<WorkLeft>>,
  ): Promise<Message | null> {
    const { signal } = this.controller;
    const result = await write;
    if (signal.aborted) return null;
    if (result.kind === 'ok') {
      this.now.set(Date.now());
      this.running.set(result.value.running);
      await this.refresh();
      return null;
    }
    return result.kind === 'missing'
      ? 'workingTimeUnknown'
      : result.kind === 'denied'
        ? 'workingTimeDenied'
        : result.kind === 'invalid'
          ? 'workingTimeInvalid'
          : 'workingTimeFailed';
  }
}
