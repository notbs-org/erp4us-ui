import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideSparkles } from '@lucide/angular';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import {
  askAssistant,
  calculationInput,
  readSuggestions,
  type AssistantSuggestion,
  type Calculation,
  type CalculationInput,
  type CalculationSuggestion,
  type CostInput,
  type SuggestedCost,
} from './calculation-api';
import { DocumentDropZone } from './document-drop-zone';
import { documentReadGrant } from './documents-api';
import { inboxAccept, uploadToInbox } from './documents-inbox-upload';
import { FormattedText } from './formatted-text';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';
import { quotationGrants, salesQuotationsRoute } from './sales-quotation-api';
import { Feedback } from './ui';
import { Values } from './values';

/** Why the assistant had no answer, in words. */
export function assistantReason(reason: string | null): Message {
  return reason === 'model_disabled'
    ? 'calcAssistantOff'
    : reason === 'model_invalid' || reason === null
      ? 'calcAssistantInvalid'
      : 'calcAssistantBusy';
}

/** Suggestions for a calculation: lines earlier calculations had, and
 * packages from a customer request. A person takes each one over; until then
 * nothing changes. */
@Component({
  selector: 'nabs-calculation-assistant',
  imports: [
    ActionIcon,
    DocumentDropZone,
    Feedback,
    FormattedText,
    HlmButtonImports,
    HlmCardImports,
    HlmLabelImports,
    HlmTextarea,
    LucideSparkles,
    ReactiveFormsModule,
    RouterLink,
  ],
  template: `
    <section hlmCard aria-labelledby="calculation-assistant">
      <div hlmCardHeader>
        <h2
          hlmCardTitle
          id="calculation-assistant"
          class="flex items-center gap-2"
        >
          <svg lucideSparkles class="size-4" aria-hidden="true"></svg>
          {{ t()('calcAssistant') }}
        </h2>
        <p hlmCardDescription>{{ t()('calcAssistantHelp') }}</p>
      </div>
      <div hlmCardContent class="grid gap-3">
        @for (item of open(); track key(item)) {
          <article class="grid gap-2 rounded-md border p-3 text-sm">
            <p class="m-0">
              <strong class="font-medium">{{ words(item) }}</strong>
              <span class="block text-muted-foreground">{{
                origin(item)
              }}</span>
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                hlmBtn
                type="button"
                size="sm"
                variant="outline"
                [disabled]="busy()"
                (click)="take(item)"
              >
                <nabs-action-icon
                  [action]="item.kind === 'missing' ? 'create' : 'confirm'"
                />
                {{
                  item.kind === 'missing'
                    ? t()('calcSuggestAdd')
                    : t()('calcSuggestUse').replace(
                        '{quantity}',
                        amount(item.quantity)
                      )
                }}
              </button>
              <button
                hlmBtn
                type="button"
                size="sm"
                variant="ghost"
                (click)="dismiss(item)"
              >
                <nabs-action-icon action="cancel" />
                {{ t()('calcDismiss') }}
              </button>
              @if (canReadQuotations()) {
                <a
                  hlmBtn
                  size="sm"
                  variant="ghost"
                  [routerLink]="[quotationsRoute, item.quotationId]"
                  [queryParams]="scopeQuery()"
                  ><nabs-action-icon action="open" />
                  {{ t()('calcOpenEarlier') }}</a
                >
              }
            </div>
          </article>
        } @empty {
          @if (calculation().packages.length) {
            <p class="m-0 text-sm text-muted-foreground">
              {{ t()('calcAssistantNone') }}
            </p>
          }
        }

        @if (!asking()) {
          <button
            hlmBtn
            type="button"
            variant="outline"
            class="justify-self-start"
            (click)="asking.set(true)"
          >
            <nabs-action-icon action="prepare" />
            {{ t()('calcFromRequest') }}
          </button>
        } @else {
          <form
            class="grid gap-3 border-t pt-3"
            (submit)="$event.preventDefault(); ask()"
          >
            <p class="m-0 text-sm text-muted-foreground">
              {{ t()('calcFromRequestHelp') }}
            </p>
            <div class="grid gap-1.5">
              <label hlmLabel for="calculation-request">{{
                t()('calcRequestText')
              }}</label>
              <textarea
                hlmTextarea
                id="calculation-request"
                rows="5"
                maxlength="6000"
                [formControl]="request"
              ></textarea>
            </div>
            @if (canUpload()) {
              <nabs-document-drop-zone
                fieldId="calculation-request-file"
                hint="calcRequestFileHint"
                action="calcRequestFile"
                [accept]="accept"
                [multiple]="false"
                [disabled]="waiting()"
                (files)="read($event)"
              />
            }
            <button
              hlmBtn
              type="submit"
              class="justify-self-start"
              [disabled]="waiting() || busy()"
            >
              <nabs-action-icon action="prepare" />
              {{ t()('calcSuggestPackages') }}
            </button>
            <nabs-feedback
              [message]="
                waiting() ? t()('calcAsking') : notice() ? t()(notice()!) : ''
              "
            />
          </form>
        }

        @if (suggested(); as found) {
          @if (found.packages.length || found.shared.length) {
            <div class="grid gap-1 border-t pt-3">
              <h3 class="m-0 text-sm font-semibold">
                {{ t()('calcSuggested') }}
              </h3>
              <p class="m-0 text-sm text-muted-foreground">
                {{ t()('calcSuggestedHelp') }}
              </p>
            </div>
            @for (item of found.packages; track item) {
              <article class="grid gap-2 rounded-md border p-3 text-sm">
                <strong class="font-medium">{{ item.title }}</strong>
                @if (item.text; as text) {
                  <nabs-formatted-text
                    class="text-muted-foreground"
                    [text]="text"
                  />
                }
                <ul class="m-0 grid gap-1 p-0 ps-4">
                  @for (line of item.costs; track line) {
                    <li>{{ suggestedLine(line) }}</li>
                  }
                </ul>
                <div class="flex flex-wrap gap-2">
                  <button
                    hlmBtn
                    type="button"
                    size="sm"
                    [disabled]="busy()"
                    (click)="takePackage(item)"
                  >
                    <nabs-action-icon action="create" />
                    {{ t()('calcTakePackage') }}
                  </button>
                  <button
                    hlmBtn
                    type="button"
                    size="sm"
                    variant="ghost"
                    (click)="drop(item)"
                  >
                    <nabs-action-icon action="cancel" />
                    {{ t()('calcDismiss') }}
                  </button>
                </div>
              </article>
            }
            @for (line of found.shared; track line) {
              <article class="grid gap-2 rounded-md border p-3 text-sm">
                <span>{{ suggestedLine(line) }}</span>
                <div class="flex flex-wrap gap-2">
                  <button
                    hlmBtn
                    type="button"
                    size="sm"
                    [disabled]="busy()"
                    (click)="takeShared(line)"
                  >
                    <nabs-action-icon action="create" />
                    {{ t()('calcTakeShared') }}
                  </button>
                  <button
                    hlmBtn
                    type="button"
                    size="sm"
                    variant="ghost"
                    (click)="drop(line)"
                  >
                    <nabs-action-icon action="cancel" />
                    {{ t()('calcDismiss') }}
                  </button>
                </div>
              </article>
            }
          }
        }
      </div>
    </section>
  `,
})
export class CalculationAssistant {
  readonly calculation = input.required<Calculation>();
  readonly busy = input(false);
  /** The calculation with what the person took over; the page saves it. */
  readonly changed = output<CalculationInput>();

  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  private readonly format = inject(Values).format;
  protected readonly quotationsRoute = salesQuotationsRoute;
  protected readonly accept = inboxAccept;
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  private readonly has = (grant: string) =>
    this.api.grant()?.permissions.includes(grant) ?? false;
  protected readonly canReadQuotations = computed(() =>
    this.has(quotationGrants.read),
  );
  protected readonly canUpload = computed(
    () => this.has('documents.upload') && this.has(documentReadGrant),
  );
  private readonly found = signal<CalculationSuggestion[]>([]);
  private readonly dismissed = signal<ReadonlySet<string>>(new Set());
  protected readonly open = computed(() =>
    this.found()
      .filter((item) => !this.dismissed().has(this.key(item)))
      .slice(0, 3),
  );
  protected readonly asking = signal(false);
  protected readonly waiting = signal(false);
  protected readonly notice = signal<Message | null>(null);
  protected readonly suggested = signal<AssistantSuggestion | null>(null);
  protected readonly request = new FormControl('', { nonNullable: true });
  private readonly lifetime = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
    const state = computed(() => {
      const { quotationId, version, revision } = this.calculation();
      return `${quotationId}:${version}:${revision}`;
    });
    effect((onCleanup) => {
      state();
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      untracked(() => {
        // A new calculation usually starts from what the customer asked for.
        if (!this.calculation().packages.length) this.asking.set(true);
        void readSuggestions(
          this.calculation().quotationId,
          this.api.requestHeaders(),
          controller.signal,
        ).then((read) => {
          if (!controller.signal.aborted)
            this.found.set(read.kind === 'ok' ? read.value : []);
        });
      });
    });
  }

  protected key(item: CalculationSuggestion) {
    return [
      item.kind,
      item.costId ?? item.packageId,
      item.name,
      item.quotationId,
    ].join(':');
  }

  protected amount(quantity: { value: string; unit: string } | null) {
    return quantity
      ? this.format().quantity(quantity.value, quantity.unit)
      : '';
  }

  protected words(item: CalculationSuggestion) {
    const detail =
      this.amount(item.quantity) ||
      (item.amount ? this.format().money(item.amount.amount) : '');
    const text = this.t()(
      item.kind === 'missing' ? 'calcSuggestMissing' : 'calcSuggestHours',
    )
      .replace('{name}', item.name)
      .replace('{quantity}', detail);
    return item.kind === 'missing' && detail ? `${text} (${detail})` : text;
  }

  protected origin(item: CalculationSuggestion) {
    const from = this.t()('calcSuggestFrom')
      .replace('{number}', item.number ?? this.t()('calcSuggestDraft'))
      .replace('{customer}', item.customer);
    return item.package
      ? `${from}, ${this.t()('calcSuggestPackage').replace('{package}', item.package)}`
      : from;
  }

  protected dismiss(item: CalculationSuggestion) {
    this.dismissed.update((keys) => new Set(keys).add(this.key(item)));
  }

  protected take(item: CalculationSuggestion) {
    const input = calculationInput(this.calculation());
    const costs = item.packageId
      ? input.packages.find(({ id }) => id === item.packageId)?.costs
      : input.shared;
    if (!costs) return;
    const note = this.origin(item).slice(0, 200);
    if (item.kind === 'hours') {
      const at = costs.findIndex(({ id }) => id === item.costId);
      if (at < 0 || !item.quantity) return;
      costs[at] = { ...costs[at], quantity: item.quantity, note };
    } else
      costs.push({
        id: crypto.randomUUID(),
        kind: item.costKind,
        title: item.name,
        ...(item.sku ? { sku: item.sku } : {}),
        ...(item.quantity ? { quantity: item.quantity } : {}),
        ...(item.costRate ? { cost_rate: item.costRate } : {}),
        ...(item.chargeRate ? { charge_rate: item.chargeRate } : {}),
        ...(item.amount ? { amount: item.amount } : {}),
        note,
      });
    this.dismiss(item);
    this.changed.emit(input);
  }

  // --- packages from a request ----------------------------------------------

  protected async read(files: File[]) {
    const file = files[0];
    if (!file || this.waiting()) return;
    this.waiting.set(true);
    this.notice.set(null);
    const kept = await uploadToInbox(file, {
      headers: () => this.api.requestHeaders(),
      current: () => !this.lifetime.signal.aborted,
      signal: this.lifetime.signal,
    });
    if (this.lifetime.signal.aborted) return;
    this.waiting.set(false);
    if ('message' in kept) this.notice.set(kept.message);
    else await this.ask(kept.documentId);
  }

  protected async ask(documentId?: string) {
    const text = this.request.value.trim();
    if (this.waiting() || (!text && !documentId)) return;
    this.waiting.set(true);
    this.notice.set(null);
    const answer = await askAssistant(
      {
        task: 'packages',
        ...(text ? { text } : {}),
        ...(documentId ? { document_id: documentId } : {}),
      },
      this.api.requestHeaders(),
      this.lifetime.signal,
    );
    if (this.lifetime.signal.aborted) return;
    this.waiting.set(false);
    if (answer.kind !== 'ok') {
      this.notice.set('calcAssistantBusy');
      return;
    }
    if (answer.value.reason) {
      this.notice.set(assistantReason(answer.value.reason));
      return;
    }
    this.suggested.set(answer.value);
  }

  protected suggestedLine(line: SuggestedCost) {
    const detail =
      this.amount(line.quantity) ||
      (line.amount ? this.format().money(line.amount.amount) : '');
    const source = line.source
      ? this.t()('calcSuggestFrom')
          .replace(
            '{number}',
            line.source.number ?? this.t()('calcSuggestDraft'),
          )
          .replace('{customer}', line.source.customer)
      : '';
    return [line.title, detail, source].filter(Boolean).join(' · ');
  }

  private cost(line: SuggestedCost): CostInput {
    const note = line.source ? this.suggestedLine(line).slice(0, 200) : '';
    return {
      id: crypto.randomUUID(),
      // Hours or an amount nobody named stay open for the person.
      kind: line.kind,
      title: line.title,
      ...(line.sku ? { sku: line.sku } : {}),
      ...(line.quantity ? { quantity: line.quantity } : {}),
      ...(line.amount ? { amount: line.amount } : {}),
      ...(note ? { note } : {}),
    };
  }

  protected takePackage(item: AssistantSuggestion['packages'][number]) {
    const input = calculationInput(this.calculation());
    input.packages.push({
      id: crypto.randomUUID(),
      title: item.title,
      ...(item.text ? { text: item.text } : {}),
      costs: item.costs.map((line) => this.cost(line)),
    });
    this.drop(item);
    this.changed.emit(input);
  }

  protected takeShared(line: SuggestedCost) {
    const input = calculationInput(this.calculation());
    input.shared.push(this.cost(line));
    this.drop(line);
    this.changed.emit(input);
  }

  protected drop(item: unknown) {
    this.suggested.update(
      (found) =>
        found && {
          ...found,
          packages: found.packages.filter((other) => other !== item),
          shared: found.shared.filter((other) => other !== item),
        },
    );
  }
}
