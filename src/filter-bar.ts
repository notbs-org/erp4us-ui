import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { ActionIcon } from './action-icon';
import { RequiredFields } from './required-fields';
import {
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Message } from './messages';
import { LucideListFilter, LucideX, LucideChevronRight } from '@lucide/angular';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { Preferences } from './preferences';

export interface ActiveFilter {
  key: string;
  label: string;
}

export interface ListFacet {
  readonly key: string;
  readonly label: string;
  readonly options: readonly { value: string; label: string; count?: number }[];
  readonly range?: {
    min: string;
    max: string;
    valid: (min: string, max: string) => boolean;
  };
}

@Component({
  selector: 'nabs-filter-bar',
  styleUrl: './filter-bar-compact.css',
  imports: [
    LucideChevronRight,
    HlmCollapsibleImports,
    HlmNativeSelectImports,
    RequiredFields,
    ActionIcon,
    HlmButton,
    HlmInput,
    LucideListFilter,
    LucideX,
  ],
  // A chip row without chips takes no room (and no grid gap).
  host: {
    '[class.hidden]': 'chipsOnly() && !active().length && !facets().length',
    '[class.faceted]': 'facets().length > 0',
  },
  template: `
    @if (facets().length) {
      <svg lucideListFilter aria-hidden="true"></svg>
      @for (facet of facets(); track facet.key) {
        @if (facet.range; as range) {
          <div
            hlmCollapsible
            class="bounds"
            [expanded]="openRange() === facet.key"
            (expandedChange)="
              openRange.set($event ? facet.key : null); invalid.set(null)
            "
          >
            <button
              hlmCollapsibleTrigger
              type="button"
              class="fold-trigger"
              #trigger
            >
              <svg lucideChevronRight aria-hidden="true"></svg>{{ facet.label }}
            </button>
            <hlm-collapsible-content>
              <form
                (submit)="
                  $event.preventDefault();
                  applyRange(facet, minimum.value, maximum.value, trigger)
                "
              >
                <label
                  >{{ t()('classifiedMinimum')
                  }}<input
                    #minimum
                    hlmInput
                    inputmode="decimal"
                    [value]="range.min"
                    maxlength="24"
                    (input)="invalid.set(null)"
                /></label>
                <label
                  >{{ t()('classifiedMaximum')
                  }}<input
                    #maximum
                    hlmInput
                    inputmode="decimal"
                    [value]="range.max"
                    maxlength="24"
                    (input)="invalid.set(null)"
                /></label>
                <button hlmBtn type="submit" [disabled]="disabled()">
                  <nabs-action-icon action="filter" />{{ t()('applyFilters') }}
                </button>
                @if (invalid() === facet.key) {
                  <span role="alert">{{
                    t()('classifiedInvalidInterval')
                  }}</span>
                }
              </form>
            </hlm-collapsible-content>
          </div>
        } @else {
          <hlm-native-select
            #choice
            [disabled]="disabled()"
            [aria-label]="facet.label"
            (change)="choose(facet.key, $any($event.target))"
          >
            <option hlmNativeSelectOption value="">{{ facet.label }}</option>
            @for (item of facet.options; track item.value) {
              <option hlmNativeSelectOption [value]="item.value">
                {{ item.label
                }}{{ item.count == null ? '' : ' (' + item.count + ')' }}
              </option>
            }
          </hlm-native-select>
        }
      }
    }
    @if (!chipsOnly()) {
      <div class="filter-bar">
        <ng-content select="[primary-filters]" />
        @if (additional()) {
          <div hlmCollapsible>
            <button hlmCollapsibleTrigger type="button" class="fold-trigger">
              <svg lucideChevronRight aria-hidden="true"></svg
              >{{ t()('additionalFilters') }}
            </button>
            <hlm-collapsible-content>
              <ng-content select="[additional-filters]" />
            </hlm-collapsible-content>
          </div>
        }
        <ng-content select="[list-options]" />
        <div class="actions">
          <button
            hlmBtn
            variant="outline"
            type="submit"
            [disabled]="disabled()"
          >
            <nabs-action-icon action="filter" />
            {{ t()(applyLabel()) }}
          </button>
          <button
            #reset
            hlmBtn
            variant="outline"
            type="button"
            [disabled]="disabled()"
            (click)="cleared.emit()"
          >
            <nabs-action-icon action="reset" />
            {{ t()(clearLabel()) }}
          </button>
        </div>
      </div>
    }
    @if (active().length) {
      <ul
        class="filter-chips"
        role="list"
        [attr.aria-label]="t()('activeFilters')"
      >
        @for (filter of active(); track filter.key) {
          <li>
            <button
              hlmBtn
              variant="secondary"
              type="button"
              [disabled]="disabled()"
              (click)="remove(filter.key)"
            >
              <span class="sr-only">{{ t()('removeFilter') }}:</span>
              {{ filter.label }}
              @if (facets().length) {
                <svg lucideX aria-hidden="true"></svg>
              }
            </button>
          </li>
        }
        @if (chipsOnly()) {
          <li>
            <button
              #reset
              hlmBtn
              variant="link"
              type="button"
              class="link"
              [disabled]="disabled()"
              (click)="clearChips()"
            >
              <nabs-action-icon action="reset" />
              {{ t()(clearLabel()) }}
            </button>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    :host(.hidden) {
      display: none;
    }
    :host(.faceted) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
      color: var(--muted);
      min-inline-size: 0;
    }
    :host(.faceted) select {
      field-sizing: content;
      inline-size: auto;
      max-inline-size: 100%;
      font-size: 0.85rem;
      cursor: pointer;
    }
    :host(.faceted) .filter-chips {
      margin: 0;
    }
    :host(.faceted) .filter-chips button:not(.link) {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      color: var(--accent);
      background: var(--accent-soft);
      border-color: var(--accent);
      font-size: 0.85rem;
    }

    [data-slot='collapsible'] {
      position: relative;
    }

    [data-slot='collapsible'][data-state='open'] {
      flex-basis: 100%;
    }
    .bounds [data-slot='collapsible-trigger'] {
      padding: var(--space-1) var(--space-2);
      border: var(--border-width) solid var(--edge);
      border-radius: var(--radius);
      font-size: 0.85rem;
      color: var(--ink);
      cursor: pointer;
    }
    .bounds form {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: var(--space-2);
      padding-block: var(--space-2);
    }
    .bounds input {
      display: block;
      inline-size: 10ch;
    }

    .filter-chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      padding: 0;
      margin: var(--space-2) 0 0;
      list-style: none;
    }

    .filter-chips button {
      border-radius: var(--radius-lg);
    }
  `,
})
export class FilterBar {
  protected readonly t = inject(Preferences).t;
  readonly additional = input(false);
  // The central Workspace search owns the query and variables; the page lists what is applied.
  readonly chipsOnly = input(false);
  readonly disabled = input(false);
  readonly applyLabel = input<Message>('applyFilters');
  readonly clearLabel = input<Message>('catalogClear');
  readonly active = input<readonly ActiveFilter[]>([]);
  readonly facets = input<readonly ListFacet[]>([]);
  readonly chosen = output<{ key: string; value: string }>();
  readonly ranged = output<{ key: string; min: string; max: string }>();
  protected readonly invalid = signal<string | null>(null);
  protected readonly openRange = signal<string | null>(null);
  protected applyRange(
    facet: ListFacet,
    min: string,
    max: string,
    trigger: HTMLElement,
  ) {
    // One bound is enough; the other side stays open.
    if (!facet.range?.valid(min, max)) {
      this.invalid.set(facet.key);
      return;
    }
    this.openRange.set(null);
    trigger.focus();
    this.ranged.emit({ key: facet.key, min, max });
  }
  readonly cleared = output<void>();
  readonly removed = output<string>();
  private readonly reset = viewChild<ElementRef<HTMLButtonElement>>('reset');
  private readonly choice = viewChild('choice', { read: ElementRef });

  protected clearChips() {
    this.choice()?.nativeElement.querySelector('select')?.focus();
    this.cleared.emit();
  }

  protected choose(key: string, select: HTMLSelectElement) {
    if (select.value) this.chosen.emit({ key, value: select.value });
    select.value = '';
  }

  protected remove(key: string) {
    if (this.active().length === 1 && this.choice())
      this.choice()?.nativeElement.querySelector('select')?.focus();
    else this.reset()?.nativeElement.focus();
    this.removed.emit(key);
  }
}
