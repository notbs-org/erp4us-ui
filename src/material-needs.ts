import {
  Component,
  computed,
  inject,
  input,
  resource,
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import {
  materialNeedsGrants,
  readMaterialNeeds,
  type BuildQuestion,
} from './material-needs-api';
import type { Message } from './messages';
import type { ExportSource } from './table-export';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';
import { stockRunGrants, stockRunsRoute } from './stock-run-api';
import { StatusLabel } from './ui';

export type NeedsReader = ReturnType<typeof materialNeedsReader>;

/** Reads the net needs of the question; call it in an injection context. */
export function materialNeedsReader(question: Signal<BuildQuestion | null>) {
  const api = inject(ArticleApi);
  const allowed = computed(() => {
    const held = api.grant()?.permissions ?? [];
    return materialNeedsGrants.every((name) => held.includes(name));
  });
  const read = resource({
    params: () => {
      api.scopedContext();
      const asked = question();
      return asked && allowed()
        ? { asked, headers: api.requestHeaders() }
        : undefined;
    },
    loader: ({ params, abortSignal: signal }) =>
      readMaterialNeeds(params.asked, { headers: params.headers, signal }),
  });
  return {
    question,
    allowed,
    loading: read.isLoading,
    /** The answer to this question; never an earlier one. */
    needs: computed(() => {
      const result = read.isLoading() ? undefined : read.value();
      return result?.kind === 'ok' ? result.value : null;
    }),
    failed: computed(() => {
      const result = read.isLoading() ? undefined : read.value();
      return result && result.kind !== 'ok' ? result.kind : null;
    }),
    /** The missing parts of this question as a file. */
    exportFrom: computed((): ExportSource | null => {
      const asked = question();
      return asked && allowed()
        ? {
            path: '/v1/procurement/material-needs',
            query: {
              sku: asked.sku,
              product_revision: asked.revision,
              quantity: asked.quantity,
            },
            name: 'exportMissing',
          }
        : null;
    }),
    reload: () => read.reload(),
  };
}

// "5 of 5 assemblies ready, final assembly possible": whether a build can
// start, in one line. What cannot be read is unknown, never zero.
@Component({
  selector: 'nabs-build-readiness',
  imports: [ActionIcon, HlmButtonImports, RouterLink, StatusLabel],
  template: `
    @let read = reader();
    @if (read.allowed() && read.question()) {
      <div
        class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2"
        role="status"
      >
        @if (read.loading()) {
          <span class="text-muted-foreground">{{ t()('needsLoading') }}</span>
        } @else if (read.failed()) {
          <nabs-status-label tone="warning">{{
            t()('needsUnknown')
          }}</nabs-status-label>
          <span class="text-sm">{{ t()('needsUnknownHelp') }}</span>
          <button
            hlmBtn
            variant="outline"
            size="sm"
            type="button"
            (click)="read.reload()"
          >
            <nabs-action-icon action="retry" />{{ t()('needsRetry') }}
          </button>
        } @else if (summary(); as said) {
          @if (said.finished) {
            <nabs-status-label tone="success">{{
              said.finished
            }}</nabs-status-label>
            <span>{{ said.further }}</span>
          }
          <nabs-status-label [tone]="said.ready ? 'success' : 'warning'">{{
            said.title
          }}</nabs-status-label>
          <span>{{ said.text }}</span>
          @if (withLink() && canBuild()) {
            <a
              hlmBtn
              variant="outline"
              size="sm"
              class="no-underline"
              [routerLink]="route"
              [queryParams]="buildQuery()"
              ><nabs-action-icon action="assemble" />{{ t()('needsOpen') }}</a
            >
          }
        }
      </div>
    }
  `,
})
export class BuildReadiness {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  readonly reader = input.required<NeedsReader>();
  /** Offers the way to the build page. */
  readonly withLink = input(false);
  protected readonly route = stockRunsRoute;
  protected readonly canBuild = computed(
    () => this.api.grant()?.permissions.includes(stockRunGrants.read) ?? false,
  );
  protected readonly buildQuery = computed(() => ({
    ...recordScopeQuery(this.api.grant()),
    ...this.reader().question(),
  }));
  protected readonly summary = computed(() => {
    const needs = this.reader().needs();
    if (!needs) return null;
    const t = this.t();
    const say = (key: Message, count: number, total = 0) =>
      t(key)
        .replace('{count}', String(count))
        .replace('{total}', String(total));
    const last = needs.builds[needs.builds.length - 1];
    const own = last.parts.filter((part) => part.built);
    const sum = (key: 'needed' | 'inStock') =>
      own.reduce((total, part) => total + part[key], 0);
    const missing = needs.purchases.filter((part) => part.missing > 0).length;
    const drafted = needs.purchases.filter((part) => part.drafted > 0).length;
    const coming = needs.purchases.some((part) => part.onOrder > 0);
    const builds = needs.builds.length - 1;
    const text = [
      own.length
        ? say('needsAssembliesReady', sum('inStock'), sum('needed'))
        : '',
      last.ready
        ? ''
        : missing
          ? say(missing === 1 ? 'needsMissingOne' : 'needsMissing', missing)
          : drafted
            ? ''
            : coming
              ? t('needsComing')
              : t('needsAllParts'),
      !last.ready && drafted
        ? say(drafted === 1 ? 'needsDraftedOne' : 'needsDrafted', drafted)
        : '',
      !last.ready && builds
        ? say(builds === 1 ? 'needsBuildsOne' : 'needsBuilds', builds)
        : '',
    ];
    return {
      // The needs are those of further pieces: finished ones come first.
      finished: needs.inStock ? say('needsFinished', needs.inStock) : '',
      further: say('needsFurther', last.quantity),
      ready: last.ready,
      title: t(
        !last.ready
          ? 'needsNotReady'
          : own.length
            ? 'needsFinalReady'
            : 'needsReady',
      ),
      text: text.filter(Boolean).join(' '),
    };
  });
}
