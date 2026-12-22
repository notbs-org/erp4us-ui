import { HlmLabel } from '@spartan-ng/helm/label';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { ArticleApi } from './article-api';
import { mcpManageGrant, readMcpSwitch, writeMcpSwitch } from './mcp-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';

// Administration → Companies: whether people may read with their own AI
// program. Off until an administrator switches it on; saved when clicked.
@Component({
  selector: 'nabs-mcp-setting',
  imports: [HlmLabel, Feedback, HlmCheckbox],
  template: `
    @if (enabled() !== null) {
      <section
        class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground"
        aria-labelledby="mcp-setting-title"
      >
        <h2 id="mcp-setting-title" class="mt-0 mb-3 text-base font-semibold">
          {{ t()('mcpSettingTitle') }}
        </h2>
        <label hlmLabel class="flex items-start gap-3 leading-normal">
          <hlm-checkbox
            class="mt-0.5"
            [checked]="enabled()!"
            [disabled]="busy()"
            (checkedChange)="switch($event)"
          />
          <span class="grid gap-1">
            <span>{{ t()('mcpSettingLabel') }}</span>
            <small class="font-normal text-muted-foreground">{{
              t()('mcpSettingHint')
            }}</small>
          </span>
        </label>
        <nabs-feedback
          [tone]="saved() ? 'success' : 'error'"
          [message]="message() ? t()(message()!) : ''"
        />
      </section>
    }
  `,
})
export class McpSettingCard {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly enabled = signal<boolean | null>(null);
  protected readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  protected readonly saved = computed(
    () =>
      this.message() === 'mcpSettingOn' || this.message() === 'mcpSettingOff',
  );
  private controller?: AbortController;

  constructor() {
    effect((onCleanup) => {
      this.api.scopedContext();
      const granted = !!this.api.grant()?.permissions.includes(mcpManageGrant);
      const controller = new AbortController();
      this.controller = controller;
      onCleanup(() => controller.abort());
      untracked(() => {
        this.enabled.set(null);
        this.message.set(null);
        if (!granted || !this.api.credentialStillCurrent()) return;
        void readMcpSwitch(this.api.requestHeaders(), controller.signal).then(
          (read) => {
            if (!controller.signal.aborted && read.kind === 'ok')
              this.enabled.set(read.value);
          },
        );
      });
    });
  }

  protected async switch(on: boolean) {
    const signal = this.controller?.signal;
    if (!signal) return;
    this.busy.set(true);
    this.message.set(null);
    const before = this.enabled();
    this.enabled.set(on);
    const written = await writeMcpSwitch(on, this.api.requestHeaders(), signal);
    this.busy.set(false);
    if (signal.aborted) return;
    if (written.kind === 'ok') {
      this.enabled.set(written.value);
      this.message.set(written.value ? 'mcpSettingOn' : 'mcpSettingOff');
    } else {
      this.enabled.set(before);
      this.message.set(
        written.kind === 'denied' ? 'mcpSettingDenied' : 'mcpSettingFailed',
      );
    }
  }
}
