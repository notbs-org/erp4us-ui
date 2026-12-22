import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import {
  deleteApiAccess,
  readAccessRoles,
  readApiAccesses,
  rotateApiAccessSecret,
  type AccessCall,
  type AccessFailure,
  type AccessRole,
  type ApiAccess,
  type ApiSecret,
} from './access-api';
import { ActionIcon } from './action-icon';
import { accessContext, failureText } from './administration-access';
import { ADMINISTRATION_DETAILS_STYLE } from './administration-format';
import { ArticleApi } from './article-api';
import { ConfirmDialog } from './confirm-dialog';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { RecordCell, RecordList } from './record-list';
import { Feedback, ListPanel } from './ui';

type Notice = { tone: 'success' | 'error'; text: string };
type Step = { access: ApiAccess; action: 'rotate' | 'delete' };

/** The client ID, the secret and the token URL, each with a copy button. */
@Component({
  selector: 'nabs-api-secret',
  imports: [ActionIcon, HlmButtonImports, HlmTooltip],
  template: `
    <dl class="secret">
      @for (item of rows(); track item.key) {
        @let label = t()(item.key);
        <dt>{{ label }}</dt>
        <dd>
          <code>{{ item.value }}</code>
          <button
            hlmBtn
            size="icon-sm"
            variant="ghost"
            type="button"
            [hlmTooltip]="
              t()(copied() === item.key ? 'accessCopied' : 'accessCopy')
            "
            [attr.aria-label]="t()('accessCopy') + ' ' + label"
            (click)="copy(item.key, item.value)"
          >
            <nabs-action-icon
              [action]="copied() === item.key ? 'check' : 'copy'"
            />
          </button>
        </dd>
      }
    </dl>
  `,
  styles: `
    .secret {
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      gap: var(--space-2) var(--space-3);
      align-items: center;
      margin: 0;
    }
    dt {
      font-weight: 600;
    }
    dd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      margin: 0;
      padding: var(--space-1) var(--space-2);
      border: 1px solid var(--edge);
      border-radius: var(--radius);
      background: var(--surface);
    }
    code {
      overflow-wrap: anywhere;
      user-select: all;
    }
    @media (max-width: 480px) {
      .secret {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
})
export class ApiSecretView {
  protected readonly t = inject(Preferences).t;
  readonly secret = input.required<ApiSecret>();
  protected readonly copied = signal<string | null>(null);
  protected readonly rows = computed(
    () =>
      [
        { key: 'apiAccessClientId', value: this.secret().access.clientId },
        { key: 'apiAccessSecret', value: this.secret().secret },
        { key: 'apiAccessTokenUrl', value: this.secret().tokenUrl },
      ] as const satisfies readonly { key: Message; value: string }[],
  );

  protected async copy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      this.copied.set(key);
    } catch {
      this.copied.set(null);
    }
  }
}

/** API accesses: machine clients that sign in with client credentials and
 * act with the permissions of their roles (registry-access-v1). */
@Component({
  selector: 'nabs-administration-api-access',
  imports: [
    ActionIcon,
    ApiSecretView,
    ConfirmDialog,
    Feedback,
    HlmButtonImports,
    HlmDialogImports,
    HlmTooltip,
    ListPanel,
    RecordCell,
    RecordList,
  ],
  template: `
    @if (!context().granted) {
      <p class="card">{{ t()('accessNoGrant') }}</p>
    } @else {
      <section
        nabsListPanel
        headingId="api-access-title"
        aria-labelledby="api-access-title"
        [title]="t()('apiAccessList')"
      >
        @if (loadError(); as error) {
          <nabs-feedback tone="error" [message]="error" />
        } @else if (!accesses()) {
          <nabs-feedback [message]="t()('busy')" />
        } @else if (accesses()!.length) {
          <nabs-record-list
            [caption]="t()('apiAccessList')"
            [hideCaption]="true"
            [rows]="accesses()"
            key="id"
          >
            <ng-template
              [nabsCellOf]="accesses()"
              [sortValue]="(row) => row.name"
              nabsCell="apiAccessName"
              [label]="t()('apiAccessName')"
              let-row
            >
              <bdi>{{ row.name }}</bdi>
            </ng-template>
            <ng-template
              [nabsCellOf]="accesses()"
              [sortValue]="(row) => row.clientId"
              nabsCell="apiAccessClientId"
              [label]="t()('apiAccessClientId')"
              let-row
            >
              <code>{{ row.clientId }}</code>
            </ng-template>
            <ng-template
              [nabsCellOf]="accesses()"
              [sortValue]="(row) => roleNames(row.roles)"
              nabsCell="accessRoles"
              [label]="t()('accessRoles')"
              let-row
            >
              {{ roleNames(row.roles) }}
            </ng-template>
            <ng-template
              [nabsCellOf]="accesses()"
              [sortValue]="(row) => row.rotatedAt ?? row.createdAt"
              nabsCell="apiAccessCreated"
              [label]="t()('apiAccessCreated')"
              let-row
            >
              {{ when(row.createdAt) }}
              @if (row.rotatedAt) {
                <small class="block text-muted-foreground"
                  >{{ t()('apiAccessRotated') }}:
                  {{ when(row.rotatedAt) }}</small
                >
              }
            </ng-template>
            <ng-template
              [nabsCellOf]="accesses()"
              nabsCell="accessManage"
              [label]="t()('accessManage')"
              let-row
              hiddenLabel
            >
              <span class="row-actions">
                @let rotate = t()('apiAccessRotate');
                <button
                  hlmBtn
                  size="icon-sm"
                  variant="ghost"
                  type="button"
                  [hlmTooltip]="rotate"
                  [attr.aria-label]="rotate + ' ' + row.name"
                  [disabled]="busy()"
                  (click)="ask(row, 'rotate')"
                >
                  <nabs-action-icon action="lock" />
                </button>
                @let remove = t()('apiAccessDelete');
                <button
                  hlmBtn
                  size="icon-sm"
                  variant="ghost"
                  type="button"
                  class="text-destructive"
                  [hlmTooltip]="remove"
                  [attr.aria-label]="remove + ' ' + row.name"
                  [disabled]="busy()"
                  (click)="ask(row, 'delete')"
                >
                  <nabs-action-icon action="delete" />
                </button>
              </span>
            </ng-template>
          </nabs-record-list>
        } @else {
          <p>{{ t()('apiAccessNone') }}</p>
        }
        @if (notice(); as note) {
          <nabs-feedback [tone]="note.tone" [message]="note.text" />
        }
      </section>
    }
    <nabs-confirm-dialog #confirm (confirmed)="run($event)" />
    <hlm-dialog #dialog (closed)="secret.set(null)">
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="sm:max-w-xl"
        [closeLabel]="t()('shellClose')"
      >
        @if (secret(); as shown) {
          <hlm-dialog-header>
            <h2 hlmDialogTitle>
              {{
                t()('apiAccessSecretTitle').replace('{name}', shown.access.name)
              }}
            </h2>
            <p hlmDialogDescription>{{ t()('apiAccessSecretHelp') }}</p>
          </hlm-dialog-header>
          <nabs-api-secret [secret]="shown" />
          <hlm-dialog-footer>
            <button hlmBtn type="button" (click)="ctx.close()">
              <nabs-action-icon action="confirm" />
              {{ t()('apiAccessDone') }}
            </button>
          </hlm-dialog-footer>
        }
      </hlm-dialog-content>
    </hlm-dialog>
  `,
  styles: [
    ADMINISTRATION_DETAILS_STYLE,
    `
      :host {
        display: grid;
        gap: var(--content-gap);
      }
      .row-actions {
        display: inline-flex;
        gap: var(--space-1);
      }
    `,
  ],
})
export class AdministrationApiAccess {
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  private readonly dialog = viewChild<HlmDialog>('dialog');
  private readonly confirm = viewChild.required<ConfirmDialog<Step>>('confirm');
  readonly t = this.preferences.t;
  readonly context = accessContext();
  private lifetime = new AbortController();

  readonly accesses = signal<ApiAccess[] | null>(null);
  readonly roles = signal<AccessRole[]>([]);
  readonly loadError = signal<string | null>(null);
  readonly busy = signal(false);
  readonly notice = signal<Notice | null>(null);
  /** Kept only while the dialog is open. */
  readonly secret = signal<ApiSecret | null>(null);

  private readonly roleIndex = computed(
    () => new Map(this.roles().map((role) => [role.id, role.name])),
  );

  constructor() {
    effect(() => {
      const context = this.context();
      untracked(() => void this.load(context.granted));
    });
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  private request(): AccessCall {
    return { headers: this.api.requestHeaders(), signal: this.lifetime.signal };
  }

  private failure(result: AccessFailure) {
    return result.kind === 'lockout'
      ? result.detail
      : this.t()(failureText[result.kind]);
  }

  private async load(granted: boolean) {
    this.lifetime.abort();
    this.lifetime = new AbortController();
    this.accesses.set(null);
    this.loadError.set(null);
    this.notice.set(null);
    if (!granted) return;
    const request = this.request();
    const [accesses, roles] = await Promise.all([
      readApiAccesses(request),
      readAccessRoles(request),
    ]);
    if (request.signal.aborted) return;
    if (accesses.kind !== 'ok')
      return this.loadError.set(this.failure(accesses));
    if (roles.kind !== 'ok') return this.loadError.set(this.failure(roles));
    this.roles.set(roles.value);
    this.accesses.set(accesses.value.accesses);
  }

  roleNames(ids: readonly string[]) {
    const names = this.roleIndex();
    return ids.map((id) => names.get(id) ?? id).join(', ');
  }

  when(value: string) {
    const time = Date.parse(value);
    if (Number.isNaN(time)) return value;
    return new Intl.DateTimeFormat(this.preferences.locale(), {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(time);
  }

  ask(access: ApiAccess, action: Step['action']) {
    this.notice.set(null);
    const remove = action === 'delete';
    const label = this.t()(remove ? 'apiAccessDelete' : 'apiAccessRotate');
    this.confirm().ask({
      value: { access, action },
      title: label,
      text: this.t()(
        remove ? 'apiAccessConfirmDelete' : 'apiAccessConfirmRotate',
      ).replace('{name}', access.name),
      action: label,
      icon: remove ? 'delete' : 'lock',
      destructive: remove,
    });
  }

  async run({ access, action }: Step) {
    this.busy.set(true);
    this.notice.set(null);
    const request = this.request();
    if (action === 'delete') {
      const result = await deleteApiAccess(access.id, request);
      this.busy.set(false);
      if (result.kind !== 'ok')
        return this.notice.set({ tone: 'error', text: this.failure(result) });
      this.accesses.update((rows) =>
        (rows ?? []).filter((row) => row.id !== access.id),
      );
      this.notice.set({
        tone: 'success',
        text: this.t()('apiAccessDeleted').replace('{name}', access.name),
      });
      return;
    }
    const result = await rotateApiAccessSecret(access.id, request);
    this.busy.set(false);
    if (result.kind !== 'ok')
      return this.notice.set({ tone: 'error', text: this.failure(result) });
    this.replace(result.value.access);
    this.show(result.value);
  }

  private replace(access: ApiAccess) {
    this.accesses.update((rows) => [
      ...(rows ?? []).filter((row) => row.id !== access.id),
      access,
    ]);
  }

  private show(secret: ApiSecret) {
    this.secret.set(secret);
    this.dialog()?.open();
  }
}
