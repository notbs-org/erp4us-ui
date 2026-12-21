import { ActionIcon, type ActionName } from './action-icon';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import type { PlanSelection } from './material-shortages-api';
import type { OwnerText } from './record-file-api';
import { recordTitle } from './record-texts';
import { taskLink } from './workspace-tasks-api';
import { RouterLink } from '@angular/router';
import { ArticleApi } from './article-api';
import { materialShortagesRoute } from './material-shortages-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';
import { Feedback } from './ui';
import {
  advanceNotificationState,
  readNotificationPage,
  type NotificationPage,
  type NotificationSettings,
  type NotificationUpdate,
  type WorkspaceNotification,
} from './workspace-notifications-api';
import { WorkspaceNotifications } from './workspace-notifications';

type Action = {
  result: 'pending' | 'confirmed' | 'denied' | 'missing' | 'unconfirmed';
  state: NotificationUpdate;
};

const stateLabels: Record<WorkspaceNotification['state'], Message> = {
  unread: 'notificationsUnread',
  read: 'notificationsRead',
  acknowledged: 'notificationsAcknowledged',
};

const icons: Record<string, ActionName> = {
  'inventory.material-shortage': 'warning',
  'task.taken-over': 'takeOver',
  'task.back-to-area': 'absent',
  'sales-order.blocked': 'stop',
  'sales-order.at-risk': 'warning',
  'purchase-order.confirmed': 'confirm',
  'purchase-order.overdue': 'late',
  'sales-invoice.overdue': 'invoice',
  'mail.high-priority': 'mail',
  'mail.assigned': 'link',
  'assistant.proposal-ready': 'prepare',
  'export.finished': 'download',
};

/** Which kinds the person wants, toasts and browser notifications. */
@Component({
  selector: 'nabs-notification-settings',
  imports: [ActionIcon, Feedback, HlmButtonImports, HlmCheckbox],
  template: `
    <div class="toolbar">
      <button
        hlmBtn
        variant="outline"
        size="icon-sm"
        type="button"
        autofocus
        [attr.aria-label]="t()('inboxBack')"
        [title]="t()('inboxBack')"
        (click)="closed.emit()"
      >
        <nabs-action-icon action="back" />
      </button>
      <h3>{{ t()('inboxSettings') }}</h3>
    </div>
    <p class="hint">{{ t()('inboxSettingsHelp') }}</p>
    @if (draft(); as settings) {
      <ul class="kinds">
        @for (kind of settings.kinds; track kind.code) {
          <li>
            <label>
              <hlm-checkbox
                [checked]="kind.enabled"
                (checkedChange)="toggle(kind.code, $event)"
              />
              {{ kindLabel(kind.code) }}
            </label>
          </li>
        }
      </ul>
      <ul class="kinds">
        <li>
          <label>
            <hlm-checkbox
              [checked]="settings.toasts"
              (checkedChange)="change({ toasts: $event })"
            />
            {{ t()('inboxToasts') }}
          </label>
        </li>
        @if (browserSupported) {
          <li>
            <label>
              <hlm-checkbox
                [checked]="settings.browser"
                (checkedChange)="browser($event)"
              />
              {{ t()('inboxBrowser') }}
            </label>
          </li>
        }
      </ul>
      @if (blocked()) {
        <nabs-feedback [message]="t()('inboxBrowserBlocked')" />
      }
    } @else {
      <nabs-feedback [message]="t()('notificationsLoading')" />
    }
    <nabs-feedback
      [tone]="notice() === 'inboxSettingsFailed' ? 'error' : 'neutral'"
      [message]="notice() ? t()(notice()!) : ''"
    />
  `,
  styles: `
    :host {
      display: block;
    }
    .toolbar {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
    h3 {
      margin: 0;
      font-size: 1rem;
    }
    .hint {
      font-size: 0.875rem;
    }
    .kinds {
      list-style: none;
      margin: 0 0 var(--space-3);
      padding: 0;
      display: grid;
      gap: var(--space-2);
    }
    label {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      cursor: pointer;
    }
  `,
})
export class NotificationSettingsPanel {
  private readonly notifications = inject(WorkspaceNotifications);
  protected readonly t = inject(Preferences).t;
  readonly closed = output<void>();
  protected readonly draft = linkedSignal(() => this.notifications.settings());
  protected readonly notice = signal<Message | null>(null);
  protected readonly browserSupported = typeof Notification !== 'undefined';
  protected readonly blocked = signal(
    this.browserSupported && Notification.permission === 'denied',
  );

