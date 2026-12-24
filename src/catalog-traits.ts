import {
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  type Signal,
} from '@angular/core';
import { ArticleApi } from './article-api';
import type { CatalogPage } from './article-catalog-api';
import {
  type Assignment,
  type ClassificationFacet,
  type ClassificationFilter,
  type ClassificationReference,
  type FacetValue,
  classificationInterval,
  listClassification,
  maxClassificationFilters,
  readAssignment,
  readClassificationFacets,
} from './article-classification-api';
import { intervalLabel, nominalLabel } from './classification-values';
import { pooled } from './article-insights-api';
import type { ActiveFilter, ListFacet } from './filter-bar';
import { Preferences } from './preferences';
import { listColumns } from './list-columns';
import { shownAmount } from './typed-number';
import { unitName } from './values';

export type Category = ClassificationReference & {
  name: string;
  articles: number;
};
type Choice = {
  filter: Extract<
    ClassificationFilter,
    {
      type:
        'text' | 'enum' | 'boolean' | 'integer_interval' | 'decimal_interval';
    }
  >;
  name: string;
};

/** Class summaries describe a revision, never just the current page. */
export class CatalogTraits {
  private readonly api = inject(ArticleApi);
  private readonly t = inject(Preferences).t;
  private readonly german = inject(Preferences).german;
  private readonly locale = inject(Preferences).locale;
  private readonly context = computed(() =>
    this.api.canReadClassification() &&
    this.api.canSearchArticles() &&
    this.enabled()
      ? this.api.scopedContext()
      : null,
  );
  readonly categories = signal<readonly Category[]>([]);
  private readonly after = linkedSignal({
    source: this.context,
    computation: (): string | null => null,
  });
  private readonly next = signal<string | null>(null);
  readonly discoveryFailed = signal(false);
  readonly category = linkedSignal({
    source: this.context,
    computation: (): Category | null => null,
  });
  private readonly choices = linkedSignal({
    source: this.category,
    computation: (): Choice[] => [],
  });
  /** The most telling characteristic first, as Master Data orders them. */
  readonly attributes = signal<readonly ClassificationFacet[]>([]);
  readonly byHand = signal(false);
  private readonly read = signal(0);
  /** What is left of each characteristic under the chosen filters. */
  private readonly narrowed = signal<readonly ClassificationFacet[] | null>(
    null,
  );
  /** Characteristics to choose from next, with the values that still exist. */
  readonly steps = computed(() => {
    const chosen = this.choices().map(({ filter }) => filter.attributeId);
    if (chosen.length >= maxClassificationFilters) return [];
    return (chosen.length ? (this.narrowed() ?? []) : this.attributes())
      .filter(({ attributeId, type }) => {
        return !chosen.includes(attributeId) && type !== 'multi_select';
      })
      .map((facet) => ({
        facet,
        values: facet.values.filter(({ count }) => count > 0),
      }))
      .filter(({ values }) => values.length > 1);
  });
  private readonly assignments = signal<ReadonlyMap<string, Assignment | null>>(
    new Map(),
  );
  readonly classification = computed(() => {
    const reference = this.category();
    return reference
      ? { reference, filters: this.choices().map((item) => item.filter) }
      : undefined;
  });
  readonly active = computed<ActiveFilter[]>(() => {
    const category = this.category();
    if (!category) return [];
    return [
      { key: 'category', label: category.name },
      ...this.choices().map(({ filter, name }) => ({
        key: filter.attributeId,
        label: `${name}: ${filter.type === 'integer_interval' || filter.type === 'decimal_interval' ? intervalLabel(filter, this.locale()) : nominalLabel(filter, this.t(), this.locale())}`,
      })),
    ];
  });
  readonly columns = listColumns(() => {
    const category = this.category();
    const available = this.attributes().map(
      (attribute) => attribute.attributeId,
    );
    return {
      list: category ? `articles.${category.id}.${category.revision}` : null,
      available,
      defaults: available.slice(0, 3),
    };
  });
  readonly suggested = computed(() =>
    this.attributes().filter((attribute) =>
      this.columns.visible().includes(attribute.attributeId),
    ),
  );
  private readonly needsValues = computed(() => this.suggested().length > 0);
  readonly unavailable = signal(false);

