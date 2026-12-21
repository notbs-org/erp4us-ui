import {
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { Preferences } from './preferences';

/** One hit of a lookup: what it is, and a detail to tell it from others. */
export interface LookupHit<T = unknown> {
  readonly key: string;
  readonly label: string;
  readonly detail?: string;
  readonly value: T;
}

/** The owner's answer: hits, or why there are none. */
export type LookupAnswer<T> =
  | { readonly hits: readonly LookupHit<T>[]; readonly note?: string }
  | { readonly hits?: undefined; readonly note: string };

export type LookupSearch<T> = (
  text: string,
  signal: AbortSignal,
) => Promise<LookupAnswer<T> | readonly LookupHit<T>[]>;

/** Typing starts a search after this pause; only the latest answer counts. */
export const lookupDelay = 250;
export const lookupMinimum = 2;

// The one way to choose a record by typing (partner, article, number,
// location, user): hits come while typing from two characters on, after a
// short pause; only the latest answer counts and a changed text drops the
// earlier hits and the choice. Arrow keys, Enter and Escape work as in any
// combobox; each hit shows a detail to compare. Free-entry fields stay
// plain inputs.
@Component({
  selector: 'nabs-lookup',
  imports: [HlmComboboxImports],
  host: { '[class.font-mono]': 'mono()' },
  template: `
    <hlm-combobox
      [value]="value()"
      (valueChange)="choose($event)"
      (searchChange)="type($event)"
      [filter]="everyHit"
      [itemToString]="label"
      [isItemEqualToValue]="same"
      [disabled]="disabled()"
    >
      <hlm-combobox-input
        [inputId]="inputId()"
        [placeholder]="placeholder()"
        [triggerAriaLabel]="t()('lookupShowHits')"
      />
      <hlm-combobox-content *hlmComboboxPortal>
        @if (status(); as text) {
          <hlm-combobox-status>{{ text }}</hlm-combobox-status>
        }
        <div hlmComboboxList>
          @for (hit of hits(); track hit.key) {
            <hlm-combobox-item [value]="hit"
              ><span class="grid min-w-0"
                ><bdi>{{ hit.label }}</bdi>
                @if (hit.detail) {
                  <bdi class="text-xs text-muted-foreground">{{
                    hit.detail
                  }}</bdi>
                }
              </span></hlm-combobox-item
            >
          }
        </div>
      </hlm-combobox-content>
    </hlm-combobox>
  `,
  styles: `
    :host {
      display: block;
      min-inline-size: 0;
    }
  `,
})
export class Lookup<T = unknown> {
  protected readonly t = inject(Preferences).t;
  readonly inputId = input.required<string>();
  readonly placeholder = input('');
  readonly disabled = input(false);
  readonly mono = input(false);
  readonly search = input.required<LookupSearch<T>>();
  /** Shown when the owner found nothing; `{text}` is the typed text. */
  readonly empty = input('');
  readonly value = model<LookupHit<T> | null>(null);
  /** New text typed: a choice made elsewhere from older text is stale too. */
  readonly edited = output<string>();
  protected readonly hits = signal<readonly LookupHit<T>[]>([]);
  protected readonly searching = signal(false);
  private readonly typed = signal('');
  private readonly note = signal<string | null>(null);
  private timer?: number;
  private request?: AbortController;
  protected readonly everyHit = () => true;
  protected readonly label = (hit: LookupHit<T>) => hit.label;
  protected readonly same = (
    item: LookupHit<T> | null | undefined,
    value: LookupHit<T> | null | undefined,
  ) => !!item && item.key === value?.key;
  protected readonly status = computed(() => {
    const text = this.typed().trim();
    if (text.length < lookupMinimum) return null;
    if (this.searching() || this.hits().length) return null;
    return this.note() ?? (this.empty() || null)?.replace('{text}', text);
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  private stop() {
    window.clearTimeout(this.timer);
    this.request?.abort();
  }

  protected choose(hit: LookupHit<T> | null | undefined) {
    this.value.set(hit ?? null);
  }

  /** A changed text drops the earlier hits and the choice made from them. */
  protected type(text: string) {
    if (this.value()?.label === text) return;
    // Choosing a hit empties the search; the choice stays until new text.
    if (this.value() && text) this.value.set(null);
    if (text) this.edited.emit(text);
    this.stop();
    this.typed.set(text);
    this.hits.set([]);
    this.note.set(null);
    // "Nothing found" only once the search has answered, not while it waits.
    this.searching.set(text.trim().length >= lookupMinimum);
    if (!this.searching()) return;
    const request = new AbortController();
    this.request = request;
    this.timer = window.setTimeout(async () => {
      const answer = await this.search()(text.trim(), request.signal).catch(
        () => ({ note: this.t()('unavailable') }),
      );
      if (request.signal.aborted) return;
      this.searching.set(false);
      const { hits, note } = Array.isArray(answer)
        ? { hits: answer as readonly LookupHit<T>[], note: undefined }
        : (answer as LookupAnswer<T>);
      this.hits.set(hits ?? []);
      this.note.set(note ?? null);
    }, lookupDelay);
  }
}
