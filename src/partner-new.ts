import {
  Component,
  computed,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { ArticleApi } from './article-api';
import {
  partnersRoute,
  type PartnerRecord,
  type PartnerRole,
} from './partner-api';
import { PartnerForm } from './partner-form';
import { Preferences } from './preferences';
import { partnerCatalogQuery } from './record-links';
import { Feedback, PageHeading, type Crumb } from './ui';
import type { ProposalDraft } from './workspace-proposal-api';

const crumbs = [
  { label: 'partners', route: partnersRoute },
] as const satisfies readonly Crumb[];

/** Creating a business partner on its own page. */
@Component({
  imports: [Feedback, PageHeading, PartnerForm],
  template: `
    <nabs-page-heading
      [title]="t()('partnerNewTitle')"
      [description]="t()('partnerNewIntro')"
      [crumbs]="crumbs"
    />
    @if (draft()) {
      <nabs-feedback [message]="t()('partnerNewFromAssistant')" />
    }
    @for (round of [round()]; track round) {
      <nabs-partner-form
        [role]="role"
        [draft]="draft()"
        (created)="created($event.partner, $event.next)"
      />
    }
  `,
})
export class PartnerNew {
  readonly t = inject(Preferences).t;
  protected readonly crumbs = crumbs;
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  protected readonly role = (inject(ActivatedRoute).snapshot.queryParamMap.get(
    'role',
  ) ?? '') as PartnerRole | '';
  protected readonly round = signal(0);
  protected readonly draft = signal(this.assistantDraft());
  private readonly form = viewChild(PartnerForm);
  readonly busy = computed(() => this.form()?.busy() ?? false);

  private assistantDraft() {
    const draft = (this.router.currentNavigation()?.extras.state ??
      history.state)?.['assistantDraft'] as ProposalDraft | undefined;
    return draft?.kind === 'partner' ? draft : null;
  }

  dirty() {
    return this.form()?.dirty() ?? false;
  }

  protected created(partner: PartnerRecord, next: boolean) {
    const role = this.role && partner.roles.includes(this.role);
    const open = () =>
      void this.router.navigate([partnersRoute, partner.id], {
        queryParams: partnerCatalogQuery(
          this.api.grant(),
          role ? (this.role as PartnerRole) : null,
        ),
      });
    toast.success(
      this.t()('partnerNewCreated').replace('{code}', partner.code),
      { action: { label: this.t()('articleNewOpen'), onClick: open } },
    );
    if (!next) {
      open();
      return;
    }
    // The next partner starts with an empty form.
    this.draft.set(null);
    this.round.update((round) => round + 1);
    requestAnimationFrame(() => this.form()?.focusName());
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) event.preventDefault();
  }
}