  constructor(
    private readonly enabled: Signal<boolean>,
    page: Signal<CatalogPage | null>,
    /** The class a link names, such as from the search. */
    linked: Signal<string | null>,
    /** The characteristics a link names, as `link` writes them. */
    chosen: Signal<string | null>,
  ) {
    effect((cleanup) => {
      const context = this.context();
      const after = this.after();
      if (!after) this.categories.set([]);
      this.next.set(null);
      this.discoveryFailed.set(false);
      if (!context) return;
      const controller = new AbortController();
      cleanup(() => controller.abort());
      void listClassification(
        this.api.requestHeaders(),
        controller.signal,
        'classes',
        '',
        after,
        50,
      ).then((result) => {
        if (controller.signal.aborted || this.context() !== context) return;
        if (result.kind !== 'ready') {
          this.discoveryFailed.set(true);
          return;
        }
        this.next.set(result.value.next);
        this.categories.update((previous) => [
          ...previous,
          ...result.value.items.filter((item) => item.kind === 'class'),
        ]);
      });
    });
    effect(() => {
      const id = linked();
      const categories = this.categories();
      if (!id) return;
      const found = categories.find((category) => category.id === id);
      const next = this.next();
      untracked(() => {
        if (found && this.category()?.id !== id) this.category.set(found);
        else if (!found && next) this.after.set(next);
      });
    });
    effect((cleanup) => {
      const category = this.category();
      const filters = this.choices().map(({ filter }) => filter);
      this.narrowed.set(null);
      if (!category || !filters.length) return;
      const controller = new AbortController();
      cleanup(() => controller.abort());
      void readClassificationFacets(
        this.api.requestHeaders(),
        controller.signal,
        category,
        filters,
      ).then((result) => {
        if (!controller.signal.aborted && result.kind === 'ready')
          this.narrowed.set(result.value.attributes);
      });
    });
    effect((cleanup) => {
      const category = this.category();
      this.read();
      this.attributes.set([]);
      this.unavailable.set(false);
      if (!category) return;
      const controller = new AbortController();
      cleanup(() => controller.abort());
      void readClassificationFacets(
        this.api.requestHeaders(),
        controller.signal,
        category,
        [],
      ).then((result) => {
        if (controller.signal.aborted || this.category() !== category) return;
        if (result.kind !== 'ready') {
          this.unavailable.set(true);
          return;
        }
        this.attributes.set(
          result.value.attributes.filter((attribute) => attribute.recorded > 0),
        );
        this.byHand.set(result.value.byHand);
        if (linked() === category.id && !this.choices().length)
          this.restore(chosen());
      });
    });
    effect((cleanup) => {
      const category = this.category();
      const items = page()?.items;
      this.assignments.set(new Map());
      if (!category || !items?.length || !this.needsValues()) return;
      const controller = new AbortController();
      cleanup(() => controller.abort());
      const headers = this.api.requestHeaders();
      void pooled(
        items.map((item) => item.id),
        4,
        async (id) => {
          if (controller.signal.aborted) return null;
          const result = await readAssignment(
            headers,
            controller.signal,
            id,
            null,
          );
          const assignment =
            result.kind === 'ready' ? result.value.assignment : null;
          return assignment?.class_id === category.id &&
            assignment.class_revision === category.revision
            ? assignment
            : null;
        },
        (id, value) => {
          if (
            !controller.signal.aborted &&
            this.category() === category &&
            page()?.items === items
          )
            this.assignments.update((rows) => new Map(rows).set(id, value));
        },
      );
    });
  }

  sortValue(id: string, attributeId: string) {
    const nominal = this.assignments()
      .get(id)
      ?.values.find((item) => item.attribute_id === attributeId)?.nominal;
    if (!nominal) return null;
    if (nominal.type === 'integer' || nominal.type === 'decimal')
      return Number(nominal.value);
    return nominalLabel(nominal, this.t(), this.locale());
  }

  value(id: string, attributeId: string) {
    const assignment = this.assignments().get(id);
    if (assignment === undefined) return '…';
    if (!assignment) return this.t()('svcUnknown');
    const item = assignment.values.find(
      (value) => value.attribute_id === attributeId,
    );
    return item ? nominalLabel(item.nominal, this.t(), this.locale()) : '—';
  }

  valueLabel(facet: ClassificationFacet, value: FacetValue['value']) {
    if (typeof value === 'boolean')
      return this.t()(value ? 'classificationTrue' : 'classificationFalse');
    if (facet.type === 'integer' || facet.type === 'decimal') {
      const amount = shownAmount(String(value), this.german());
      return facet.unit
        ? `${amount} ${unitName(this.locale(), facet.unit)}`
        : amount;
    }
    return String(value);
  }

  /** The chosen characteristics for a link, null without any. */
  link(): string | null {
    const chosen = this.choices().map(({ filter }) => [
      filter.attributeId,
      filter.type === 'integer_interval' || filter.type === 'decimal_interval'
        ? [String(filter.min ?? ''), String(filter.max ?? '')]
        : String(filter.value),
    ]);
    return chosen.length ? JSON.stringify(Object.fromEntries(chosen)) : null;
  }

  /** What a link names is chosen like by hand; anything unknown is left out. */
  private restore(link: string | null) {
    let chosen: unknown;
    try {
      chosen = JSON.parse(link ?? '{}');
    } catch {
      return;
    }
    if (!chosen || typeof chosen !== 'object') return;
    for (const [key, value] of Object.entries(chosen)) {
      if (Array.isArray(value)) {
        const [min, max] = value.map((bound) =>
          shownAmount(String(bound), this.german()),
        );
        this.range(key, min ?? '', max ?? '');
      } else this.choose(key, String(value));
    }
  }

