import {
  Component,
  computed,
  effect,
  inject,
  Injectable,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmLabel } from '@spartan-ng/helm/label';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { ownerRead, ownerWrite } from './owner-client';
import { Preferences } from './preferences';
import { Feedback } from './ui';

export const functionsManageGrant = 'registry.functions.manage';
const functionsPath = '/v1/registry/functions';

export interface CompanyFunctions {
  readonly revision: number;
  readonly workingTime: boolean;
  readonly bankStatement: boolean;
  /** Nobody is to be invited; the first setup does not ask for it. */
  readonly worksAlone: boolean;
}
const none: CompanyFunctions = {
  revision: 0,
  workingTime: false,
  bankStatement: false,
  worksAlone: false,
};

export function readFunctions(
  headers: Record<string, string>,
  signal: AbortSignal,
) {
  return ownerRead(functionsPath, { headers, signal }, decodeFunctions);
}

function decodeFunctions(value: unknown): CompanyFunctions | null {
  if (value === null || typeof value !== 'object') return null;
  const body = value as Record<string, unknown>;
  return typeof body['revision'] === 'number'
    ? {
        revision: body['revision'],
        workingTime: body['working_time'] === true,
        bankStatement: body['bank_statement'] === true,
        worksAlone: body['works_alone'] === true,
      }
    : null;
}

/** What the company has switched on, read once per company. Without an answer
 * nothing is on. */
@Injectable({ providedIn: 'root' })
export class CompanyFunctionsSetting {
  private readonly api = inject(ArticleApi);
  /** Null until the answer is there. */
  readonly settings = signal<CompanyFunctions | null>(null);
  readonly workingTime = computed(() => !!this.settings()?.workingTime);
  readonly bankStatement = computed(() => !!this.settings()?.bankStatement);
  private controller?: AbortController;
  private readonly attempt = signal(0);

  constructor() {
    effect(() => {
      this.api.scopedContext();
      this.attempt();
      const signedIn = !!this.api.grant() && this.api.freshCredential();
      untracked(() => {
        this.controller?.abort();
        this.settings.set(null);
        if (!signedIn) return;
        const { signal } = (this.controller = new AbortController());
        void readFunctions(this.api.requestHeaders(), signal).then((read) => {
          if (!signal.aborted)
            this.settings.set(read.kind === 'ok' ? read.value : none);
        });
      });
    });
  }

  /** Saves the choice; what the person is told. */
  async change(next: CompanyFunctions): Promise<Message> {
    const signal = this.controller?.signal;
    if (!signal) return 'functionsFailed';
    const written = await ownerWrite(
      functionsPath,
      {
        expected_revision: next.revision,
        working_time: next.workingTime,
        bank_statement: next.bankStatement,
        works_alone: next.worksAlone,
      },
      { headers: this.api.requestHeaders(), signal, method: 'PUT' },
      decodeFunctions,
    );
    if (written.kind === 'ok') {
      this.settings.set(written.value);
      return 'functionsSaved';
    }
    // Somebody else switched something meanwhile: show that first.
    if (written.kind === 'conflict') this.attempt.update((value) => value + 1);
    return written.kind === 'denied' ? 'functionsDenied' : 'functionsFailed';
  }
}

// Administration → Companies: functions a company may do without. Saved when
// clicked; switching one off hides it and deletes nothing.
@Component({
  selector: 'nabs-company-functions',
  imports: [Feedback, HlmCheckbox, HlmLabel],
  template: `
    @if (allowed() && shown(); as current) {
      <section
        class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground"
        aria-labelledby="company-functions-title"
      >
        <h2
          id="company-functions-title"
          class="mt-0 mb-3 text-base font-semibold"
        >
          {{ t()('functionsTitle') }}
        </h2>
        <div class="grid gap-4">
          @for (choice of choices; track choice.key) {
            <label hlmLabel class="flex items-start gap-3 leading-normal">
              <hlm-checkbox
                class="mt-0.5"
                [checked]="current[choice.key]"
                [disabled]="busy()"
                (checkedChange)="save(choice.key, $event)"
              />
              <span class="grid gap-1">
                <span>{{ t()(choice.label) }}</span>
                <small class="font-normal text-muted-foreground">{{
                  t()(choice.hint)
                }}</small>
              </span>
            </label>
          }
        </div>
        <nabs-feedback
          [tone]="message() === 'functionsSaved' ? 'success' : 'error'"
          [message]="message() ? t()(message()!) : ''"
        />
      </section>
    }
  `,
})
export class CompanyFunctionsCard {
  private readonly api = inject(ArticleApi);
  protected readonly setting = inject(CompanyFunctionsSetting);
  protected readonly t = inject(Preferences).t;
  protected readonly allowed = computed(
    () => !!this.api.grant()?.permissions.includes(functionsManageGrant),
  );
  /** What the person clicked, back to the saved choice if saving fails. */
  protected readonly shown = linkedSignal(() => this.setting.settings());
  protected readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  protected readonly choices = [
    {
      key: 'workingTime',
      label: 'functionWorkingTime',
      hint: 'functionWorkingTimeHint',
    },
    {
      key: 'bankStatement',
      label: 'functionBankStatement',
      hint: 'functionBankStatementHint',
    },
  ] as const;

  protected async save(key: 'workingTime' | 'bankStatement', on: boolean) {
    const current = this.setting.settings();
    if (!current) return;
    const next = { ...current, [key]: on };
    this.shown.set(next);
    this.busy.set(true);
    this.message.set(null);
    this.message.set(await this.setting.change(next));
    this.shown.set(this.setting.settings());
    this.busy.set(false);
  }
}
