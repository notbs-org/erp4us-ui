import { Component, computed, inject, input, signal } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { sendInvitation, type Invitation } from './access-api';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';

/** The link with which a person sets their own password: copy it or mail it. */
@Component({
  selector: 'nabs-invitation-link',
  imports: [ActionIcon, Feedback, HlmButtonImports],
  template: `
    <div class="invitation" role="group" [attr.aria-label]="label()">
      <p class="m-0 font-semibold">{{ label() }}</p>
      <code>{{ link() }}</code>
      <div class="flex flex-wrap gap-2">
        <button hlmBtn size="sm" type="button" (click)="copy()">
          <nabs-action-icon action="copy" />
          {{ t()(copied() ? 'accessCopied' : 'invitationCopy') }}
        </button>
        @if (email()) {
          <button
            hlmBtn
            size="sm"
            variant="outline"
            type="button"
            [disabled]="sending() || sent()"
            (click)="send()"
          >
            <nabs-action-icon action="mail" />
            {{ t()('invitationSend') }}
          </button>
        }
      </div>
      @if (message(); as text) {
        <nabs-feedback
          [tone]="sent() ? 'success' : 'error'"
          [message]="t()(text).replace('{email}', email() ?? '')"
        />
      }
      <p class="m-0 text-sm text-muted-foreground">
        {{ t()('invitationHint') }}
      </p>
    </div>
  `,
  styles: `
    .invitation {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--edge);
      border-inline-start: 3px solid var(--accent);
      border-radius: var(--radius);
      background: var(--surface);
    }
    code {
      overflow-wrap: anywhere;
      user-select: all;
    }
  `,
})
export class InvitationLink {
  readonly invitation = input.required<Invitation>();
  readonly label = input.required<string>();
  readonly email = input<string | null>(null);
  readonly t = inject(Preferences).t;
  private readonly api = inject(ArticleApi);
  protected readonly link = computed(
    () => `${location.origin}/invitation#${this.invitation().token}`,
  );
  protected readonly copied = signal(false);
  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly message = signal<Message | null>(null);

  protected async copy() {
    try {
      await navigator.clipboard.writeText(this.link());
      this.copied.set(true);
    } catch {
      this.message.set('invitationCopyFailed');
    }
  }

  protected async send() {
    const to = this.email();
    if (!to || this.sending()) return;
    this.sending.set(true);
    this.message.set(null);
    const result = await sendInvitation(to, this.invitation().token, {
      headers: this.api.requestHeaders(),
      signal: AbortSignal.timeout(30_000),
    });
    this.sending.set(false);
    this.sent.set(result.kind === 'ok');
    this.message.set(
      result.kind === 'ok'
        ? 'invitationSent'
        : result.kind === 'conflict'
          ? 'invitationNoMailbox'
          : 'invitationNotSent',
    );
  }
}
