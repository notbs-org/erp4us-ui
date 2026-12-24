import { Component, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { ActionIcon } from './action-icon';
import { Flows, type Flow } from './flows';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback, PageHeading } from './ui';

@Component({
  selector: 'nabs-flows-page',
  imports: [ActionIcon, Feedback, HlmButton, HlmCardImports, PageHeading],
  template: `
    <nabs-page-heading [title]="t()('flows')" [subtitle]="t()('flowsIntro')" />
    @if (notice(); as text) {
      <nabs-feedback [message]="t()(text)" />
    }
    <div class="grid gap-(--section-gap) @3xl:grid-cols-2">
      @for (flow of flows.offered(); track flow.id) {
        <section hlmCard [attr.aria-labelledby]="'flow-' + flow.id">
          <div hlmCardHeader>
            <h2 hlmCardTitle [id]="'flow-' + flow.id">{{ t()(flow.title) }}</h2>
            <p hlmCardDescription>{{ t()(flow.text) }}</p>
          </div>
          <div hlmCardFooter class="mt-auto flex-wrap gap-2">
            @if (flows.canShow()) {
              <button hlmBtn type="button" (click)="start(flow, true)">
                <nabs-action-icon action="play" />
                {{ t()('flowShow') }}
              </button>
            }
            <button
              hlmBtn
              [variant]="flows.canShow() ? 'outline' : 'default'"
              type="button"
              (click)="start(flow, false)"
            >
              <nabs-action-icon action="edit" />
              {{ t()('flowSelf') }}
            </button>
            <span class="ms-auto text-sm text-muted-foreground">{{
              length(flow)
            }}</span>
          </div>
        </section>
      } @empty {
        <nabs-feedback [message]="t()('flowNone')" />
      }
    </div>
  `,
  host: { class: 'block @container' },
})
export class FlowsPage {
  protected readonly t = inject(Preferences).t;
  protected readonly flows = inject(Flows);
  /** Why a flow cannot start now. */
  protected readonly notice = signal<Message | null>(null);
  protected async start(flow: Flow, show: boolean) {
    this.notice.set(null);
    this.notice.set(await this.flows.start(flow, show));
  }
  protected length(flow: Flow) {
    return this.t()('flowSteps')
      .replace('{count}', String(flow.steps.length))
      .replace('{minutes}', String(flow.minutes));
  }
}
