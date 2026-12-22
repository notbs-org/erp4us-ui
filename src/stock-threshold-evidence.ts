import { HlmButton } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { Component, computed, inject, input } from '@angular/core';
import { parseArticleQuery } from './article-query';
import { Preferences } from './preferences';
import type { StockResult } from './stock-threshold-api';
import { RecordList, RecordCell } from './record-list';
import { WorkspaceGoalNavigation } from './workspace-goal-navigation';

@Component({
  selector: 'nabs-stock-threshold-evidence',
  imports: [HlmButton, ActionIcon, RecordList, RecordCell],
  template: `
    <section class="card" [attr.aria-labelledby]="headingId()">
      <h2 [id]="headingId()">{{ t()('stockAnswer') }}</h2>
      <dl class="entity-details">
        <dt>{{ t()('stockWarehouse') }}</dt>
        <dd>{{ warehouse() }}</dd>
        <dt>{{ t()('stockUnit') }}</dt>
        <dd>{{ t()('stockPieces') }}</dd>
        <dt>{{ t()('stockExclusiveThreshold') }}</dt>
        <dd>{{ numberFormat().format(+threshold()) }}</dd>
        @if (answer(); as result) {
          <dt>{{ t()('stockObservedAt') }}</dt>
          <dd>
            <time [attr.datetime]="result.observedAt">{{
              formatObservation(result.observedAt)
            }}</time>
          </dd>
        }
      </dl>
      @let result = answer();
      @if (result && result.rows.length) {
        <nabs-record-list
          listId="stock-threshold"
          [caption]="t()('stockAnswer')"
          [hideCaption]="true"
          [rows]="result.rows"
        >
          <ng-template
            [nabsCellOf]="result.rows"
            [sortValue]="(row) => row.sku"
            nabsCell="sku"
            [label]="t()('sku')"
            let-row
          >
            {{ row.sku }}
            @if (canLookUp(row.sku)) {
              <button
                hlmBtn
                variant="outline"
                type="button"
                (click)="lookUp(row.sku)"
              >
                <nabs-action-icon action="search" /> {{ t()('stockLookUp') }}
                {{ row.sku }}
              </button>
            }
          </ng-template>
          <ng-template
            [nabsCellOf]="result.rows"
            [sortValue]="(row) => row.revision"
            nabsCell="stockRevision"
            [label]="t()('stockRevision')"
            let-row
          >
            {{ row.revision ?? t()('stockNoRevision') }}
          </ng-template>
          <ng-template
            [nabsCellOf]="result.rows"
            [sortValue]="(row) => row.available"
            nabsCell="stockAvailable"
            [label]="t()('stockAvailable')"
            let-row
            numeric
          >
            {{ numberFormat().format(row.available) }}
          </ng-template>
          <ng-template
            [nabsCellOf]="result.rows"
            [sortValue]="(row) => row.onHand?.physical"
            nabsCell="stockPhysical"
            [label]="t()('stockPhysical')"
            let-row
            numeric
          >
            {{
              row.onHand
                ? numberFormat().format(row.onHand.physical)
                : t()('stockNotEvidenced')
            }}
          </ng-template>
          <ng-template
            [nabsCellOf]="result.rows"
            [sortValue]="(row) => row.onHand?.held"
            nabsCell="stockHeld"
            [label]="t()('stockHeld')"
            let-row
            numeric
          >
            {{
              row.onHand
                ? numberFormat().format(row.onHand.held)
                : t()('stockNotEvidenced')
            }}
          </ng-template>
        </nabs-record-list>
      }
    </section>
  `,
  styles: `
    .entity-details {
      overflow-wrap: anywhere;
    }
  `,
})
export class StockThresholdEvidence {
  private readonly navigation = inject(WorkspaceGoalNavigation);
  private readonly preferences = inject(Preferences);
  protected readonly t = this.preferences.t;
  readonly headingId = input.required<string>();
  readonly warehouse = input.required<string>();
  readonly threshold = input.required<string>();
  readonly evidenceCurrent = input<() => boolean>();
  readonly answer = input.required<Extract<
    StockResult,
    { kind: 'answer' }
  > | null>();
  private readonly dateFormat = computed(
    () =>
      new Intl.DateTimeFormat(this.preferences.locale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
  );
  protected readonly numberFormat = computed(
    () => new Intl.NumberFormat(this.preferences.locale()),
  );

  protected formatObservation(timestamp: string) {
    return this.dateFormat().format(Date.parse(timestamp));
  }

  protected canLookUp(sku: string) {
    return (
      this.navigation.hasDestination('article') &&
      parseArticleQuery(sku) !== null
    );
  }

  protected lookUp(sku: string) {
    if (this.evidenceCurrent()?.() === false) return;
    const filter = parseArticleQuery(sku);
    const answer = this.answer();
    if (answer && Date.now() < answer.expiresAt && filter)
      void this.navigation.open({ kind: 'article', filter });
  }
}
