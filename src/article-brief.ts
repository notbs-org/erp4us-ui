import {
  Component,
  computed,
  effect,
  inject,
  Injectable,
  input,
  signal,
} from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { ArticleApi, classificationRead } from './article-api';
import { readPimCatalog, type CatalogArticle } from './article-catalog-api';
import {
  readAssignment,
  readClassificationRevision,
  type Nominal,
} from './article-classification-api';
import { ArticleKindIcon } from './article-kind';
import { ArticlePicture } from './article-picture';
import { nominalLabel } from './classification-values';
import { readSalesText } from './document-text-api';
import { Preferences } from './preferences';
import { RecordLink } from './record-link';
import { TagChips } from './record-tags';

const mostTraits = 5;

type Trait = { name: string; nominal: Nominal };
type Details = { text: string | null; traits: readonly Trait[] };

/** What tells an article apart, read once per company, organization and
 * article. A failed read is not kept, so the next one asks again. */
@Injectable({ providedIn: 'root' })
export class ArticleBriefs {
  private readonly api = inject(ArticleApi);
  private readonly locale = inject(Preferences).locale;
  private readonly kept = new Map<string, Promise<unknown>>();

  /** Its name, picture and tags. */
  article(sku: string): Promise<CatalogArticle | null> {
    return this.once(`article ${sku}`, async (headers, signal) => {
      const read = await readPimCatalog(
        sku,
        {},
        null,
        'relevance',
        headers,
        signal,
        undefined,
        5,
      );
      if ('error' in read) throw new Error(read.error);
      return read.page.items.find((item) => item.sku === sku) ?? null;
    });
  }

  /** Its text and characteristics. */
  details(id: string): Promise<Details> {
    const locale = this.locale();
    const classified = !!this.api
      .grant()
      ?.permissions.includes(classificationRead);
    return this.once(`${locale} ${id}`, async (headers, signal) => {
      const [text, traits] = await Promise.all([
        readSalesText(id, headers, signal),
        classified ? this.traits(id, locale, headers, signal) : [],
      ]);
      return { text: text.kind === 'ok' ? text.value.text : null, traits };
    });
  }

  private async traits(
    id: string,
    locale: 'de' | 'en',
    headers: Record<string, string>,
    signal: AbortSignal,
  ): Promise<Trait[]> {
    const saved = await readAssignment(headers, signal, id, null);
    if (saved.kind !== 'ready') return [];
    const { class_id, class_revision, values } = saved.value.assignment;
    const schema = await readClassificationRevision(
      headers,
      signal,
      { id: class_id, revision: class_revision },
      locale,
    );
    if (schema.kind !== 'ready') return [];
    return schema.value.slots.flatMap(({ id, definition }) => {
      const nominal = values.find(
        ({ attribute_id }) => attribute_id === id,
      )?.nominal;
      return nominal && definition.kind === 'ready'
        ? [{ name: definition.value.name, nominal }]
        : [];
    });
  }

  private once<T>(
    what: string,
    read: (headers: Record<string, string>, signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const headers = this.api.requestHeaders();
    const key = [
      headers['X-Nabs-Tenant'],
      headers['X-Nabs-Organization'],
      what,
    ].join(' ');
    const known = this.kept.get(key) as Promise<T> | undefined;
    if (known) return known;
    const found = read(headers, AbortSignal.timeout(10_000));
    this.kept.set(key, found);
    void found.catch(() => this.kept.delete(key));
    return found;
  }
}

/** An article where another record is about it: its name, and with `full` also
 * its picture, a little text, the first characteristics and its tags. */
@Component({
  selector: 'nabs-article-brief',
  imports: [ArticleKindIcon, ArticlePicture, HlmBadge, RecordLink, TagChips],
  host: { class: 'block min-w-0' },
  template: `
    @if (full()) {
      <div class="flex items-start gap-3">
        @if (article(); as found) {
          @if (found.picture; as picture) {
            <nabs-article-picture
              [articleId]="found.id"
              [imageId]="picture.id"
              [alt]="picture.alt"
            />
          }
        }
        <div class="grid min-w-0 flex-1 gap-1.5">
          <div class="[overflow-wrap:anywhere]">
            <nabs-record-link kind="article" [ref]="sku()">{{
              article()?.name ?? name() ?? sku()
            }}</nabs-record-link>
            <span
              class="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              @if (article()?.kind; as kind) {
                <nabs-article-kind [kind]="kind" />
              }
              {{ sku() }}</span
            >
          </div>
          @if (details()?.text ?? text(); as words) {
            <p
              class="m-0 line-clamp-2 text-sm whitespace-pre-line text-muted-foreground"
            >
              {{ words }}
            </p>
          }
          @if (traits(); as list) {
            @if (list.length) {
              <ul
                class="m-0 flex list-none flex-wrap gap-1 p-0"
                [attr.aria-label]="t()('articleNewAttributes')"
              >
                @for (trait of list; track trait.name) {
                  <li hlmBadge variant="outline">
                    <span class="font-normal text-muted-foreground">{{
                      trait.name
                    }}</span>
                    {{ trait.value }}
                  </li>
                }
              </ul>
            }
          }
          @if (article()?.tags; as tags) {
            <nabs-tag-chips [tags]="tags" />
          }
        </div>
      </div>
    } @else {
      <span class="block truncate text-xs">{{
        article()?.name ?? name() ?? sku()
      }}</span>
    }
  `,
})
export class ArticleBrief {
  readonly sku = input.required<string>();
  /** As the record calls it, while the article is read or may not be. */
  readonly name = input<string | null>(null);
  /** What the record says about it; the article's own text comes first. */
  readonly text = input<string | null>(null);
  readonly full = input(false);
  private readonly api = inject(ArticleApi);
  private readonly briefs = inject(ArticleBriefs);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  protected readonly article = signal<CatalogArticle | null>(null);
  protected readonly details = signal<Details | null>(null);
  protected readonly traits = computed(() =>
    this.details()
      ?.traits.slice(0, mostTraits)
      .map(({ name, nominal }) => ({
        name,
        value: nominalLabel(nominal, this.t(), this.preferences.locale()),
      })),
  );

  constructor() {
    effect((cleanup) => {
      const [sku, full] = [this.sku(), this.full()];
      this.api.scopedContext();
      this.preferences.locale();
      this.article.set(null);
      this.details.set(null);
      if (
        !sku ||
        !this.api.grant()?.permissions.includes('master-data.article.read') ||
        !this.api.credentialStillCurrent()
      )
        return;
      let current = true;
      cleanup(() => (current = false));
      this.briefs
        .article(sku)
        .then((found) => {
          if (!current) return null;
          this.article.set(found);
          return full && found ? this.briefs.details(found.id) : null;
        })
        .then(
          (details) => current && this.details.set(details),
          () => undefined,
        );
    });
  }
}
