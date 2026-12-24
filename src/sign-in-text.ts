import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import {
  changeSignInText,
  readSignInText,
  usersManageGrant,
} from './access-api';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';

/** What people read on the sign-in page before they are in, for example
 * which company this installation belongs to. */
@Component({
  selector: 'nabs-sign-in-text',
  imports: [
    ActionIcon,
    Feedback,
    HlmButtonImports,
    HlmCardImports,
    HlmLabelImports,
    HlmTextareaImports,
    ReactiveFormsModule,
  ],
  template: `
    @if (allowed()) {
      <section hlmCard aria-labelledby="sign-in-text-title">
        <div hlmCardHeader>
          <h2 hlmCardTitle id="sign-in-text-title">
            {{ t()('signInTextTitle') }}
          </h2>
        </div>
        <form
          hlmCardContent
          class="grid justify-items-start gap-3"
          novalidate
          (submit)="$event.preventDefault(); save()"
        >
          <p class="m-0 grid w-full gap-1.5">
            <label hlmLabel for="sign-in-text">{{ t()('signInText') }}</label>
            <textarea
              hlmTextarea
              id="sign-in-text"
              rows="2"
              maxlength="200"
              aria-describedby="sign-in-text-hint"
              [formControl]="text"
            ></textarea>
            <small id="sign-in-text-hint" class="text-muted-foreground">{{
              t()('signInTextHint')
            }}</small>
          </p>
          <button
            hlmBtn
            variant="outline"
            type="submit"
            [disabled]="text.disabled"
          >
            <nabs-action-icon action="save" />
            {{ t()('signInTextSave') }}
          </button>
          @if (message(); as current) {
            <nabs-feedback
              [tone]="current === 'signInTextSaved' ? 'success' : 'error'"
              [message]="t()(current)"
            />
          }
        </form>
      </section>
    }
  `,
})
export class SignInText {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly allowed = computed(
    () => this.api.grant()?.permissions.includes(usersManageGrant) ?? false,
  );
  protected readonly text = new FormControl(
    { value: '', disabled: true },
    { nonNullable: true },
  );
  protected readonly message = signal<Message | null>(null);

  constructor() {
    effect((onCleanup) => {
      this.api.scopedContext();
      if (!this.allowed() || !this.api.credentialStillCurrent()) return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      this.text.disable();
      this.message.set(null);
      void readSignInText({
        headers: this.api.requestHeaders(),
        signal: controller.signal,
      }).then((found) => {
        if (controller.signal.aborted) return;
        if (found.kind !== 'ok') {
          this.message.set('signInTextUnavailable');
          return;
        }
        this.text.setValue(found.value);
        this.text.enable();
      });
    });
  }

  protected async save() {
    if (this.text.disabled) return;
    this.message.set(null);
    this.text.disable();
    const saved = await changeSignInText(this.text.value.trim(), {
      headers: this.api.requestHeaders(),
      signal: AbortSignal.timeout(15_000),
    });
    if (saved.kind === 'ok') this.text.setValue(saved.value);
    this.text.enable();
    this.message.set(
      saved.kind === 'ok' ? 'signInTextSaved' : 'signInTextNotSaved',
    );
  }
}
