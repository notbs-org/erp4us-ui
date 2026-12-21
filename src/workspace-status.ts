import { ActionIcon } from './action-icon';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  LucideInfo,
  LucideLogIn,
  LucideRotateCw,
  LucideTriangleAlert,
} from '@lucide/angular';
import { ApplicationHealth } from './application-health';
import { ArticleApi } from './article-api';
import { BrowserIdentity } from './browser-identity';
import { BuildDetails } from './build-details';
import { Preferences } from './preferences';
import { recordReturnTarget } from './record-links';
import { WorkspaceNotificationInbox } from './workspace-notification-inbox';
import { WorkspaceNotifications } from './workspace-notifications';

@Component({
  selector: 'footer[nabsWorkspaceStatus]',
  imports: [
    ActionIcon,
    NgTemplateOutlet,
    RouterLink,
    LucideInfo,
    LucideLogIn,
    LucideRotateCw,
    LucideTriangleAlert,
    WorkspaceNotificationInbox,
    BuildDetails,
  ],
  template: `
    <ng-template #metadata>
      <nabs-build-details />
    </ng-template>
    <div class="status-metadata desktop-status">
      <ng-container *ngTemplateOutlet="metadata" />
    </div>
    <div class="status-observations">
      @if (health.allowed()) {
        <a
          routerLink="/administration"
          fragment="application-health"
          class="health-link"
        >
          @if (healthLabel() === 'shellHealthWarning') {
          } @else {}
          {{ t()(healthLabel()) }}
        </a>
        @if (relayStale()) {
          <span class="relay-warning">
            <svg lucideTriangleAlert aria-hidden="true"></svg>
            {{ t()('shellRelayWarning') }}
          </span>
        }
      }
      <div class="session-status">
        <span aria-live="polite" aria-atomic="true">
          @if (api.accessExpired()) {
            {{
              t()(
                identity.canRenew()
                  ? 'shellAccessRenewalRequired'
                  : 'shellAccessExpired'
              )
            }}
          } @else if (api.accessExpiring()) {
            {{ t()('shellAccessExpiring') }}
          }
        </span>
        @if (api.accessExpired() || api.accessExpiring()) {
          @if (identity.canRenew()) {
            <button
              type="button"
              class="tertiary icon-button"
              [title]="t()('shellRenewAccess')"
              [attr.aria-label]="t()('shellRenewAccess')"
              (click)="identity.renew()"
            >
              <svg lucideRotateCw aria-hidden="true"></svg>
            </button>
          } @else {
            <a
              class="button tertiary icon-button"
              routerLink="/local-access"
              [queryParams]="accessQuery()"
              [title]="t()('workspaceAccess')"
              [attr.aria-label]="t()('workspaceAccess')"
            >
              <svg lucideLogIn aria-hidden="true"></svg>
            </a>
          }
        }
      </div>
    </div>
    <button
      #detailsToggle
      type="button"
      class="mobile-status"
      aria-controls="workspace-status-details"
      [attr.aria-expanded]="detailsOpen()"
      [attr.aria-label]="t()('shellStatusDetails')"
      [title]="t()('shellStatusDetails')"
      (click)="detailsOpen.set(!detailsOpen())"
      (keydown.escape)="closeDetails(detailsToggle)"
    >
      <svg lucideInfo aria-hidden="true"></svg>
    </button>
    <div
      class="mobile-status status-details"
      id="workspace-status-details"
      [hidden]="!detailsOpen()"
      (keydown.escape)="closeDetails(detailsToggle)"
    >
      <div class="status-metadata">
        <ng-container *ngTemplateOutlet="metadata" />
      </div>
      <span>{{ t()('shellNotifications') }}: {{ countLabel() }}</span>
    </div>
    <div class="notifications-control">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-controls="workspace-notifications"
        aria-describedby="workspace-notification-count"
        [title]="countLabel()"
        (click)="openNotifications(drawer)"
        (keydown.escape)="closeDetails(detailsToggle)"
      >
        <nabs-action-icon action="notifications" />
        <span class="desktop-status">{{ t()('shellNotifications') }}</span>
        @if (compactCount(); as count) {
          <span class="mobile-status">{{ count }}</span>
        }
      </button>
      <span id="workspace-notification-count">{{ countLabel() }}</span>
    </div>
    <dialog
      #drawer
      id="workspace-notifications"
      aria-labelledby="workspace-notifications-title"
      (cancel)="inboxOpen.set(false)"
    >
      <div class="panel-heading">
        <h2 id="workspace-notifications-title">
          {{ t()('shellNotifications') }}
        </h2>
        <button
          type="button"
          class="icon-button"
          autofocus
          [title]="t()('shellClose')"
          [attr.aria-label]="t()('shellClose')"
          (click)="closeNotifications(drawer)"
        >
          <nabs-action-icon action="cancel" />
        </button>
      </div>
      @if (inboxOpen()) {
        <nabs-workspace-notification-inbox
          (evidenceOpened)="closeNotifications(drawer)"
        />
      }
    </dialog>
    <div class="toasts" role="status" aria-live="polite">
      @for (toast of notifications.toasts(); track toast.id) {
        <div class="toast">
          <nabs-action-icon action="notifications" />
          <span>{{ notifications.text(toast) }}</span>
          <button
            type="button"
            class="icon-button"
            [title]="t()('inboxShow')"
            [attr.aria-label]="t()('inboxShow')"
            (click)="notifications.dismiss(toast.id); openNotifications(drawer)"
          >
            <nabs-action-icon action="open" />
          </button>
          <button
            type="button"
            class="icon-button"
            [title]="t()('shellClose')"
            [attr.aria-label]="t()('shellClose')"
            (click)="notifications.dismiss(toast.id)"
          >
            <nabs-action-icon action="cancel" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .status-metadata,
    .status-observations,
    .session-status {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
    }

    .status-observations {
      flex: 1;
    }

    .session-status:not(:has(a, button)) {
      display: contents;
    }

    .session-status > span:empty {
      position: absolute;
    }

    .health-link,
    .relay-warning {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }

    .health-link {
      min-block-size: 24px;
    }

    .relay-warning {
      color: var(--warning);
    }

    dialog {
      margin: 6rem auto auto;
      inline-size: min(44rem, calc(100vw - 2rem));
      max-block-size: calc(100dvh - 8rem);
      background: var(--surface);
      color: var(--ink);
      border: var(--border-width) solid var(--edge-strong);
      border-radius: var(--radius-lg);
      box-shadow: 0 1.5rem 3rem rgb(0 0 0 / 0.25);
      padding: var(--space-4);
      font-size: 1rem;
    }

    .panel-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
    }

    .panel-heading h2 {
      margin: 0;
    }

    .toasts {
      position: fixed;
      inset-block-end: 3.5rem;
      inset-inline-end: var(--space-4);
      z-index: 50;
      display: grid;
      gap: var(--space-2);
      inline-size: min(24rem, calc(100vw - 2rem));
    }

    .toasts:empty {
      display: none;
    }

    .toast {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      background: var(--surface);
      color: var(--ink);
      border: var(--border-width) solid var(--edge-strong);
      border-radius: var(--radius-md);
      box-shadow: 0 0.75rem 1.5rem rgb(0 0 0 / 0.2);
    }

    .toast span {
      flex: 1;
      font-size: 0.9375rem;
    }

    dialog::backdrop {
      background: color-mix(in srgb, var(--bg) 75%, transparent);
    }

    .mobile-status {
      display: none;
    }

    .notifications-control {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-1) var(--space-2);
    }

    @media (max-width: 760px) {
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto;
      }

      .desktop-status {
        display: none;
      }

      .notifications-control .desktop-status {
        display: inline;
      }

      button.mobile-status {
        display: inline-flex;
      }

      button,
      .health-link {
        min-block-size: max(var(--control), 44px);
      }

      button {
        min-inline-size: 44px;
        justify-content: center;
      }

      .status-observations {
        align-content: center;
        overflow-wrap: anywhere;
      }

      .status-details {
        display: grid;
        grid-column: 1 / -1;
        grid-row: 2;
        justify-items: start;
        gap: var(--space-2);
        max-block-size: 30dvh;
        overflow: auto;
        padding: var(--space-2);
        border-block-start: var(--border-width) solid var(--edge);
      }

      .notifications-control .mobile-status {
        display: inline;
      }

      #workspace-notification-count {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
    }
  `,
})
export class WorkspaceStatus {
  protected readonly api = inject(ArticleApi);
  protected readonly identity = inject(BrowserIdentity);
  private readonly router = inject(Router);
  protected accessQuery() {
    return { returnTo: recordReturnTarget(this.router.url) ?? undefined };
  }
  readonly health = inject(ApplicationHealth);
  private readonly preferences = inject(Preferences);
  readonly t = this.preferences.t;
  protected readonly notifications = inject(WorkspaceNotifications);
  protected readonly compactCount = computed(() => {
    const count = this.notifications.count();
    return count.kind === 'count'
      ? `${new Intl.NumberFormat(this.preferences.locale()).format(count.unread)}${count.truncated ? '+' : ''}`
      : null;
  });
  protected readonly countLabel = computed(() => {
    const count = this.notifications.count();
    const t = this.t();
    switch (count.kind) {
      case 'count':
        return t(
          count.truncated
            ? 'notificationsLimitedCount'
            : 'notificationsUnreadCount',
        ).replace(
          '{count}',
          new Intl.NumberFormat(this.preferences.locale()).format(count.unread),
        );
      case 'disabled':
        return t('notificationsDisabled');
      case 'denied':
        return t('notificationsDenied');
      case 'loading':
        return t('notificationsLoading');
      case 'unknown':
        return t('notificationsUnknown');
      case 'unavailable':
        return t('notificationsUnavailable');
    }
  });
  readonly detailsOpen = signal(false);
  protected readonly inboxOpen = signal(false);
  readonly healthLabel = this.health.label;
  readonly relayStale = computed(() => {
    const state = this.health.state();
    return (
      state.kind === 'observed' &&
      state.report.article_relay_heartbeat?.state === 'stale'
    );
  });

  closeDetails(toggle: HTMLButtonElement): void {
    if (!this.detailsOpen()) return;
    this.detailsOpen.set(false);
    toggle.focus();
  }

  protected openNotifications(drawer: HTMLDialogElement): void {
    this.notifications.refreshCount();
    this.inboxOpen.set(true);
    drawer.showModal();
  }

  protected closeNotifications(drawer: HTMLDialogElement): void {
    this.inboxOpen.set(false);
    drawer.close();
  }
}
