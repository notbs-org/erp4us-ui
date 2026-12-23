import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { LucideInfo } from '@lucide/angular';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import {
  disconnectMcpProgram,
  readMcpConnections,
  type McpConnections,
  type McpProgram,
} from './mcp-api';
import type { OwnerRead } from './owner-client';
import { Preferences } from './preferences';
import { Feedback, PageHeading, Section } from './ui';
import { Values } from './values';

// Account menu → Own AI programs: the address to copy, how to connect, and
// the programs the person connected.
@Component({
  imports: [
    ActionIcon,
    Feedback,
    HlmAlertImports,
    HlmButtonImports,
    HlmInputImports,
    HlmItemImports,
    HlmLabelImports,
    LucideInfo,
    PageHeading,
    Section,
  ],
  host: { class: 'grid gap-(--content-gap)' },
  template: `
    <nabs-page-heading
      [title]="t()('mcpPrograms')"
      [description]="t()('mcpProgramsIntro')"
    />
    @let read = connections();
    @if (!api.grant()) {
      <nabs-feedback [message]="t()('mcpSignIn')" />
    } @else if (!read) {
      <nabs-feedback [message]="t()('busy')" />
    } @else if (read.kind !== 'ok') {
      <nabs-feedback tone="error" [message]="t()('mcpUnavailable')" />
      <button
        hlmBtn
        type="button"
        variant="outline"
        class="justify-self-start"
        (click)="reload()"
      >
        <nabs-action-icon action="retry" />{{ t()('mcpRetry') }}
      </button>
    } @else {
      @if (!read.value.enabled) {
        <nabs-feedback [message]="t()('mcpOff')" />
      } @else {
        <nabs-section [title]="t()('mcpConnect')">
          <div class="grid max-w-3xl gap-(--section-gap)">
            <p class="m-0">{{ t()('mcpReads') }}</p>
            @if (read.value.proposals) {
              <p class="m-0">{{ t()('mcpPrepares') }}</p>
            }
            <div class="grid gap-1.5">
              <label hlmLabel for="mcp-address">{{ addressLabel() }}</label>
              <div class="flex gap-2 max-sm:flex-col">
                <input
                  #address
                  hlmInput
                  id="mcp-address"
                  class="min-w-0 flex-1 font-mono text-sm"
                  readonly
                  [value]="read.value.address"
                  (focus)="address.select()"
                />
                <button hlmBtn type="button" (click)="copy(read.value.address)">
                  <nabs-action-icon action="copy" />{{ t()('mcpCopy') }}
                </button>
              </div>
            </div>
            <ol class="m-0 grid list-decimal gap-1.5 ps-5">
              <li>{{ t()('mcpStepAdd') }}</li>
              <li>{{ t()('mcpStepSignIn') }}</li>
              <li>{{ t()('mcpStepAllow') }}</li>
            </ol>
            <p class="m-0 text-sm text-muted-foreground">
              {{ t()('mcpLocalOnly') }}
              @if (api.grants().length > 1) {
                {{ t()('mcpOtherCompany') }}
              }
            </p>
            <div hlmAlert role="note">
              <svg lucideInfo aria-hidden="true"></svg>
              <p hlmAlertDescription class="m-0">{{ t()('mcpNotice') }}</p>
            </div>
          </div>
        </nabs-section>
      }
      @if (read.value.enabled || read.value.programs.length) {
        <nabs-section [title]="t()('mcpConnected')">
          @if (read.value.programs.length) {
            <p class="mt-0 mb-3 max-w-3xl">{{ allowed() }}</p>
            <ul hlmItemGroup class="m-0 max-w-3xl list-none gap-2 p-0">
              @for (program of read.value.programs; track program.id) {
                <li hlmItem variant="outline" size="sm">
                  <div hlmItemContent>
                    <div hlmItemTitle>
                      <bdi>{{ program.name }}</bdi>
                    </div>
                    @if (program.connectedAt; as at) {
                      <small class="text-muted-foreground">{{
                        since(at)
                      }}</small>
                    }
                  </div>
                  <div hlmItemActions>
                    <button
                      hlmBtn
                      type="button"
                      size="sm"
                      variant="outline"
                      [attr.aria-label]="
                        t()('mcpDisconnect') + ' ' + program.name
                      "
                      [disabled]="busy()"
                      (click)="disconnect(program)"
                    >
                      <nabs-action-icon action="unlink" />{{
                        t()('mcpDisconnect')
                      }}
                    </button>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <p class="m-0 text-muted-foreground">{{ t()('mcpNone') }}</p>
          }
        </nabs-section>
      }
    }
  `,
})
export class AiPrograms {
  protected readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  private readonly values = inject(Values);
  protected readonly connections = signal<OwnerRead<McpConnections> | null>(
    null,
  );
  protected readonly busy = signal(false);
  protected readonly addressLabel = computed(() => {
    const grant = this.api.grant();
    return this.t()('mcpAddress').replace('{company}', () =>
      grant ? this.api.scopeLabel(grant) : '',
    );
  });
  /** The connection is the person's; each company allows it for itself. */
  protected readonly allowed = computed(() => {
    const read = this.connections();
    const grant = this.api.grant();
    if (read?.kind !== 'ok' || !grant) return '';
    const key = !read.value.enabled
      ? 'mcpAllowedNothing'
      : read.value.proposals
        ? 'mcpAllowedPrepare'
        : 'mcpAllowedRead';
    return this.t()(key).replace('{company}', () => this.api.scopeLabel(grant));
  });
  private readonly attempt = signal(0);
  private controller?: AbortController;

  constructor() {
    effect((onCleanup) => {
      this.api.scopedContext();
      this.attempt();
      const granted = !!this.api.grant();
      const controller = new AbortController();
      this.controller = controller;
      onCleanup(() => controller.abort());
      untracked(() => {
        this.connections.set(null);
        if (!granted || !this.api.credentialStillCurrent()) return;
        void this.read(controller.signal);
      });
    });
  }

  private async read(signal: AbortSignal) {
    const read = await readMcpConnections(this.api.requestHeaders(), signal);
    if (!signal.aborted) this.connections.set(read);
  }

  protected reload() {
    this.attempt.update((count) => count + 1);
  }

  protected since(at: string): string {
    return this.t()('mcpConnectedSince').replace(
      '{date}',
      this.values.format().instant(at),
    );
  }

  protected async copy(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      toast.success(this.t()('mcpCopied'));
    } catch {
      toast.error(this.t()('mcpCopyFailed'));
    }
  }

  protected async disconnect(program: McpProgram) {
    const signal = this.controller?.signal;
    if (!signal) return;
    this.busy.set(true);
    const done = await disconnectMcpProgram(
      program.id,
      this.api.requestHeaders(),
      signal,
    );
    if (!signal.aborted && done) await this.read(signal);
    this.busy.set(false);
    if (signal.aborted) return;
    const text = this.t()(done ? 'mcpDisconnected' : 'mcpDisconnectFailed');
    const message = text.replace('{name}', () => program.name);
    if (done) toast.success(message);
    else toast.error(message);
  }
}
