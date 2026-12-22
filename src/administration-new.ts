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
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import {
  addAccessUser,
  createAccessRole,
  readAccessPermissions,
  readAccessRoles,
  type AccessArea,
  type AccessCall,
  type AccessFailure,
  type AccessRole,
} from './access-api';
import { ActionIcon } from './action-icon';
import {
  accessContext,
  failureText,
  FirstPassword,
  userName,
} from './administration-access';
import {
  administrationRoute,
  rolesRoute,
  usersRoute,
} from './administration-routes';
import { ArticleApi } from './article-api';
import { Preferences } from './preferences';
import { NewRecordActions } from './record-new-actions';
import { onlyMissing, RequiredFields } from './required-fields';
import { Feedback, PageHeading, type Crumb } from './ui';

const administration: Crumb = {
  label: 'administration',
  route: administrationRoute,
};

function toggled(current: ReadonlySet<string>, id: string, on: boolean) {
  const next = new Set(current);
  if (on) next.add(id);
  else next.delete(id);
  return next;
}

/** Adds a person to the company and shows their first password once. */
@Component({
  imports: [
    ActionIcon,
    Feedback,
    FirstPassword,
    HlmButton,
    HlmCardImports,
    HlmCheckbox,
    HlmInput,
    HlmLabel,
    NewRecordActions,
    PageHeading,
    ReactiveFormsModule,
    RequiredFields,
    RouterLink,
  ],
  template: `
    <nabs-page-heading
      [title]="t()('accessAddUser')"
      [description]="t()('userNewIntro')"
      [crumbs]="crumbs"
    />
    @if (!context().granted) {
      <nabs-feedback [message]="t()('accessNoGrant')" />
    } @else if (loadError(); as error) {
      <nabs-feedback tone="error" [message]="error" />
    } @else if (created(); as result) {
      <section hlmCard aria-labelledby="user-new-created">
        <div hlmCardHeader>
          <h2 #createdHeading hlmCardTitle id="user-new-created" tabindex="-1">
            {{ result.name }}
          </h2>
        </div>
        <div hlmCardContent class="stack">
          <nabs-feedback tone="success" [message]="result.text" />
          <nabs-first-password
            [password]="result.password"
            [label]="t()('accessFirstPasswordFor') + ' ' + result.name"
          />
          <div class="flex flex-wrap items-center gap-2">
            <button hlmBtn type="button" (click)="created.set(null)">
              <nabs-action-icon action="create" />
              {{ t()('userNewAnother') }}
            </button>
            <a hlmBtn variant="outline" [routerLink]="usersRoute">
              <nabs-action-icon action="back" />
              {{ t()('userNewDone') }}
            </a>
          </div>
        </div>
      </section>
    } @else {
      <form
        class="new-record"
        [formGroup]="form"
        novalidate
        [attr.aria-busy]="busy()"
        (ngSubmit)="save()"
      >
        <div class="main-column">
          <section hlmCard aria-labelledby="user-new-person">
            <div hlmCardHeader>
              <h2 hlmCardTitle id="user-new-person">
                {{ t()('userNewPerson') }}
              </h2>
            </div>
            <div hlmCardContent class="fields">
              <div class="field wide">
                <label hlmLabel for="access-email">{{
                  t()('accessEmail')
                }}</label>
                <input
                  hlmInput
                  id="access-email"
                  type="email"
                  formControlName="email"
                  autocomplete="off"
                  maxlength="254"
                  required
                  [attr.aria-invalid]="duplicate() || null"
                />
              </div>
              <div class="field">
                <label hlmLabel for="access-first-name">{{
                  t()('accessFirstName')
                }}</label>
                <input
                  hlmInput
                  id="access-first-name"
                  formControlName="first_name"
                  autocomplete="off"
                  maxlength="100"
                />
              </div>
              <div class="field">
                <label hlmLabel for="access-last-name">{{
                  t()('accessLastName')
                }}</label>
                <input
                  hlmInput
                  id="access-last-name"
                  formControlName="last_name"
                  autocomplete="off"
                  maxlength="100"
                />
              </div>
            </div>
          </section>
        </div>
        <div class="side-column">
          <section
            hlmCard
            role="group"
            aria-labelledby="user-new-roles"
            aria-describedby="user-new-roles-hint"
          >
            <div hlmCardHeader>
              <h2 hlmCardTitle id="user-new-roles">
                {{ t()('accessRoles') }}
              </h2>
            </div>
            <div hlmCardContent class="stack">
              @for (role of roles(); track role.id) {
                <label class="choice">
                  <hlm-checkbox
                    [checked]="picked().has(role.id)"
                    [disabled]="busy()"
                    (checkedChange)="pick(role.id, $event)"
                  />
                  {{ role.name }}
                </label>
              }
              <small id="user-new-roles-hint">{{
                t()('userNewRolesHint')
              }}</small>
            </div>
          </section>
        </div>
        <nabs-new-actions
          class="action-bar"
          [label]="t()('accessAdd')"
          [busy]="busy()"
          [message]="busy() ? t()('busy') : message()"
          [cancelRoute]="usersRoute"
        />
      </form>
    }
  `,
  styleUrl: './record-new.css',
})
export class UserNew {
  private readonly api = inject(ArticleApi);
  readonly t = inject(Preferences).t;
  protected readonly usersRoute = usersRoute;
  protected readonly crumbs: readonly Crumb[] = [
    administration,
    { label: 'adminUsers', route: usersRoute },
  ];
  protected readonly context = accessContext();
  protected readonly roles = signal<AccessRole[]>([]);
  protected readonly picked = signal<ReadonlySet<string>>(new Set());
  protected readonly loadError = signal<string | null>(null);
  protected readonly message = signal('');
  protected readonly duplicate = signal(false);
  readonly busy = signal(false);
  protected readonly created = signal<{
    name: string;
    password: string;
    text: string;
  } | null>(null);
  private readonly createdHeading =
    viewChild<ElementRef<HTMLElement>>('createdHeading');
  private lifetime = new AbortController();
  protected readonly form = new FormGroup({
    first_name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(100)],
    }),
    last_name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(100)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
  });

  constructor() {
    effect((onCleanup) => {
      const { granted } = this.context();
      const controller = new AbortController();
      this.lifetime = controller;
      onCleanup(() => controller.abort());
      untracked(() => {
        this.clear();
        this.busy.set(false);
        this.created.set(null);
        this.loadError.set(null);
        if (granted) void this.load();
      });
    });
    effect(() => this.createdHeading()?.nativeElement.focus());
  }

  private request(): AccessCall {
    return {
      headers: this.api.requestHeaders(),
      signal: this.lifetime.signal,
    };
  }

  private async load() {
    const request = this.request();
    const roles = await readAccessRoles(request);
    if (request.signal.aborted) return;
    if (roles.kind === 'ok') this.roles.set(roles.value);
    else this.loadError.set(this.failure(roles));
  }

  private failure(result: AccessFailure) {
    return result.kind === 'lockout'
      ? result.detail
      : this.t()(failureText[result.kind]);
  }

  private clear() {
    this.form.reset();
    this.picked.set(new Set());
    this.message.set('');
    this.duplicate.set(false);
  }

  dirty() {
    return !this.created() && (this.form.dirty || !!this.picked().size);
  }

  protected pick(id: string, on: boolean) {
    this.picked.update((current) => toggled(current, id, on));
  }

  protected async save() {
    if (this.busy()) return;
    this.message.set('');
    this.duplicate.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Empty fields are marked and counted by the form already.
      if (!onlyMissing(this.form)) this.message.set(this.t()('accessFixForm'));
      return;
    }
    const value = this.form.getRawValue();
    // Names are optional; without them the lists show the e-mail address.
    const person = {
      ...(value.first_name.trim() && { first_name: value.first_name.trim() }),
      ...(value.last_name.trim() && { last_name: value.last_name.trim() }),
      email: value.email.trim(),
      roles: this.roles()
        .map((role) => role.id)
        .filter((id) => this.picked().has(id)),
    };
    const request = this.request();
    this.busy.set(true);
    const result = await addAccessUser(person, request);
    if (request.signal.aborted) return;
    this.busy.set(false);
    if (result.kind !== 'ok') {
      this.duplicate.set(result.kind === 'conflict');
      this.message.set(
        result.kind === 'conflict'
          ? this.t()('accessDuplicateEmail')
          : this.failure(result),
      );
      return;
    }
    const { user, password, seconds } = result.value;
    this.clear();
    this.created.set({
      name: userName(user),
      password,
      text: [
        this.t()('accessAdded'),
        seconds
          ? this.t()('accessTakesEffect').replace('{seconds}', String(seconds))
          : '',
      ]
        .join(' ')
        .trim(),
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) event.preventDefault();
  }
}