  protected kindLabel(code: string) {
    const key = `inboxKind_${code}` as Message;
    const label = this.t()(key);
    return label === key ? code : label;
  }

  protected toggle(code: string, enabled: boolean) {
    const settings = this.draft();
    if (!settings) return;
    void this.store({
      ...settings,
      kinds: settings.kinds.map((kind) =>
        kind.code === code ? { ...kind, enabled } : kind,
      ),
    });
  }

  protected change(part: Partial<NotificationSettings>) {
    const settings = this.draft();
    if (settings) void this.store({ ...settings, ...part });
  }

  /** Browser notifications only after the person allows them here. */
  protected async browser(on: boolean) {
    if (on && Notification.permission !== 'granted') {
      const permission = await Notification.requestPermission();
      this.blocked.set(permission === 'denied');
      if (permission !== 'granted') {
        this.draft.set(this.notifications.settings());
        return;
      }
    }
    this.change({ browser: on });
  }

  private async store(settings: NotificationSettings) {
    this.draft.set(settings);
    this.notice.set(null);
    const saved = await this.notifications.save(settings);
    this.notice.set(saved ? 'inboxSettingsSaved' : 'inboxSettingsFailed');
    if (!saved) this.draft.set(this.notifications.settings());
  }
}

@Component({
  selector: 'nabs-workspace-notification-inbox',
  imports: [
    ActionIcon,
    HlmButtonImports,
    NotificationSettingsPanel,
    RouterLink,
    Feedback,
  ],
  template: `
    @if (access().kind === 'disabled') {
      <p>{{ t()('notificationsDisabled') }}</p>
    } @else if (access().kind === 'unknown') {
      <p>{{ t()('notificationsUnknown') }}</p>
    } @else if (access().kind === 'denied') {
      <p>{{ t()('notificationsDenied') }}</p>
    } @else if (settingsOpen()) {
      <nabs-notification-settings (closed)="settingsOpen.set(false)" />
    } @else {
      <div class="toolbar">
        <p class="hint">{{ t()('inboxKeyboard') }}</p>
        <button
          #refresh
          hlmBtn
          variant="outline"
          size="icon-sm"
          type="button"
          [attr.aria-label]="t()('notificationsRefresh')"
          [title]="t()('notificationsRefresh')"
          [attr.aria-disabled]="busy() || null"
          (click)="reload()"
        >
          <nabs-action-icon action="retry" />
        </button>
        @if (unread().length) {
          <button
            hlmBtn
            variant="outline"
            size="icon-sm"
            type="button"
            [attr.aria-label]="t()('inboxMarkAllRead')"
            [title]="t()('inboxMarkAllRead')"
            [attr.aria-disabled]="busy() || null"
            (click)="markAll(refresh)"
          >
            <nabs-action-icon action="check" />
          </button>
        }
        <button
          hlmBtn
          variant="outline"
          size="icon-sm"
          type="button"
          [attr.aria-label]="t()('inboxSettings')"
          [title]="t()('inboxSettings')"
          (click)="settingsOpen.set(true)"
        >
          <nabs-action-icon action="settings" />
        </button>
      </div>
      <nabs-feedback [message]="actionMessage()" />
      <nabs-feedback [message]="pageMessage()" />
      @let current = result();
      @if (current?.kind === 'page' && current?.items?.length) {
        <ul class="alerts" (keydown)="move($event)">
          @for (item of current.items; track item.id) {
            <li
              class="alert"
              [class.unread]="item.state === 'unread'"
              [attr.data-code]="item.code"
            >
              <nabs-action-icon
                class="kind"
                [class.warning]="item.severity === 'warning'"
                [action]="icon(item)"
              />
              <div class="body">
                <h3 [id]="'notification-' + item.id">
                  @if (item.state === 'unread') {
                    <span class="dot" aria-hidden="true"></span>
                  }
                  @if (item.kind === 'shortage') {
                    {{ t()('notificationsShortage') }}
                  } @else {
                    <bdi>{{ text(item.title) }}</bdi>
                  }
                </h3>
                @if (item.kind === 'shortage') {
                  <p>{{ uncoveredLabel(item.uncoveredMaterials) }}</p>
                  <p class="plan-reference">
                    {{ t()('shortagesPlanId') }}:
                    <code>{{ item.evidence.plan }}</code>
                  </p>
                } @else if (item.detail) {
                  <p>
                    <bdi>{{ text(item.detail) }}</bdi>
                  </p>
                }
                <p class="meta">
                  <span class="sr-only">{{
                    t()(stateLabels[item.state])
                  }}</span>
                  <time [attr.datetime]="item.occurredAt">{{
                    dateLabel(item.occurredAt)
                  }}</time>
                </p>
              </div>
              <div class="actions">
                @if (item.kind === 'shortage') {
                  <a
                    hlmBtn
                    size="sm"
                    class="no-underline"
                    data-open
                    [routerLink]="evidenceLink(item.evidence)"
                    [queryParams]="scopeQuery()"
                    [attr.aria-describedby]="'notification-' + item.id"
                    (click)="follow($event)"
                    ><nabs-action-icon action="review" />
                    {{ t()('notificationsEvidence') }}
                  </a>
                } @else if (link(item); as target) {
                  <a
                    hlmBtn
                    size="sm"
                    class="no-underline"
                    data-open
                    [routerLink]="target.route"
                    [queryParams]="target.queryParams"
                    [attr.aria-describedby]="'notification-' + item.id"
                    (click)="follow($event)"
                    ><nabs-action-icon action="open" />
                    {{ t()('inboxOpen') }}
                  </a>
                }
                @if (item.state === 'unread') {
                  <button
                    hlmBtn
                    variant="ghost"
                    size="icon-sm"
                    type="button"
                    data-open
                    [title]="t()('notificationsMarkRead')"
                    [attr.aria-label]="t()('notificationsMarkRead')"
                    [attr.aria-disabled]="busy() || null"
                    [attr.aria-describedby]="'notification-' + item.id"
                    (click)="advance(item, 'read', refresh)"
                  >
                    <nabs-action-icon action="check" />
                  </button>
                }
                @if (item.state !== 'acknowledged') {
                  <button
                    hlmBtn
                    variant="ghost"
                    size="icon-sm"
                    type="button"
                    [title]="t()('notificationsAcknowledge')"
                    [attr.aria-label]="t()('notificationsAcknowledge')"
                    [attr.aria-disabled]="busy() || null"
                    [attr.aria-describedby]="'notification-' + item.id"
                    (click)="advance(item, 'acknowledged', refresh)"
                  >
                    <nabs-action-icon action="finish" />
                  </button>
                }
              </div>
            </li>
          }
        </ul>
      }
      @if (canGoBack() || (current?.kind === 'page' && current?.nextCursor)) {
        <div class="controls">
          @if (canGoBack()) {
            <button
              hlmBtn
              variant="outline"
              size="sm"
              type="button"
              [attr.aria-disabled]="busy() || null"
              (click)="previous(refresh)"
            >
              <nabs-action-icon action="back" />
              {{ t()('notificationsPrevious') }}
            </button>
          }
          @if (current?.kind === 'page' && current?.nextCursor; as cursor) {
            <button
              hlmBtn
              variant="outline"
              size="sm"
              type="button"
              [attr.aria-disabled]="busy() || null"
              (click)="next(cursor, refresh)"
            >
              <nabs-action-icon action="next" />
              {{ t()('notificationsNext') }}
            </button>
          }
        </div>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      --action-icon-size: 1.1rem;
    }
    .toolbar {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
    .toolbar {
      margin-block-end: var(--space-2);
    }
    .hint {
      flex: 1;
      margin: 0;
      font-size: 0.8125rem;
      opacity: 0.75;
    }
    .alerts {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: 0;
      border: var(--border-width) solid var(--edge);
      border-radius: var(--radius-lg);
      overflow: hidden;
    }
    .alert {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: var(--space-2) var(--space-3);
      padding: var(--space-2) var(--space-3);
    }
    .alert + .alert {
      border-block-start: var(--border-width) solid var(--edge);
    }
    .alert.unread {
      background: color-mix(in srgb, var(--primary, #2563eb) 6%, transparent);
    }
    .alert .kind {
      flex: none;
      margin-block-start: 2px;
      color: var(--primary, currentColor);
    }
    .alert .kind.warning {
      color: var(--warning);
    }
    .body {
      min-inline-size: 0;
      flex: 1 1 12rem;
    }
    .body p {
      margin-block: 2px 0;
      font-size: 0.875rem;
      overflow-wrap: anywhere;
    }
    .body .meta {
      font-size: 0.8125rem;
      color: var(--muted-foreground, inherit);
    }
    .alerts h3 {
      margin: 0;
      font-size: 0.9375rem;
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    .dot {
      display: inline-block;
      inline-size: 0.5rem;
      block-size: 0.5rem;
      margin-inline-end: var(--space-2);
      border-radius: 50%;
      background: var(--accent, currentColor);
      vertical-align: middle;
    }
    .actions {
      flex: none;
      margin-inline-start: auto;
      display: flex;
      align-items: center;
      gap: var(--space-1);
    }
    .plan-reference {
      overflow-wrap: anywhere;
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
      margin-block-start: var(--space-2);
    }
    @media (max-width: 760px) {
      button,
      a {
        min-block-size: max(var(--control), 44px);
      }
    }
  `,
})
export class WorkspaceNotificationInbox {
  private readonly notifications = inject(WorkspaceNotifications);
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly access = this.notifications.access;
  protected readonly stateLabels = stateLabels;
  readonly evidenceOpened = output<void>();
  protected readonly settingsOpen = signal(false);
  protected readonly unread = computed(() => {
    const result = this.result();
    return result?.kind === 'page'
      ? result.items.filter((item) => item.state === 'unread')
      : [];
  });

