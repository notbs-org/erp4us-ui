import {
  computed,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { ArticleApi } from './article-api';
import { ownerRead } from './owner-client';

const functionsPath = '/v1/registry/functions';

export interface CompanyFunctions {
  readonly revision: number;
  readonly workingTime: boolean;
  readonly bankStatement: boolean;
}
const none: CompanyFunctions = {
  revision: 0,
  workingTime: false,
  bankStatement: false,
};

function decodeFunctions(value: unknown): CompanyFunctions | null {
  if (value === null || typeof value !== 'object') return null;
  const body = value as Record<string, unknown>;
  return typeof body['revision'] === 'number'
    ? {
        revision: body['revision'],
        workingTime: body['working_time'] === true,
        bankStatement: body['bank_statement'] === true,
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

  constructor() {
    effect(() => {
      this.api.scopedContext();
      const signedIn = !!this.api.grant() && this.api.freshCredential();
      untracked(() => {
        this.controller?.abort();
        this.settings.set(null);
        if (!signedIn) return;
        const { signal } = (this.controller = new AbortController());
        void ownerRead(
          functionsPath,
          { headers: this.api.requestHeaders(), signal },
          decodeFunctions,
        ).then((read) => {
          if (!signal.aborted)
            this.settings.set(read.kind === 'ok' ? read.value : none);
        });
      });
    });
  }
}
