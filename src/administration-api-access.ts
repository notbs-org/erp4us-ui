import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import {
  createApiAccess,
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
import type { Message } from './messages';
import { Preferences } from './preferences';
import { RecordCell, RecordList } from './record-list';
import { RequiredFields } from './required-fields';
import { Feedback, ListPanel } from './ui';

type Notice = { tone: 'success' | 'error'; text: string };

/** API accesses: machine clients that sign in with client credentials and
 * act with the permissions of their roles (registry-access-v1). */
@Component({
  selector: 'nabs-administration-api-access',
  imports: [
    HlmCheckbox,
    ActionIcon,
    Feedback,
    HlmButtonImports,
    HlmDialogImports,
    HlmInputImports,
    HlmLabelImports,
    ListPanel,
    ReactiveFormsModule,
    RecordCell,
    RecordList,
    RequiredFields,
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
                  [title]="rotate"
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
                  [title]="remove"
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
        @if (confirming(); as step) {
          <div class="confirm" role="group">
            <p class="m-0">{{ confirmText(step.action, step.access) }}</p>
            <div class="actions">
              <button
                hlmBtn
                type="button"
                [variant]="step.action === 'delete' ? 'destructive' : 'default'"
                [disabled]="busy()"
                (click)="run(step.access, step.action)"
              >
                <nabs-action-icon
                  [action]="step.action === 'delete' ? 'delete' : 'lock'"
                />
                {{
                  t()(
                    step.action === 'delete'
                      ? 'apiAccessDelete'
                      : 'apiAccessRotate'
                  )
                }}
              </button>
              <button
                hlmBtn
                variant="outline"
                type="button"
                (click)="confirming.set(null)"
              >
                <nabs-action-icon action="cancel" />
                {{ t()('accessCancel') }}
              </button>
            </div>
          </div>
        }
        @if (notice(); as note) {
          <nabs-feedback [tone]="note.tone" [message]="note.text" />
        }
      </section>
      <section
        nabsListPanel
        headingId="api-access-add-title"
        aria-labelledby="api-access-add-title"
        [title]="t()('apiAccessAdd')"
      >
        <form
          class="grid gap-3"
          [formGroup]="form"
          novalidate
          (ngSubmit)="add()"
        >
          <fieldset class="grid gap-1.5 max-w-md" [disabled]="adding()">
            <label hlmLabel for="api-access-name">{{
              t()('apiAccessName')
            }}</label>
            <input
              hlmInput
              id="api-access-name"
              formControlName="name"
              autocomplete="off"
              maxlength="60"
              required
              aria-describedby="api-access-name-hint"
              [attr.aria-invalid]="duplicate() || null"
            />
            <small id="api-access-name-hint" class="text-muted-foreground">{{
              t()('apiAccessNameHint')
            }}</small>
          </fieldset>
          <fieldset
            [disabled]="adding()"
            aria-describedby="api-access-roles-hint"
          >
            <legend>{{ t()('accessRoles') }}</legend>
            <div class="choices">
              @for (role of roles(); track role.id) {
                <label>
                  <hlm-checkbox
                    [checked]="picked().has(role.id)"
                    (checkedChange)="pick(role.id, $event)"
                  />
                  {{ role.name }}
                </label>
              }
            </div>
            <small id="api-access-roles-hint" class="text-muted-foreground">{{
              t()('apiAccessRolesHint')
            }}</small>
          </fieldset>
          <div class="actions">
            <button hlmBtn type="submit" [disabled]="adding()">
              <nabs-action-icon action="create" />
              {{ t()('apiAccessCreate') }}
            </button>
          </div>
        </form>
        @if (addNotice(); as note) {
          <nabs-feedback [tone]="note.tone" [message]="note.text" />
        }
      </section>
    }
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
          <dl class="secret">
            @for (item of secretRows(shown); track item.key) {
              @let label = t()(item.key);
              <dt>{{ label }}</dt>
              <dd>
                <code>{{ item.value }}</code>
                <button
                  hlmBtn
                  size="icon-sm"
                  variant="ghost"
                  type="button"
                  [title]="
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
      .choices {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-2) var(--space-4);
        margin-block: var(--space-2);
      }
      .choices label {
        display: inline-flex;
        align-items: center;
        gap: var(--space-2);
        margin: 0;
        font-weight: normal;
      }
      .choices input {
        inline-size: auto;
      }
      .confirm {
        display: grid;
        gap: var(--space-2);
        margin-block-start: var(--space-3);
        padding: var(--space-3);
        border: 1px solid var(--edge);
        border-radius: var(--radius);
      }
      .secret {
        display: grid;
        grid-template-columns: max-content 1fr;
        gap: var(--space-2) var(--space-3);
        align-items: center;
        margin: 0;
      }
      .secret dt {
        font-weight: 600;
      }
      .secret dd {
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
      .secret code {
        overflow-wrap: anywhere;
        user-select: all;
      }
      form .actions {
        margin: 0;
      }
    `,
  ],
})
export class AdministrationApiAccess {
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  private readonly dialog = viewChild<HlmDialog>('dialog');
  readonly t = this.preferences.t;
  readonly context = accessContext();
  private lifetime = new AbortController();

  readonly accesses = signal<ApiAccess[] | null>(null);
  readonly roles = signal<AccessRole[]>([]);
  readonly loadError = signal<string | null>(null);
  readonly busy = signal(false);
  readonly notice = signal<Notice | null>(null);
  readonly confirming = signal<{
    access: ApiAccess;
    action: 'rotate' | 'delete';
  } | null>(null);
  /** Kept only while the dialog is open. */
  readonly secret = signal<ApiSecret | null>(null);
  readonly copied = signal<string | null>(null);

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60)],
    }),
  });
  readonly picked = signal(new Set<string>());
  readonly adding = signal(false);
  readonly duplicate = signal(false);
  readonly addNotice = signal<Notice | null>(null);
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
    this.confirming.set(null);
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

  confirmText(action: 'rotate' | 'delete', access: ApiAccess) {
    return this.t()(
      action === 'delete' ? 'apiAccessConfirmDelete' : 'apiAccessConfirmRotate',
    ).replace('{name}', access.name);
  }

  pick(id: string, on: boolean) {
    this.picked.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  ask(access: ApiAccess, action: 'rotate' | 'delete') {
    this.notice.set(null);
    this.confirming.set({ access, action });
  }

  async run(access: ApiAccess, action: 'rotate' | 'delete') {
    this.busy.set(true);
    this.notice.set(null);
    const request = this.request();
    if (action === 'delete') {
      const result = await deleteApiAccess(access.id, request);
      this.busy.set(false);
      this.confirming.set(null);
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
    this.confirming.set(null);
    if (result.kind !== 'ok')
      return this.notice.set({ tone: 'error', text: this.failure(result) });
    this.replace(result.value.access);
    this.show(result.value);
  }

  async add() {
    this.addNotice.set(null);
    this.duplicate.set(false);
    const name = this.form.controls.name.value.trim();
    if (this.form.invalid || !name) {
      this.form.markAllAsTouched();
      return;
    }
    const roles = this.roles()
      .map((role) => role.id)
      .filter((id) => this.picked().has(id));
    if (!roles.length)
      return this.addNotice.set({
        tone: 'error',
        text: this.t()('apiAccessNeedsRole'),
      });
    this.adding.set(true);
    const result = await createApiAccess({ name, roles }, this.request());
    this.adding.set(false);
    if (result.kind !== 'ok') {
      this.duplicate.set(result.kind === 'conflict');
      this.addNotice.set({
        tone: 'error',
        text:
          result.kind === 'conflict'
            ? this.t()('apiAccessDuplicate')
            : this.failure(result),
      });
      return;
    }
    this.replace(result.value.access);
    this.form.reset();
    this.picked.set(new Set());
    this.show(result.value);
  }

  private replace(access: ApiAccess) {
    this.accesses.update((rows) => [
      ...(rows ?? []).filter((row) => row.id !== access.id),
      access,
    ]);
  }

  private show(secret: ApiSecret) {
    this.copied.set(null);
    this.secret.set(secret);
    this.dialog()?.open();
  }

  secretRows(shown: ApiSecret) {
    return [
      { key: 'apiAccessClientId', value: shown.access.clientId },
      { key: 'apiAccessSecret', value: shown.secret },
      { key: 'apiAccessTokenUrl', value: shown.tokenUrl },
    ] as const satisfies readonly { key: Message; value: string }[];
  }

  async copy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      this.copied.set(key);
    } catch {
      this.copied.set(null);
    }
  }
}