  /** Reads the characteristics again, such as in a new order. */
  reload() {
    this.read.update((count) => count + 1);
  }

  facets(showCounts: boolean): ListFacet[] {
    if (!this.categories().length) return [];
    const facets: ListFacet[] = [
      {
        key: 'category',
        label: this.t()('catalogCategory'),
        options: [
          ...this.categories().map(({ id, name }) => ({
            value: id,
            label: name,
          })),
          ...(this.next()
            ? [{ value: 'more', label: this.t()('catalogMoreCategories') }]
            : []),
        ],
      },
    ];
    for (const attribute of this.attributes()) {
      if (
        this.choices().length >= maxClassificationFilters &&
        !this.choices().some(
          ({ filter }) => filter.attributeId === attribute.attributeId,
        )
      )
        continue;
      if (attribute.range) {
        const key = attribute.attributeId;
        const selected = this.choices().find(
          (item) => item.filter.attributeId === key,
        )?.filter;
        const bounds =
          selected?.type === 'integer_interval' ||
          selected?.type === 'decimal_interval'
            ? selected
            : attribute.range;
        facets.push({
          key,
          label: attribute.unit
            ? `${attribute.name} (${unitName(this.locale(), attribute.unit)})`
            : attribute.name,
          options: [],
          range: {
            min: shownAmount(String(bounds.min ?? ''), this.german()),
            max: shownAmount(String(bounds.max ?? ''), this.german()),
            valid: (min, max) => !!this.interval(attribute, min, max),
          },
        });
        continue;
      }
      if (attribute.type === 'multi_select' || !attribute.values.length)
        continue;
      const chosen = this.choices().some(
        ({ filter }) => filter.attributeId === attribute.attributeId,
      );
      // Only values that still lead somewhere, with how many are left.
      const left = chosen
        ? undefined
        : this.narrowed()?.find(
            ({ attributeId }) => attributeId === attribute.attributeId,
          );
      const options = (left ?? attribute).values
        .filter((item) => item.count > 0)
        .map(({ value, count }) => ({
          value: String(value),
          label: this.valueLabel(attribute, value),
          count:
            showCounts && (left || !this.choices().length) ? count : undefined,
        }));
      if (options.length)
        facets.push({
          key: attribute.attributeId,
          label: attribute.name,
          options,
        });
    }
    return facets;
  }

  choose(key: string, value: string) {
    if (key === 'category' && value === 'more') {
      this.after.set(this.next());
      return false;
    }
    if (key === 'category') {
      this.category.set(
        this.categories().find((category) => category.id === value) ?? null,
      );
      return true;
    }
    const facet = this.attributes().find(
      (attribute) => attribute.attributeId === key,
    );
    const item = facet?.values.find((option) => String(option.value) === value);
    if (!facet || !item) return false;
    if (typeof item.value === 'boolean')
      return this.replace(facet, {
        attributeId: key,
        type: 'boolean',
        value: item.value,
      });
    if (facet.type === 'integer' || facet.type === 'decimal') {
      const exact = shownAmount(value, this.german());
      return this.range(key, exact, exact);
    }
    return this.replace(facet, {
      attributeId: key,
      type: facet.type === 'text' ? 'text' : 'enum',
      value: String(item.value),
    });
  }

  private interval(facet: ClassificationFacet, min: string, max: string) {
    if (facet.type === 'integer')
      return classificationInterval(
        facet.attributeId,
        { type: 'integer' },
        min,
        max,
        this.german(),
      );
    if (facet.type === 'decimal' && facet.unit)
      return classificationInterval(
        facet.attributeId,
        { type: 'decimal', unit: facet.unit },
        min,
        max,
        this.german(),
      );
    return null;
  }

  range(key: string, min: string, max: string) {
    const facet = this.attributes().find(
      (attribute) => attribute.attributeId === key,
    );
    if (!facet) return false;
    const filter = this.interval(facet, min, max);
    return (
      !!filter &&
      (filter.type === 'integer_interval' ||
        filter.type === 'decimal_interval') &&
      this.replace(facet, filter)
    );
  }

  private replace(facet: ClassificationFacet, filter: Choice['filter']) {
    const key = facet.attributeId;
    const remaining = this.choices().filter(
      (entry) => entry.filter.attributeId !== key,
    );
    if (remaining.length >= maxClassificationFilters) return false;
    this.choices.set([...remaining, { filter, name: facet.name }]);
    return true;
  }

  remove(key: string) {
    if (key === 'category') this.category.set(null);
    else
      this.choices.update((entries) =>
        entries.filter((entry) => entry.filter.attributeId !== key),
      );
  }
}
