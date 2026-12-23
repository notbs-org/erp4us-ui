import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideListOrdered, LucidePackage } from '@lucide/angular';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { ActionIcon } from './action-icon';
import { ArticleApi, classificationDefine } from './article-api';
import { readArticleCatalog } from './article-catalog-api';
import { setAttributeOrder } from './article-classification-api';
import { pooled } from './article-insights-api';
import { ArticlePicture } from './article-picture';
import type { CatalogTraits } from './catalog-traits';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';
import { Feedback } from './ui';

type Picture = { article: string; image: string };

/** Clicks through to an article: a class, then one characteristic after the
 * other, each step with what is left. The list below shows the articles. */
@Component({
  selector: 'nabs-article-catalogue',
  imports: [
    ActionIcon,
    ArticlePicture,
    Feedback,
    HlmButtonImports,
    HlmDialogImports,
    HlmToggleGroupImports,
    LucideListOrdered,
    LucidePackage,
    RouterLink,
  ],
  template: `
    @if (!traits().category()) {
      <ul class="tiles" [attr.aria-label]="t()('catalogueClasses')">
        @for (item of classes(); track item.id) {
          <li>
            <a
              hlmBtn
              variant="outline"
              class="tile"
              routerLink="/products"
              [queryParams]="classLink(item.id)"
            >
              @if (pictures().get(item.id); as picture) {
                <nabs-article-picture
                  [articleId]="picture.article"
                  [imageId]="picture.image"
                />
              } @else {
                <span class="symbol"
                  ><svg lucidePackage aria-hidden="true"></svg
                ></span>
              }
              <span class="text">
                <span class="name">{{ item.name }}</span>
                <span class="count">{{ articles(item.articles) }}</span>
              </span>
            </a>
          </li>
        } @empty {
          <li>{{ t()('catalogueEmpty') }}</li>
        }
      </ul>
    } @else {
      <div class="flex flex-wrap items-center gap-2">
        @if (traits().steps().length > 1 && step(); as current) {
          <hlm-toggle-group
            type="single"
            variant="outline"
            size="sm"
            class="flex-wrap"
            [nullable]="false"
            [value]="current.facet.attributeId"
            (valueChange)="chosen.set($any($event))"
            [attr.aria-label]="t()('catalogueNextBy')"
          >
            @for (item of traits().steps(); track item.facet.attributeId) {
              <button
                hlmToggleGroupItem
                class="data-[state=on]:bg-(--accent-soft) data-[state=on]:font-semibold data-[state=on]:text-(--accent)"
                [value]="item.facet.attributeId"
              >
                {{ item.facet.name }}
              </button>
            }
          </hlm-toggle-group>
        }
        @if (canOrder()) {
          <button
            hlmBtn
            variant="ghost"
            size="sm"
            type="button"
            aria-haspopup="dialog"
            (click)="edit()"
          >
            <svg lucideListOrdered aria-hidden="true"></svg>
            {{ t()('catalogueOrder') }}
          </button>
        }
      </div>
      @if (step(); as current) {
        <ul class="tiles values" [attr.aria-label]="current.facet.name">
          @for (item of current.values; track item.value) {
            <li>
              <button
                hlmBtn
                variant="outline"
                class="tile"
                type="button"
                (click)="
                  picked.emit({
                    key: current.facet.attributeId,
                    value: '' + item.value,
                  })
                "
              >
                <span class="text">
                  <span class="name">{{
                    traits().valueLabel(current.facet, item.value)
                  }}</span>
                  <span class="count">{{ articles(item.count) }}</span>
                </span>
              </button>
            </li>
          }
        </ul>
      }
    }
    <hlm-dialog #orderDialog>
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>
            {{ t()('catalogueOrder') }} · {{ traits().category()?.name }}
          </h2>
          <p hlmDialogDescription>{{ t()('catalogueOrderHelp') }}</p>
        </hlm-dialog-header>
        <ol class="m-0 grid list-none gap-1 p-0">
          @for (
            item of draft();
            track item.id;
            let index = $index;
            let first = $first;
            let last = $last
          ) {
            <li class="flex items-center gap-2 rounded-md border px-3 py-1">
              <span class="min-w-0 flex-1 [overflow-wrap:anywhere]"
                >{{ index + 1 }}. {{ item.name }}</span
              >
              <button
                hlmBtn
                variant="ghost"
                size="icon-sm"
                type="button"
                [disabled]="first || busy()"
                [attr.aria-label]="t()('catalogueUp') + ': ' + item.name"
                (click)="move(index, -1)"
              >
                <nabs-action-icon action="moveUp" />
              </button>
              <button
                hlmBtn
                variant="ghost"
                size="icon-sm"
                type="button"
                [disabled]="last || busy()"
                [attr.aria-label]="t()('catalogueDown') + ': ' + item.name"
                (click)="move(index, 1)"
              >
                <nabs-action-icon action="moveDown" />
              </button>
            </li>
          }
        </ol>
        <nabs-feedback
          tone="error"
          [message]="notice() ? t()(notice()!) : ''"
        />
        <hlm-dialog-footer>
          @if (traits().byHand()) {
            <button
              hlmBtn
              variant="outline"
              type="button"
              [disabled]="busy()"
              (click)="save([])"
            >
              <nabs-action-icon action="retry" />
              {{ t()('catalogueOrderReset') }}
            </button>
          }
          <button hlmBtn type="button" [disabled]="busy()" (click)="save()">
            <nabs-action-icon action="save" />
            {{ t()('catalogueOrderSave') }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
      margin-block-end: var(--space-3);
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .values {
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 10rem), 1fr));
    }
    .tile {
      inline-size: 100%;
      block-size: 100%;
      min-block-size: 3.5rem;
      justify-content: flex-start;
      gap: var(--space-3);
      padding: var(--space-2) var(--space-3);
      white-space: normal;
      text-align: start;
    }
    .symbol {
      display: inline-grid;
      place-items: center;
      flex: none;
      inline-size: 2.5rem;
      block-size: 2.5rem;
      border-radius: var(--radius-md, 6px);
      background: var(--nav);
      color: var(--accent);
    }
    .text {
      display: grid;
      min-inline-size: 0;
    }
    .name {
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    .count {
      color: var(--muted);
      font-weight: 400;
      font-size: 0.875rem;
    }
  `,
})
export class ArticleCatalogue {
  readonly traits = input.required<CatalogTraits>();
  /** A value to narrow the list by. */
  readonly picked = output<{ key: string; value: string }>();
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly classes = computed(() =>
    this.traits()
      .categories()
      .filter(({ articles }) => articles > 0)
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  protected readonly chosen = linkedSignal({
    source: () => this.traits().category(),
    computation: (): string | null => null,
  });
  /** The characteristic to choose next: the person's pick, else the first. */
  protected readonly step = computed(() => {
    const steps = this.traits().steps();
    return (
      steps.find(({ facet }) => facet.attributeId === this.chosen()) ??
      steps.at(0)
    );
  });
  protected readonly canOrder = computed(
    () =>
      this.traits().attributes().length > 1 &&
      !!this.api.grant()?.permissions.includes(classificationDefine),
  );
  protected readonly pictures = signal<ReadonlyMap<string, Picture>>(new Map());
  private readonly dialog = viewChild<HlmDialog>('orderDialog');
  protected readonly draft = signal<readonly { id: string; name: string }[]>(
    [],
  );
  protected readonly busy = signal(false);
  protected readonly notice = signal<Message | null>(null);

  constructor() {
    // A class shows the picture of its first article that has one.
    effect((cleanup) => {
      const classes = this.classes();
      if (this.traits().category() || !classes.length) return;
      const controller = new AbortController();
      cleanup(() => controller.abort());
      const headers = this.api.requestHeaders();
      void pooled(
        classes.map(({ id }) => id),
        4,
        async (id) => {
          const reference = classes.find((item) => item.id === id);
          if (!reference || controller.signal.aborted) return null;
          const result = await readArticleCatalog(
            { kind: 'browse', skuPrefix: '', name: '' },
            null,
            'sku',
            headers,
            controller.signal,
            10,
            { reference, filters: [] },
          );
          const found =
            'page' in result
              ? result.page.items.find(({ picture }) => picture)
              : undefined;
          return found?.picture
            ? { article: found.id, image: found.picture.id }
            : null;
        },
        (id, picture) => {
          if (picture && !controller.signal.aborted)
            this.pictures.update((all) => new Map(all).set(id, picture));
        },
      );
    });
  }

  protected classLink(id: string) {
    return {
      ...recordScopeQuery(this.api.grant()),
      view: 'catalogue',
      class: id,
    };
  }

  protected articles(count: number) {
    return this.t()(
      count === 1 ? 'catalogueArticle' : 'catalogueArticles',
    ).replace('{count}', count.toLocaleString(this.preferences.locale()));
  }

  protected edit() {
    this.notice.set(null);
    this.draft.set(
      this.traits()
        .attributes()
        .map(({ attributeId, name }) => ({ id: attributeId, name })),
    );
    this.dialog()?.open();
  }

  protected move(index: number, by: 1 | -1) {
    this.draft.update((items) => {
      const next = [...items];
      const [item] = next.splice(index, 1);
      next.splice(index + by, 0, item);
      return next;
    });
  }

  protected async save(ids = this.draft().map(({ id }) => id)) {
    const category = this.traits().category();
    if (!category || this.busy()) return;
    const context = this.api.scopedContext();
    this.busy.set(true);
    const result = await setAttributeOrder(
      category.id,
      ids,
      this.api.requestHeaders(),
      new AbortController().signal,
    );
    this.busy.set(false);
    if (context !== this.api.scopedContext()) return;
    if (result.kind !== 'ok') {
      this.notice.set(
        result.kind === 'denied'
          ? 'catalogueOrderDenied'
          : 'catalogueOrderFailed',
      );
      return;
    }
    this.dialog()?.close();
    this.traits().reload();
  }
}
