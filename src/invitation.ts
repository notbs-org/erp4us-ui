import {
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { acceptInvitation, readInvitation } from './access-api';
import { ActionIcon } from './action-icon';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';

/** Where an invited person sets the password. It stands outside the Workspace,
 * which would send a signed-out visitor to the sign-in. */
@Component({
  selector: 'app-root',
  imports: [
    ActionIcon,
    Feedback,
    HlmButton,
    HlmCardImports,
    HlmInput,
    HlmLabel,
    ReactiveFormsModule,
  ],
  template: `
    <main class="block!">
      <div class="mx-auto grid w-full max-w-md gap-6 px-4 py-12">
        <img
          class="h-10 w-auto dark:hidden"
          src="/brand/lockup-light.svg"
          alt="Not Another Business System"
        />
        <img
          class="hidden h-10 w-auto dark:block"
          src="/brand/lockup-dark.svg"
          alt="Not Another Business System"
        />
        <section hlmCard aria-labelledby="invitation-title">
          <div hlmCardHeader>
            <h1 hlmCardTitle id="invitation-title">
              {{
                t()(state() === 'done' ? 'invitationDone' : 'invitationTitle')
              }}
            </h1>
          </div>
          <div hlmCardContent class="grid gap-4">
            @switch (state()) {
              @case ('loading') {
                <nabs-feedback [message]="t()('busy')" />
              }
              @case ('over') {
                <nabs-feedback tone="error" [message]="t()('invitationOver')" />
              }
              @case ('unavailable') {
                <nabs-feedback
                  tone="error"
                  [message]="t()('invitationUnavailable')"
                />
                <button hlmBtn type="button" (click)="load()">
                  <nabs-action-icon action="retry" />
                  {{ t()('signInRetry') }}
                </button>
              }
              @case ('done') {
                <p class="m-0">{{ t()('invitationSignInWith') }}</p>
                <bdi class="font-semibold">{{ email() }}</bdi>
                <a hlmBtn href="/">
                  <nabs-action-icon action="next" />
                  {{ t()('invitationSignIn') }}
                </a>
              }
              @case ('open') {
                <form
                  class="grid gap-4"
                  [formGroup]="form"
                  novalidate
                  [attr.aria-busy]="busy()"
                  (ngSubmit)="save()"
                >
                  <div class="grid gap-2">
                    <label hlmLabel for="invitation-email">{{
                      t()('invitationUser')
                    }}</label>
                    <input
                      hlmInput
                      id="invitation-email"
                      type="email"
                      autocomplete="username"
                      readonly
                      [value]="email()"
                    />
                  </div>
                  <div class="grid gap-2">
                    <label hlmLabel for="invitation-password">{{
                      t()('invitationPassword')
                    }}</label>
                    <input
                      #password
                      hlmInput
                      id="invitation-password"
                      type="password"
                      formControlName="password"
                      autocomplete="new-password"
                      maxlength="128"
                      aria-describedby="invitation-rule"
                      required
                    />
                    <p
                      class="m-0 text-sm text-muted-foreground"
                      id="invitation-rule"
                    >
                      {{ t()('invitationRule') }}
                    </p>
                  </div>
                  <div class="grid gap-2">
                    <label hlmLabel for="invitation-repeat">{{
                      t()('invitationRepeat')
                    }}</label>
                    <input
                      hlmInput
                      id="invitation-repeat"
                      type="password"
                      formControlName="repeat"
                      autocomplete="new-password"
                      maxlength="128"
                      required
                    />
                  </div>
                  @if (message(); as text) {
                    <nabs-feedback tone="error" [message]="t()(text)" />
                  }
                  <button hlmBtn type="submit" [disabled]="busy()">
                    <nabs-action-icon action="save" />
                    {{ t()('invitationSave') }}
                  </button>
                </form>
              }
            }
          </div>
        </section>
      </div>
    </main>
  `,
})
export class InvitationPage {
  readonly t = inject(Preferences).t;
  private readonly token = location.hash.slice(1);
  private readonly password =
    viewChild<ElementRef<HTMLInputElement>>('password');
  protected readonly state = signal<
    'loading' | 'open' | 'over' | 'unavailable' | 'done'
  >('loading');
  protected readonly email = signal('');
  protected readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  protected readonly form = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(12)],
    }),
    repeat: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    void this.load();
  }

  protected async load() {
    this.state.set('loading');
    const result = await readInvitation(this.token);
    if (result.kind === 'ok') {
      this.email.set(result.value);
      this.state.set('open');
    } else
      this.state.set(
        result.kind === 'missing' || result.kind === 'invalid'
          ? 'over'
          : 'unavailable',
      );
  }

  protected async save() {
    if (this.busy()) return;
    const { password, repeat } = this.form.getRawValue();
    const problem: Message | null = this.form.invalid
      ? 'invitationRefused'
      : password !== repeat
        ? 'invitationDiffers'
        : null;
    this.message.set(problem);
    if (problem) {
      this.password()?.nativeElement.focus();
      return;
    }
    this.busy.set(true);
    const result = await acceptInvitation(this.token, password);
    this.busy.set(false);
    if (result.kind === 'ok') {
      this.form.reset();
      this.state.set('done');
    } else if (result.kind === 'missing') this.state.set('over');
    else
      this.message.set(
        result.kind === 'invalid'
          ? 'invitationRefused'
          : 'invitationUnavailable',
      );
  }
}
