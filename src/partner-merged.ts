import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideGitMerge } from '@lucide/angular';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { partnersRoute, type MergedInto } from './partner-api';
import { Preferences } from './preferences';
import { Values } from './values';

/** On the page of a merged partner: where its work goes on. */
@Component({
  selector: 'nabs-partner-merged',
  imports: [
    ActionIcon,
    HlmAlertImports,
    HlmButtonImports,
    LucideGitMerge,
    RouterLink,
  ],
  template: `
    <div hlmAlert class="mb-(--section-gap)">
      <svg lucideGitMerge aria-hidden="true"></svg>
      <h2 hlmAlertTitle class="m-0">
        {{
          t()('partnerMergedInto')
            .replace('{name}', into().name)
            .replace('{code}', into().code)
        }}
      </h2>
      <div hlmAlertDescription class="grid justify-items-start gap-2">
        <span>{{
          t()('partnerMergedHint').replace(
            '{date}',
            format().instant(into().at)
          )
        }}</span>
        <a
          hlmBtn
          size="sm"
          class="no-underline"
          [routerLink]="[partners, into().id, 'file']"
          queryParamsHandling="preserve"
        >
          <nabs-action-icon action="open" />
          {{ t()('partnerMergedOpen').replace('{name}', into().name) }}
        </a>
      </div>
    </div>
  `,
})
export class PartnerMerged {
  readonly into = input.required<MergedInto>();
  protected readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  protected readonly partners = partnersRoute;
}