/** A new role with its name and permissions in one step. */
@Component({
  imports: [
    Feedback,
    HlmCardImports,
    HlmCheckbox,
    HlmInput,
    HlmLabel,
    HlmNativeSelectImports,
    NewRecordActions,
    PageHeading,
    ReactiveFormsModule,
    RequiredFields,
  ],
  template: `
    <nabs-page-heading
      [title]="t()('accessNewRole')"
      [description]="t()('roleNewIntro')"
      [crumbs]="crumbs"
    />
    @if (!context().granted) {
      <nabs-feedback [message]="t()('accessNoGrant')" />
    } @else if (loadError(); as error) {
      <nabs-feedback tone="error" [message]="error" />
    } @else if (!areas()) {
      <nabs-feedback [message]="t()('busy')" />
    } @else {
      <form
        class="new-record"
        [formGroup]="form"
        novalidate
        [attr.aria-busy]="busy()"
        (ngSubmit)="save()"
      >
        <div class="main-column">
          <section hlmCard aria-labelledby="role-new-basics">
            <div hlmCardHeader>
              <h2 hlmCardTitle id="role-new-basics">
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
                  formControlName="name"
                  maxlength="60"
                  required
                  autocomplete="off"
                  aria-describedby="role-new-name-hint"
                />
                <small id="role-new-name-hint">{{
                  t()('roleNewNameHint')
                }}</small>
              </div>
              <div class="field">
                <label hlmLabel for="access-role-copy">{{
                  t()('accessCopyFrom')
                }}</label>
                <hlm-native-select
                  selectId="access-role-copy"
                  class="block w-full"
                  formControlName="from"
                  (valueChange)="copy($event ?? '')"
                >
                  <option hlmNativeSelectOption value="">
                    {{ t()('accessCopyNone') }}
                  </option>
                  @for (role of roles(); track role.id) {
                    <option hlmNativeSelectOption [value]="role.id">
                      {{ role.name }}
                    </option>
                  }
                </hlm-native-select>
              </div>
            </div>
          </section>
          @for (area of areas(); track area.id) {
            <section
              hlmCard
              role="group"
              [attr.aria-labelledby]="'role-new-' + area.id"
            >
              <div hlmCardHeader>
                <h2 hlmCardTitle [id]="'role-new-' + area.id">
                  {{ area.label }}
                </h2>
              </div>
              <div hlmCardContent class="fields">
                @for (permission of area.permissions; track permission.id) {
                  <label class="choice">
                    <hlm-checkbox
                      [checked]="picked().has(permission.id)"
                      [disabled]="busy()"
                      (checkedChange)="pick(permission.id, $event)"
                    />
                    {{ permission.label }}
                  </label>
                }
              </div>
            </section>
          }
        </div>
        <div class="side-column">
          <section hlmCard aria-labelledby="role-new-summary">
            <div hlmCardHeader>
              <h2 hlmCardTitle id="role-new-summary">
                {{ t()('roleNewPermissions') }}
              </h2>
            </div>
            <div hlmCardContent class="stack">
              <p class="m-0 text-sm">
                {{
                  t()('roleNewChosen').replace('{count}', '' + picked().size)
                }}
              </p>
              @if (picked().size) {
                <ul class="m-0 ps-4 text-sm">
                  @for (area of areas(); track area.id) {
                    @let count = chosenIn(area);
                    @if (count) {
                      <li>{{ area.label }}: {{ count }}</li>
                    }
                  }
                </ul>
              }
            </div>
          </section>
        </div>
        <nabs-new-actions
          class="action-bar"
          [label]="t()('accessCreateRole')"
          [busy]="busy()"
          [message]="busy() ? t()('busy') : message()"
          [withNext]="true"
          [(andNext)]="andNext"
          [cancelRoute]="rolesRoute"
        />
      </form>
    }
  `,
  styleUrl: './record-new.css',
})
export class RoleNew {
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  readonly t = inject(Preferences).t;
  protected readonly rolesRoute = rolesRoute;
  protected readonly crumbs: readonly Crumb[] = [
    administration,
    { label: 'adminRoles', route: rolesRoute },
  ];
  protected readonly context = accessContext();
  protected readonly areas = signal<AccessArea[] | null>(null);
  protected readonly roles = signal<AccessRole[]>([]);
  protected readonly picked = signal<ReadonlySet<string>>(new Set());
  protected readonly loadError = signal<string | null>(null);
  protected readonly message = signal('');
  protected readonly andNext = signal(false);
  readonly busy = signal(false);
  private readonly nameField = viewChild<ElementRef<HTMLInputElement>>('name');
  private lifetime = new AbortController();
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    from: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect((onCleanup) => {
      const { granted } = this.context();
      const controller = new AbortController();
      this.lifetime = controller;
      onCleanup(() => controller.abort());
      untracked(() => {
        this.clear();
        this.busy.set(false);
        this.areas.set(null);
        this.loadError.set(null);
        if (granted) void this.load();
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

  private async load() {
    const request = this.request();
    const [areas, roles] = await Promise.all([
      readAccessPermissions(request),
      readAccessRoles(request),
    ]);
    if (request.signal.aborted) return;
    if (areas.kind !== 'ok') this.loadError.set(this.failure(areas));
    else if (roles.kind !== 'ok') this.loadError.set(this.failure(roles));
    else {
      this.roles.set(roles.value);
      this.areas.set(areas.value.areas);
    }
  }

  private failure(result: AccessFailure) {
    return result.kind === 'lockout'
      ? result.detail
      : this.t()(failureText[result.kind]);
  }

  private clear() {
    this.form.reset();
    this.picked.set(new Set());
    this.message.set('');
  }

  dirty() {
    return this.form.dirty || !!this.picked().size;
  }

  /** Starts with another role's saved permissions; the person changes them. */
  protected copy(id: string) {
    const role = this.roles().find((entry) => entry.id === id);
    this.picked.set(new Set(role?.permissions ?? []));
  }

  protected pick(id: string, on: boolean) {
    this.picked.update((current) => toggled(current, id, on));
  }

  protected chosenIn(area: AccessArea) {
    const picked = this.picked();
    return area.permissions.filter(({ id }) => picked.has(id)).length;
  }

  protected async save() {
    if (this.busy()) return;
    this.message.set('');
    const name = this.form.controls.name.value.trim();
    if (!name || name.length > 60) {
      // An empty name is marked and counted by the form already.
      if (name) this.message.set(this.t()('accessInvalid'));
      this.nameField()?.nativeElement.focus();
      return;
    }
    const request = this.request();
    this.busy.set(true);
    const result = await createAccessRole(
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
    const role = result.value;
    this.roles.update((roles) => [...roles, role]);
    this.clear();
    toast.success(this.t()('accessRoleCreated').replace('{name}', role.name));
    if (this.andNext()) this.nameField()?.nativeElement.focus();
    else void this.router.navigate([rolesRoute]);
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) event.preventDefault();
  }
}
