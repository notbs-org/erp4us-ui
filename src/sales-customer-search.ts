import { HlmLabelImports } from '@spartan-ng/helm/label';
import { Lookup, type LookupHit, type LookupSearch } from './lookup';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ArticleApi } from './article-api';
import { BusinessReferenceChoices } from './business-reference-select';
import type { Message } from './messages';
import {
  listPartners,
  partnerSearchQuery,
  searchPartners,
  type PartnerReference,
  type PartnerRole,
} from './partner-api';
import { Preferences } from './preferences';
import { Feedback } from './ui';

export type PartnerFindStatus = 'refine' | 'none' | 'denied' | 'unavailable';

/** Partners matching the text, from the directory or the older search. */
export async function findPartners(
  headers: Record<string, string>,
  signal: AbortSignal,
  role: PartnerRole,
  text: string,
): Promise<{
  items: PartnerReference[];
  complete: boolean;
  status: PartnerFindStatus | null;
}> {
  const page = await listPartners(
    headers,
    signal,
    { role, sort: 'code', text },
    null,
  );
  const result =
    page.kind === 'unsupported' && !signal.aborted
      ? await searchPartners(headers, signal, role, text)
      : page;
  if (result.kind !== 'ready')
    return {
      items: [],
      complete: true,
      status: result.kind === 'denied' ? 'denied' : 'unavailable',
    };
  const complete =
    'truncated' in result ? !result.truncated : result.next === null;
  return {
    items: result.items,
    complete,
    status: !complete ? 'refine' : result.items.length ? null : 'none',
  };
}

@Component({
  selector: 'nabs-sales-customer-search',
  imports: [
    BusinessReferenceChoices,
    Feedback,
    HlmLabelImports,
    Lookup,
    NgTemplateOutlet,
  ],
  template: `
    @if (api.freshCredential() && api.canReadPartners()) {
      <div>
        @if (external()) {
          <ng-container [ngTemplateOutlet]="choices" />
        } @else {
          <label hlmLabel class="mb-1.5 block" [for]="fieldId()">{{
            label() ?? t()(role())
          }}</label>
          <nabs-lookup
            [inputId]="fieldId()"
            [placeholder]="t()(labels().discovery)"
            [search]="lookup"
            [empty]="t()(labels().none)"
            [disabled]="disabled()"
            [value]="initialHit()"
            (valueChange)="picked($event)"
          />
        }
        <ng-template #choices>
          <nabs-feedback [message]="message() ? t()(message()!) : ''" />
          <nabs-business-reference-choices
            [options]="results()"
            [disabled]="disabled()"
            (selected)="choose($event)"
          />
        </ng-template>
      </div>
    }
  `,
})
export class SalesCustomerSearch {
  readonly fieldId = input.required<string>();
  readonly disabled = input(false);
  // The field's own label, when the form names the partner more exactly.
  readonly label = input<string | null>(null);
  // When the central Workspace search supplies the text, no second input is shown.
  readonly external = input(false);
  // Customers by default; Article commercial facts look up suppliers.
  readonly role = input<PartnerRole>('customer');
  readonly selected = output<PartnerReference>();
  // A partner already chosen, e.g. from an assistant proposal.
  readonly initial = input<PartnerReference | null>(null);
  protected readonly initialHit = computed(() => {
    const partner = this.initial();
    return partner
      ? {
          key: partner.id,
          label: partner.name,
          detail: partner.code,
          value: partner,
        }
      : null;
  });
  protected readonly labels = computed(() =>
    this.role() === 'supplier'
      ? ({
          discovery: 'supplierDiscovery',
          refine: 'supplierRefine',
          none: 'supplierNone',
          denied: 'supplierDenied',
          unavailable: 'unavailable',
        } as const)
      : ({
          discovery: 'salesCustomerDiscovery',
          refine: 'salesCustomerRefine',
          none: 'salesNoCustomers',
          denied: 'salesCustomerDenied',
          unavailable: 'unavailable',
        } as const),
  );
  protected readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly message = signal<Message | null>(null);
  protected readonly results = signal<PartnerReference[]>([]);
  private request?: AbortController;
  private resultScope?: ReturnType<ArticleApi['scopedContext']>;

  constructor() {
    effect((onCleanup) => {
      this.api.scopedContext();
      this.api.freshCredential();
      this.clearResults();
      onCleanup(() => {
        this.request?.abort();
      });
    });
  }

  /** Partners by name or code while typing, for the form's own field. */
  protected readonly lookup: LookupSearch<PartnerReference> = async (
    query,
    signal,
  ) => {
    const text = partnerSearchQuery(query);
    if (!text) return { note: this.t()('partnerSearchInvalid') };
    const found = await findPartners(
      this.api.requestHeaders(),
      signal,
      this.role(),
      text,
    );
    const hits = found.items.slice(0, 8).map((partner) => ({
      key: partner.id,
      label: partner.name,
      detail: partner.code,
      value: partner,
    }));
    return found.status && found.status !== 'none'
      ? { hits, note: this.t()(this.labels()[found.status]) }
      : { hits };
  };

  protected picked(hit: LookupHit<PartnerReference> | null) {
    if (hit && !this.disabled() && this.api.credentialStillCurrent())
      this.selected.emit(hit.value);
  }

  protected clearResults() {
    this.request?.abort();
    this.resultScope = undefined;
    this.results.set([]);
    this.message.set(null);
  }

  async find(query: string) {
    if (
      this.disabled() ||
      !this.api.canReadPartners() ||
      !this.api.credentialStillCurrent()
    )
      return;
    this.clearResults();
    const text = partnerSearchQuery(query);
    if (!text) {
      this.message.set('partnerSearchInvalid');
      return;
    }
    const scope = this.api.scopedContext();
    const request = new AbortController();
    this.request = request;
    this.message.set('busy');
    const found = await findPartners(
      this.api.requestHeaders(),
      request.signal,
      this.role(),
      text,
    );
    if (
      request.signal.aborted ||
      scope !== this.api.scopedContext() ||
      !this.api.credentialStillCurrent()
    )
      return;
    this.resultScope = scope;
    this.results.set(found.items);
    if (this.external() && found.complete && found.items.length === 1) {
      this.choose(found.items[0]);
      return;
    }
    this.message.set(found.status ? this.labels()[found.status] : null);
  }

  protected choose(customer: PartnerReference) {
    if (
      !this.disabled() &&
      this.api.canReadPartners() &&
      this.resultScope === this.api.scopedContext() &&
      this.api.credentialStillCurrent() &&
      this.results().includes(customer)
    ) {
      this.selected.emit(customer);
      this.clearResults();
    }
  }
}
