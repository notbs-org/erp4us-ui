import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { toast } from '@spartan-ng/brain/sonner';
import { ArticleApi } from './article-api';
import { Preferences } from './preferences';
import { recordTitle } from './record-texts';
import {
  readNotificationCount,
  readNotificationPage,
  readNotificationSettings,
  saveNotificationSettings,
  type NotificationCount,
  type NotificationSettings,
  type WorkspaceNotification,
} from './workspace-notifications-api';

/** How often an open tab looks for new notifications. */
const POLL_MS = 60_000;
/** How long a toast stays. */
const TOAST_MS = 8_000;

/** The count for the footer bell, the person's settings, and toasts and
 * browser notifications for what arrived since the tab opened. Everything
 * is read with the person's own token; Registry derives the entries. */
@Injectable({ providedIn: 'root' })
export class WorkspaceNotifications {
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  readonly access = computed(() => {
    if (!this.api.signedIn()) return { kind: 'unknown' } as const;
    const grant = this.api.grant();
    if (!grant) return { kind: 'denied' } as const;
    return {
      kind: 'allowed',
      grant,
      context: this.api.scopedContext(),
    } as const;
  });
  private readonly revision = signal(0);
  private readonly countRequest = computed(() => ({
    access: this.access(),
    revision: this.revision(),
  }));
  private readonly result = linkedSignal<
    ReturnType<typeof this.countRequest>,
    NotificationCount | null
  >({
    source: this.countRequest,
    computation: () => null,
  });
  readonly count = computed(() => {
    const { access } = this.countRequest();
    return access.kind === 'allowed'
      ? (this.result() ?? { kind: 'loading' as const })
      : access;
  });

  /** The person's settings in this scope; null until read. */
  readonly settings = linkedSignal({
    source: this.access,
    computation: (): NotificationSettings | null => null,
  });
  /** Counts the requests to open the bell, e.g. from a toast. */
  readonly inboxRequests = signal(0);
  /** Toasts shown for new notifications in this scope. */
  private shown: string[] = [];
  /** Ids seen in this scope; only later ones are new. */
  private known: Set<string> | null = null;

  constructor() {
    effect((onCleanup) => {
      const request = this.countRequest();
      if (
        request.access.kind !== 'allowed' ||
        !this.api.credentialStillCurrent()
      )
        return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      const headers = untracked(() => this.api.requestHeaders());
      void readNotificationCount(headers, controller.signal).then((result) => {
        if (
          controller.signal.aborted ||
          request !== this.countRequest() ||
          !this.api.credentialStillCurrent()
        )
          return;
        const before = untracked(() => this.result());
        this.result.set(result);
        // More unread than before: look what is new.
        if (
          result.kind === 'count' &&
          (this.known === null ||
            before?.kind !== 'count' ||
            result.unread > before.unread)
        )
          void this.discover(headers, controller.signal);
      });
    });
    effect((onCleanup) => {
      const access = this.access();
      this.known = null;
      this.dismissToasts();
      if (access.kind !== 'allowed' || !this.api.credentialStillCurrent())
        return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void readNotificationSettings(
        untracked(() => this.api.requestHeaders()),
        controller.signal,
      ).then((settings) => {
        if (!controller.signal.aborted && settings) this.settings.set(settings);
      });
      // A tab in front checks now and then; one in the background too, so
      // browser notifications can tell the person.
      const timer = setInterval(() => this.refreshCount(), POLL_MS);
      onCleanup(() => clearInterval(timer));
    });
    inject(DestroyRef).onDestroy(() => this.dismissToasts());
  }

  refreshCount(): void {
    this.revision.update((revision) => revision + 1);
  }

  private dismissToasts() {
    for (const id of this.shown) toast.dismiss(id);
    this.shown = [];
  }

  /** Saves the person's choice; returns whether it was saved. */
  async save(settings: NotificationSettings): Promise<boolean> {
    if (this.access().kind !== 'allowed') return false;
    const saved = await saveNotificationSettings(
      this.api.requestHeaders(),
      AbortSignal.timeout(10_000),
      settings,
    );
    if (!saved) return false;
    this.settings.set(saved);
    this.refreshCount();
    return true;
  }

  /** The first page: unread entries not seen before are new. The first read
   * of a scope only learns what is there. */
  private async discover(headers: Record<string, string>, signal: AbortSignal) {
    const page = await readNotificationPage(headers, signal, null);
    if (signal.aborted || page.kind !== 'page') return;
    const first = this.known === null;
    const known = this.known ?? new Set<string>();
    const fresh = page.items.filter(
      (item) => item.state === 'unread' && !known.has(item.id),
    );
    for (const item of page.items) known.add(item.id);
    this.known = known;
    if (first || !fresh.length) return;
    const settings = this.settings();
    if (settings?.toasts ?? true) {
      const t = this.preferences.t();
      for (const item of fresh.slice(0, 3)) {
        this.shown = [...this.shown.slice(-9), item.id];
        toast(this.text(item), {
          id: item.id,
          duration: TOAST_MS,
          closeButton: true,
          action: {
            label: t('inboxShow'),
            onClick: () => this.inboxRequests.update((count) => count + 1),
          },
        });
      }
    }
    if (
      settings?.browser &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      document.visibilityState === 'hidden'
    )
      for (const item of fresh.slice(0, 3))
        new Notification(this.preferences.t()('inboxNew'), {
          body: this.text(item),
          tag: item.id,
        });
  }

  /** The entry's title in the person's language. */
  text(item: WorkspaceNotification): string {
    if (item.kind === 'record')
      return recordTitle(this.preferences.locale(), item.title);
    return this.preferences
      .t()(
        item.uncoveredMaterials === 1
          ? 'notificationsOneMaterial'
          : 'notificationsManyMaterials',
      )
      .replace('{count}', String(item.uncoveredMaterials));
  }
}
