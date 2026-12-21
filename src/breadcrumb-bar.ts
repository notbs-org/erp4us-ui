import {
  Component,
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
  type Signal,
  type TemplateRef,
} from '@angular/core';
import { type Params } from '@angular/router';
import { HlmBreadcrumbImports } from '@spartan-ng/helm/breadcrumb';
import { DocumentTitle } from './document-title';
import type { Message } from './messages';
import { CurrentModule } from './navigation';
import { Preferences } from './preferences';

/** One breadcrumb: a translated label, or a record's own text. */
export interface Crumb {
  readonly label?: Message;
  readonly text?: string;
  readonly route: string | readonly string[];
  readonly queryParams?: Params;
  readonly fragment?: string;
}

/** The current page's heading and contextual help in the shell. */
export interface PageCrumbSource {
  readonly title: Signal<string>;
  readonly crumbs: Signal<readonly Crumb[]>;
  readonly description: Signal<string | undefined>;
  readonly settings: Signal<TemplateRef<unknown> | undefined>;
  readonly settingsLabel: Signal<Message>;
}

/** The page headers on screen; the newest one feeds the breadcrumb bar. */
@Injectable({ providedIn: 'root' })
export class PageCrumbs {
  private readonly pages = signal<readonly PageCrumbSource[]>([]);
  readonly current = computed(() => this.pages().at(-1));
  private readonly documentTitle = inject(DocumentTitle);
  readonly currentLabel = computed(
    () =>
      this.documentTitle.recordLabel() ??
      this.current()?.title() ??
      this.documentTitle.routeTitle(),
  );

  /** Registers a page header until `destroyRef` ends. */
  register(source: PageCrumbSource, destroyRef = inject(DestroyRef)): void {
    this.pages.update((pages) => [...pages, source]);
    destroyRef.onDestroy(() =>
      this.pages.update((pages) => pages.filter((item) => item !== source)),
    );
  }
}

/**
 * The path to this page in the inset header, e.g.
 * `Sales › Quotations › SQ-00000002` (spartan Breadcrumb). It starts with
 * the module and its nav entries down to the active one; the page header's
 * own parents replace a same-named entry (they may carry the record scope) or
 * follow it. The record's label, else the page title, closes the trail
 * unlinked.
 */
@Component({
  selector: 'nabs-breadcrumb-bar',
  imports: [HlmBreadcrumbImports],
  host: { class: 'block min-w-0', '[hidden]': '!here()' },
  template: `
    <nav hlmBreadcrumb [aria-label]="t()('breadcrumbs')">
      <ol hlmBreadcrumbList class="flex-nowrap whitespace-nowrap">
        @for (item of trail(); track $index) {
          <li hlmBreadcrumbItem class="min-w-0 shrink">
            <a
              hlmBreadcrumbLink
              class="truncate"
              [link]="item.route"
              [queryParams]="item.queryParams"
              [fragment]="item.fragment"
              >{{ text(item) }}</a
            >
          </li>
          <li hlmBreadcrumbSeparator></li>
        }
        <li hlmBreadcrumbItem class="min-w-0 shrink-[0.2]">
          <span hlmBreadcrumbPage class="truncate font-semibold">{{
            here()
          }}</span>
        </li>
      </ol>
    </nav>
  `,
})
export class BreadcrumbBar {
  protected readonly t = inject(Preferences).t;
  private readonly routeTrail = inject(CurrentModule).trail;
  private readonly crumbs = inject(PageCrumbs);
  private readonly page = this.crumbs.current;

  protected text(crumb: Crumb): string {
    return crumb.text ?? (crumb.label ? this.t()(crumb.label) : '');
  }

  private readonly path = computed<readonly Crumb[]>(() => {
    const trail: Crumb[] = [...this.routeTrail()];
    for (const crumb of this.page()?.crumbs() ?? []) {
      const name = this.text(crumb);
      const at = trail.findIndex((item) => this.text(item) === name);
      if (at < 0) trail.push(crumb);
      else trail[at] = crumb;
    }
    return trail;
  });

  /** This page: its record, its header's title, else the route's title or
   * the last route entry. */
  protected readonly here = computed(() => {
    const last = this.path().at(-1);
    return this.crumbs.currentLabel() ?? (last ? this.text(last) : undefined);
  });

  protected readonly trail = computed<readonly Crumb[]>(() => {
    const own = new Set([this.here(), this.page()?.title()]);
    return this.path().filter((crumb) => !own.has(this.text(crumb)));
  });
}
