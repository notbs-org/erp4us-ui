import {
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  HostListener,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import {
  changeAccessRole,
  changeAccessUser,
  deleteAccessRole,
  readAccessPermissions,
  readAccessRoles,
  readAccessUsers,
  removeAccessUser,
  resetAccessPassword,
  setAccessUserRoles,
  type AccessArea,
  type AccessCall,
  type AccessFailure,
  type AccessRole,
  type AccessUser,
  type Invitation,
} from './access-api';
import { ActionIcon } from './action-icon';
import {
  accessContext,
  failureText,
  reloadLater,
  roleKind,
  signInTime,
  userName,
} from './administration-access';
import {
  PermissionChoices,
  PermissionSummary,
  RoleChoices,
  samePicked,
  type Picked,
} from './administration-choices';
import {
  administrationRoute,
  rolesRoute,
  usersRoute,
} from './administration-routes';
import { ArticleApi } from './article-api';
import { ConfirmDialog } from './confirm-dialog';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { InvitationLink } from './invitation-link';
import { NewRecordActions } from './record-new-actions';
import { RequiredFields } from './required-fields';
import { Feedback, PageHeading, StatusLabel, type Crumb } from './ui';

type Notice = { tone: 'success' | 'error'; text: string };
type AccountStep = 'disable' | 'enable' | 'reset' | 'remove';

const administration: Crumb = {
  label: 'administration',
  route: administrationRoute,
};

const steps = {
  disable: { text: 'accessConfirmDisable', action: 'accessDisable' },
  enable: { text: 'accessConfirmEnable', action: 'accessEnable' },
  reset: { text: 'accessConfirmReset', action: 'accessResetPassword' },
  remove: { text: 'accessConfirmRemove', action: 'accessRemove' },
} as const satisfies Record<AccountStep, { text: Message; action: Message }>;

/** A person's roles and account. */
@Component({
  imports: [
    ActionIcon,
    ConfirmDialog,
    Feedback,
    InvitationLink,
    HlmButton,
    HlmCardImports,
    NewRecordActions,
    PageHeading,
    RoleChoices,
    StatusLabel,
  ],
  template: `
    <nabs-page-heading
      [title]="user() ? name() : t()('adminUsers')"
      [description]="t()('adminUsersIntro')"
      [crumbs]="crumbs"
    />
    @if (!context().granted) {
      <nabs-feedback [message]="t()('accessNoGrant')" />
    } @else if (loadError(); as error) {
      <nabs-feedback tone="error" [message]="error" />
    } @else if (!user()) {
      <nabs-feedback [message]="t()('busy')" />
    } @else if (user(); as person) {
      <form
        class="new-record"
        novalidate
        [attr.aria-label]="name()"
        [attr.aria-busy]="busy()"
        (submit)="$event.preventDefault(); save(person)"
      >
        <div class="main-column">
          <nabs-role-choices
            [roles]="roles()"
            [hint]="t()('userNewRolesHint')"
            [busy]="busy()"
            [(picked)]="picked"
          />
          <section hlmCard aria-labelledby="user-edit-account">
            <div hlmCardHeader>
              <h2 hlmCardTitle id="user-edit-account">
                {{ t()('adminAccountStatus') }}
              </h2>
            </div>
            <div hlmCardContent class="stack">
              <div class="flex flex-wrap gap-2">
                <button
                  hlmBtn
                  variant="outline"
                  type="button"
                  [disabled]="busy()"
                  (click)="ask(person, person.enabled ? 'disable' : 'enable')"
                >
                  <nabs-action-icon action="power" />
                  {{ t()(person.enabled ? 'accessDisable' : 'accessEnable') }}
                </button>
                <button
                  hlmBtn
                  variant="outline"
                  type="button"
                  [disabled]="busy()"
                  (click)="ask(person, 'reset')"
                >
                  <nabs-action-icon action="lock" />
                  {{ t()('accessResetPassword') }}
                </button>
                <button
                  hlmBtn
                  variant="destructive"
                  type="button"
                  [disabled]="busy()"
                  (click)="ask(person, 'remove')"
                >
                  <nabs-action-icon action="delete" />
                  {{ t()('accessRemove') }}
                </button>
              </div>
              @if (notice(); as note) {
                <nabs-feedback [tone]="note.tone" [message]="note.text" />
              }
              @if (invitation(); as link) {
                <nabs-invitation-link
                  [invitation]="link"
                  [email]="user()?.email ?? null"
                  [label]="t()('invitationNew')"
                />
              }
            </div>
          </section>
        </div>
        <div class="side-column">
          <section hlmCard aria-labelledby="user-edit-person">
            <div hlmCardHeader>
              <h2 hlmCardTitle id="user-edit-person">
                {{ t()('userNewPerson') }}
              </h2>
            </div>
            <div hlmCardContent>
              <dl class="facts">
                <dt>{{ t()('accessName') }}</dt>
                <dd>
                  <bdi>{{ name() }}</bdi>
                </dd>
                @if (person.email; as email) {
                  <dt>{{ t()('accessEmail') }}</dt>
                  <dd>
                    <bdi>{{ email }}</bdi>
                  </dd>
                }
                <dt>{{ t()('adminAccountStatus') }}</dt>
                <dd>
                  <nabs-status-label
                    [tone]="person.enabled ? 'success' : 'neutral'"
                    >{{
                      t()(
                        person.enabled
                          ? 'adminAccountEnabled'
                          : 'adminAccountDisabled'
                      )
                    }}</nabs-status-label
                  >
                </dd>
                <dt>{{ t()('accessLastSignIn') }}</dt>
                <dd>{{ lastSignIn() }}</dd>
              </dl>
            </div>
          </section>
        </div>
        <nabs-new-actions
          class="action-bar"
          icon="save"
          [label]="t()('accessSaveRoles')"
          [busy]="busy()"
          [message]="busy() ? t()('busy') : message()"
          [cancelRoute]="usersRoute"
        />
      </form>
    }
    <nabs-confirm-dialog #confirm (confirmed)="run($event)" />
  `,
  styleUrl: './record-new.css',
})
export class UserEdit {
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  private readonly preferences = inject(Preferences);
  readonly t = this.preferences.t;
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, {
    requireSync: true,
  });
  protected readonly usersRoute = usersRoute;
  protected readonly crumbs: readonly Crumb[] = [
    administration,
    { label: 'adminUsers', route: usersRoute },
  ];
  protected readonly context = accessContext();
  protected readonly user = signal<AccessUser | null>(null);
  protected readonly roles = signal<AccessRole[]>([]);
  protected readonly picked = signal<Picked>(new Set());
  private readonly seconds = signal<number | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly message = signal('');
  protected readonly notice = signal<Notice | null>(null);
  protected readonly invitation = signal<Invitation | null>(null);
  readonly busy = signal(false);
  protected readonly name = computed(() => {
    const user = this.user();
    return user ? userName(user) : '';
  });
  protected readonly lastSignIn = computed(
    () =>
      signInTime(this.user()?.lastSignIn ?? null, this.preferences.locale()) ??
      this.t()('accessNever'),
  );
  private readonly confirm =
    viewChild.required<ConfirmDialog<AccountStep>>('confirm');
  private lifetime = new AbortController();

  constructor() {
    effect((onCleanup) => {
      const { granted } = this.context();
      const id = this.params().get('id');
      const controller = new AbortController();
      this.lifetime = controller;
      onCleanup(() => controller.abort());
      untracked(() => {
        this.user.set(null);
        this.busy.set(false);
        this.loadError.set(null);
        this.message.set('');
        this.notice.set(null);
        this.invitation.set(null);
        if (granted && id) void this.load(id);
      });
    });
  }

  private request(): AccessCall {
    return {
      headers: this.api.requestHeaders(),
      signal: this.lifetime.signal,
    };
  }

  private async load(id: string) {
    const request = this.request();
    const [users, roles] = await Promise.all([
      readAccessUsers(request),
      readAccessRoles(request),
    ]);
    if (request.signal.aborted) return;
    if (users.kind !== 'ok') return this.loadError.set(this.failure(users));
    if (roles.kind !== 'ok') return this.loadError.set(this.failure(roles));
    const user = users.value.users.find((row) => row.id === id);
    if (!user) return this.loadError.set(this.t()('accessMissing'));
    this.roles.set(roles.value);
    this.seconds.set(users.value.seconds);
    this.picked.set(new Set(user.roles));
    this.user.set(user);
  }

  private failure(result: AccessFailure) {
    return result.kind === 'lockout'
      ? result.detail
      : this.t()(failureText[result.kind]);
  }

  private effectText() {
    const seconds = this.seconds();
    return seconds
      ? this.t()('accessTakesEffect').replace('{seconds}', String(seconds))
      : '';
  }

  dirty() {
    const user = this.user();
    return !!user && !samePicked(this.picked(), user.roles);
  }

  protected async save(user: AccessUser) {
    if (this.busy()) return;
    this.message.set('');
    const roles = this.roles()
      .map((role) => role.id)
      .filter((id) => this.picked().has(id));
    const request = this.request();
    this.busy.set(true);
    const result = await setAccessUserRoles(user.id, roles, request);
    if (request.signal.aborted) return;
    this.busy.set(false);
    if (result.kind !== 'ok') {
      this.message.set(this.failure(result));
      return;
    }
    this.user.set(result.value);
    this.picked.set(new Set(result.value.roles));
    toast.success(`${this.t()('accessRolesSaved')} ${this.effectText()}`);
    if (user.id.toLowerCase() === this.api.actorId())
      reloadLater(this.api, this.seconds());
    void this.router.navigate([usersRoute]);
  }

  protected ask(user: AccessUser, step: AccountStep) {
    const { text, action } = steps[step];
    this.confirm().ask({
      value: step,
      title: userName(user),
      text: this.t()(text),
      action: this.t()(action),
      icon: step === 'remove' ? 'delete' : step === 'reset' ? 'lock' : 'power',
      destructive: step === 'remove',
    });
  }

  protected async run(step: AccountStep) {
    const user = this.user();
    if (!user || this.busy()) return;
    this.busy.set(true);
    this.notice.set(null);
    this.invitation.set(null);
    const request = this.request();
    const result =
      step === 'reset'
        ? await resetAccessPassword(user.id, request)
        : step === 'remove'
          ? await removeAccessUser(user.id, request)
          : await changeAccessUser(user.id, step, request);
    if (request.signal.aborted) return;
    this.busy.set(false);
    if (result.kind !== 'ok') {
      this.notice.set({ tone: 'error', text: this.failure(result) });
      return;
    }
    if (step === 'remove') {
      this.user.set(null);
      toast.success(
        this.t()('accessRemoved').replace('{name}', userName(user)),
      );
      void this.router.navigate([usersRoute]);
      return;
    }
    if (step === 'reset') {
      this.invitation.set(result.value as Invitation);
      this.notice.set({ tone: 'success', text: this.t()('accessResetDone') });
      return;
    }
    this.user.set({ ...user, enabled: step === 'enable' });
    this.notice.set({
      tone: 'success',
      text:
        step === 'disable'
          ? this.t()('accessDisabledNow')
          : `${this.t()('accessEnabledNow')} ${this.effectText()}`,
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) event.preventDefault();
  }
}

/** A role's name and permissions. */
@Component({
  imports: [
    ActionIcon,
    ConfirmDialog,
    Feedback,
    HlmButton,
    HlmCardImports,
    HlmInput,
    HlmLabel,
    NewRecordActions,
    PageHeading,
    PermissionChoices,
    PermissionSummary,
    ReactiveFormsModule,
    RequiredFields,
    StatusLabel,
  ],
  template: `
    <nabs-page-heading
      [title]="role()?.name ?? t()('adminRoles')"
      [description]="t()('adminRolesIntro')"
      [crumbs]="crumbs"
    />
    @if (!context().granted) {
      <nabs-feedback [message]="t()('accessNoGrant')" />
    } @else if (loadError(); as error) {
      <nabs-feedback tone="error" [message]="error" />
    } @else if (!role()) {
      <nabs-feedback [message]="t()('busy')" />
    } @else if (role(); as saved) {
      <form
        class="new-record"
        novalidate
        [attr.aria-busy]="busy()"
        (submit)="$event.preventDefault(); save(saved)"
      >
        <div class="main-column">
          <section hlmCard aria-labelledby="role-edit-basics">
            <div hlmCardHeader>
              <h2 hlmCardTitle id="role-edit-basics">
                {{ t()('roleNewBasics') }}
              </h2>
            </div>
            <div hlmCardContent class="fields">
              <div class="field">
                <label hlmLabel for="access-role-name">{{
                  t()('accessRoleName')
                }}</label>
                <input
                  #name
                  hlmInput
                  id="access-role-name"
                  [formControl]="nameControl"
                  maxlength="60"
                  required
                  autocomplete="off"
                  aria-describedby="role-edit-name-hint"
                />
                <small id="role-edit-name-hint">{{
                  t()('roleNewNameHint')
                }}</small>
              </div>
            </div>
          </section>
          @if (areas(); as all) {
            <nabs-permission-choices
              [areas]="all"
              [fresh]="saved.newPermissions"
              [busy]="busy()"
              [(picked)]="picked"
            />
          }
        </div>
        <div class="side-column">
          <section hlmCard aria-labelledby="role-edit-summary">
            <div hlmCardHeader>
              <h2 hlmCardTitle id="role-edit-summary">
                {{ t()('roleNewPermissions') }}
              </h2>
            </div>
            <div hlmCardContent class="stack">
              <nabs-status-label
                [tone]="saved.modified ? 'warning' : 'neutral'"
                [icon]="null"
                >{{ t()(kind(saved)) }}</nabs-status-label
              >
              <nabs-permission-summary
                [areas]="areas() ?? []"
                [picked]="picked()"
              />
              @if (saved.newPermissions.length) {
                <small>{{ t()('accessNewHint') }}</small>
              }
              @if (
                saved.predefined && !saved.modified && changedPermissions()
              ) {
                <p class="similar" role="status">
                  {{ t()('accessDefaultWarning') }}
                </p>
              }
            </div>
          </section>
          @if (!saved.predefined) {
            <section hlmCard aria-labelledby="role-edit-delete">
              <div hlmCardHeader>
                <h2 hlmCardTitle id="role-edit-delete">
                  {{ t()('roleEditDelete') }}
                </h2>
              </div>
              <div hlmCardContent class="stack">
                <small>{{ t()('roleEditDeleteHint') }}</small>
                <button
                  hlmBtn
                  variant="destructive"
                  type="button"
                  class="justify-self-start"
                  [disabled]="busy()"
                  (click)="ask(saved)"
                >
                  <nabs-action-icon action="delete" />
                  {{ t()('accessDelete') }}
                </button>
              </div>
            </section>
          }
        </div>
        <nabs-new-actions
          class="action-bar"
          icon="save"
          [label]="t()('accessSaveChanges')"
          [busy]="busy()"
          [message]="busy() ? t()('busy') : message()"
          [cancelRoute]="rolesRoute"
        />
      </form>
    }
    <nabs-confirm-dialog #confirm (confirmed)="remove($event)" />
  `,
  styleUrl: './record-new.css',
})
export class RoleEdit {
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  readonly t = inject(Preferences).t;
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, {
    requireSync: true,
  });
  protected readonly rolesRoute = rolesRoute;
  protected readonly crumbs: readonly Crumb[] = [
    administration,
    { label: 'adminRoles', route: rolesRoute },
  ];
  protected readonly kind = roleKind;
  protected readonly context = accessContext();
  protected readonly role = signal<AccessRole | null>(null);
  protected readonly areas = signal<AccessArea[] | null>(null);
  protected readonly picked = signal<Picked>(new Set());
  private readonly seconds = signal<number | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly message = signal('');
  readonly busy = signal(false);
  protected readonly nameControl = new FormControl('', { nonNullable: true });
  protected readonly changedPermissions = computed(() => {
    const role = this.role();
    return !!role && !samePicked(this.picked(), role.permissions);
  });
  private readonly nameField = viewChild<ElementRef<HTMLInputElement>>('name');
  private readonly confirm =
    viewChild.required<ConfirmDialog<AccessRole>>('confirm');
  private lifetime = new AbortController();

  constructor() {
    effect((onCleanup) => {
      const { granted } = this.context();
      const id = this.params().get('id');
      const controller = new AbortController();
      this.lifetime = controller;
      onCleanup(() => controller.abort());
      untracked(() => {
        this.role.set(null);
        this.busy.set(false);
        this.loadError.set(null);
        this.message.set('');
        if (granted && id) void this.load(id);
      });
    });
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  private request(): AccessCall {
    return {
      headers: this.api.requestHeaders(),
      signal: this.lifetime.signal,
    };
  }

  private async load(id: string) {
    const request = this.request();
    const [areas, roles] = await Promise.all([
      readAccessPermissions(request),
      readAccessRoles(request),
    ]);
    if (request.signal.aborted) return;
    if (areas.kind !== 'ok') return this.loadError.set(this.failure(areas));
    if (roles.kind !== 'ok') return this.loadError.set(this.failure(roles));
    const role = roles.value.find((entry) => entry.id === id);
    if (!role) return this.loadError.set(this.t()('accessMissing'));
    this.areas.set(areas.value.areas);
    this.seconds.set(areas.value.seconds);
    this.show(role);
  }

  private show(role: AccessRole) {
    this.nameControl.reset(role.name);
    this.picked.set(new Set(role.permissions));
    this.role.set(role);
  }

  private failure(result: AccessFailure) {
    return result.kind === 'lockout'
      ? result.detail
      : this.t()(failureText[result.kind]);
  }

  dirty() {
    const role = this.role();
    return (
      !!role &&
      (this.nameControl.value.trim() !== role.name || this.changedPermissions())
    );
  }

  protected async save(role: AccessRole) {
    if (this.busy()) return;
    this.message.set('');
    const name = this.nameControl.value.trim();
    if (!name || name.length > 60) {
      // An empty name is marked and counted by the form already.
      if (name) this.message.set(this.t()('accessInvalid'));
      this.nameField()?.nativeElement.focus();
      return;
    }
    const request = this.request();
    this.busy.set(true);
    const result = await changeAccessRole(
      role.id,
      { name, permissions: [...this.picked()] },
      request,
    );
    if (request.signal.aborted) return;
    this.busy.set(false);
    if (result.kind !== 'ok') {
      this.message.set(
        result.kind === 'conflict'
          ? this.t()('accessRoleNameTaken')
          : this.failure(result),
      );
      return;
    }
    this.show(result.value);
    const seconds = this.seconds();
    toast.success(
      [
        this.t()('accessRoleSaved'),
        seconds
          ? this.t()('accessTakesEffect').replace('{seconds}', String(seconds))
          : '',
      ]
        .join(' ')
        .trim(),
    );
    // The signed-in administrator may hold this role.
    reloadLater(this.api, seconds);
    void this.router.navigate([rolesRoute]);
  }

  protected ask(role: AccessRole) {
    this.confirm().ask({
      value: role,
      title: role.name,
      text: this.t()('accessConfirmDeleteRole'),
      action: this.t()('accessDelete'),
      icon: 'delete',
      destructive: true,
    });
  }

  protected async remove(role: AccessRole) {
    if (this.busy()) return;
    this.message.set('');
    const request = this.request();
    this.busy.set(true);
    const result = await deleteAccessRole(role.id, request);
    if (request.signal.aborted) return;
    this.busy.set(false);
    if (result.kind !== 'ok') {
      this.message.set(
        result.kind === 'conflict'
          ? this.t()('accessRoleInUse')
          : this.failure(result),
      );
      return;
    }
    this.role.set(null);
    toast.success(this.t()('accessRoleDeleted').replace('{name}', role.name));
    void this.router.navigate([rolesRoute]);
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) event.preventDefault();
  }
}