  protected readonly scopeQuery = computed(() => {
    const access = this.access();
    return recordScopeQuery(
      access.kind === 'allowed' ? access.grant : undefined,
    );
  });
  private readonly cursors = linkedSignal({
    source: this.access,
    computation: (): (string | null)[] => [null],
  });
  protected readonly canGoBack = computed(() => this.cursors().length > 1);
  protected readonly result = linkedSignal({
    source: this.cursors,
    computation: (): NotificationPage | null => null,
  });
  private readonly action = linkedSignal({
    source: this.access,
    computation: (): Action | null => null,
  });
  private pendingUpdate?: AbortController;
  protected readonly busy = computed(
    () => this.result() === null || this.action()?.result === 'pending',
  );
  protected readonly pageMessage = computed(() => {
    const t = this.t();
    const result = this.result();
    switch (result?.kind) {
      case 'denied':
        return t('notificationsDenied');
      case 'unavailable':
        return t('notificationsUnavailable');
      case 'page':
        return result.items.length
          ? ''
          : t(
              this.canGoBack()
                ? 'notificationsEmptyPage'
                : 'notificationsEmpty',
            );
      default:
        return t('notificationsLoadingPage');
    }
  });
  protected readonly actionMessage = computed(() => {
    const t = this.t();
    const action = this.action();
    switch (action?.result) {
      case 'pending':
        return t('notificationsSaving');
      case 'confirmed':
        return t(
          action.state === 'read'
            ? 'notificationsReadSaved'
            : 'notificationsAckSaved',
        );
      case 'denied':
        return t('notificationsActionDenied');
      case 'missing':
        return t('notificationsActionMissing');
      case 'unconfirmed':
        return t('notificationsActionUnconfirmed');
      default:
        return '';
    }
  });
  private readonly date = computed(
    () =>
      new Intl.DateTimeFormat(this.preferences.locale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
  );
  private readonly number = computed(
    () => new Intl.NumberFormat(this.preferences.locale()),
  );

  constructor() {
    const destroy = inject(DestroyRef);
    destroy.onDestroy(() => this.pendingUpdate?.abort());
    effect((onCleanup) => {
      const access = this.access();
      onCleanup(() => this.pendingUpdate?.abort());
      if (access.kind !== 'allowed' || !this.api.credentialStillCurrent())
        return;
      const cursors = this.cursors();
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void readNotificationPage(
        this.api.requestHeaders(),
        controller.signal,
        cursors.at(-1) ?? null,
      ).then((result) => {
        if (
          !controller.signal.aborted &&
          access === this.access() &&
          cursors === this.cursors() &&
          this.api.credentialStillCurrent()
        )
          this.result.set(result);
      });
    });
  }

  protected dateLabel(value: string) {
    return this.date().format(Date.parse(value));
  }

  protected uncoveredLabel(count: number) {
    return this.t()(
      count === 1 ? 'notificationsOneMaterial' : 'notificationsManyMaterials',
    ).replace('{count}', this.number().format(count));
  }

  protected evidenceLink(plan: PlanSelection) {
    const { order, line, plan: id } = plan;
    return [materialShortagesRoute, order, line, id];
  }

  protected icon(item: WorkspaceNotification): ActionName {
    return icons[item.code] ?? 'notifications';
  }

  protected text(text: OwnerText) {
    return recordTitle(this.preferences.locale(), text);
  }

  protected link(item: WorkspaceNotification) {
    return item.kind === 'record'
      ? taskLink(item.record, this.scopeQuery())
      : null;
  }

  /** Opening an entry closes the popup; its state changes only by the
   * person's own command. */
  protected follow(event: MouseEvent) {
    if (
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    this.evidenceOpened.emit();
  }

  /** Arrow keys move between the entries' first actions. */
  protected move(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const list = event.currentTarget as HTMLElement;
    const entries = [...list.querySelectorAll<HTMLElement>('li')]
      .map((entry) => entry.querySelector<HTMLElement>('[data-open]'))
      .filter((target): target is HTMLElement => !!target);
    if (!entries.length) return;
    event.preventDefault();
    const current = entries.findIndex((target) =>
      target.closest('li')?.contains(document.activeElement),
    );
    const next =
      current < 0
        ? 0
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + entries.length) %
          entries.length;
    entries[next]?.focus();
  }

  protected async markAll(focus: HTMLButtonElement) {
    for (const item of this.unread()) await this.advance(item, 'read', focus);
  }

  protected reload() {
    if (this.busy()) return;
    this.action.set(null);
    this.cursors.set([null]);
    this.notifications.refreshCount();
  }

  protected previous(focus: HTMLButtonElement) {
    if (this.busy()) return;
    focus.focus();
    this.action.set(null);
    this.cursors.update((cursors) => cursors.slice(0, -1));
  }

  protected next(cursor: string, focus: HTMLButtonElement) {
    if (this.busy()) return;
    focus.focus();
    this.action.set(null);
    this.cursors.update((cursors) => [...cursors, cursor]);
  }

  protected async advance(
    item: WorkspaceNotification,
    state: NotificationUpdate,
    focus: HTMLButtonElement,
  ) {
    const access = this.access();
    if (
      access.kind !== 'allowed' ||
      this.busy() ||
      !this.api.credentialStillCurrent()
    )
      return;
    const controller = new AbortController();
    this.pendingUpdate = controller;
    this.action.set({ state, result: 'pending' });
    const result = await advanceNotificationState(
      this.api.requestHeaders(),
      controller.signal,
      item.id,
      state,
    );
    if (
      controller.signal.aborted ||
      access !== this.access() ||
      !this.api.credentialStillCurrent()
    )
      return;
    this.pendingUpdate = undefined;
    if (focus.ownerDocument.activeElement?.closest('.alerts')) focus.focus();
    this.action.set({ state, result });
    this.cursors.update((cursors) => [...cursors]);
    this.notifications.refreshCount();
  }
}
