import { Component, computed, inject, input } from '@angular/core';
import type { BomImportReport, BomOrigin } from './bom-explorer-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { StatusLabel } from './ui';

const filledText: Readonly<Record<string, Message>> = {
  kind: 'bomImportFilledKind',
  purchase_price: 'bomImportFilledPrice',
  preferred_supplier: 'bomImportFilledSupplier',
};

const fieldText: Readonly<Record<string, Message>> = {
  name: 'bomImportFieldName',
  kind: 'bomImportFieldKind',
  purchase_price: 'bomImportFieldPrice',
  preferred_supplier: 'bomImportFieldSupplier',
  commercial: 'bomImportFieldCommercial',
  structure: 'bomImportFieldStructure',
};

/** Where a draft came from when another system imported it, and what that
 * import did to articles and revisions. The release stays with a person. */
@Component({
  selector: 'nabs-bom-import-origin',
  imports: [StatusLabel],
  template: `
    @let item = origin();
    <section class="origin" aria-labelledby="bom-import-origin-title">
      <h2 id="bom-import-origin-title">{{ t()('bomImportOrigin') }}</h2>
      <dl class="entity-details">
        <dt>{{ t()('bomImportBy') }}</dt>
        <dd>
          <bdi>{{ item.actor_name || t()('bomImportUnknownActor') }}</bdi>
        </dd>
        <dt>{{ t()('bomImportAt') }}</dt>
        <dd>{{ when(item.imported_at) }}</dd>
        @if (item.cad_revision; as cad) {
          <dt>{{ t()('bomImportCadRevision') }}</dt>
          <dd>{{ cad }}</dd>
        }
        @if (item.drawing_number; as drawing) {
          <dt>{{ t()('bomImportDrawing') }}</dt>
          <dd>{{ drawing }}</dd>
        }
      </dl>
      @if (item.report; as report) {
        <p class="summary">
          <nabs-status-label
            [tone]="report.conflicts.length ? 'warning' : 'success'"
            >{{ summary(report) }}</nabs-status-label
          >
          @if (report.findings; as findings) {
            <nabs-status-label
              [tone]="
                findings.error
                  ? 'error'
                  : findings.warning
                    ? 'warning'
                    : 'success'
              "
              >{{ checkText() }}</nabs-status-label
            >
          }
        </p>
        <details class="report" [open]="report.conflicts.length > 0">
          <summary>{{ t()('bomImportReport') }}</summary>
          @if (report.conflicts.length) {
            <h3>{{ t()('bomImportConflicts') }}</h3>
            <p class="hint">{{ t()('bomImportConflictsHint') }}</p>
            <ul>
              @for (conflict of report.conflicts; track $index) {
                <li>
                  <strong
                    ><bdi>{{ conflict.sku }}</bdi> ·
                    {{ field(conflict.field) }}</strong
                  >
                  @if (conflict.stored !== undefined) {
                    <span>
                      {{ t()('bomImportStored') }}:
                      <bdi>{{ conflict.stored }}</bdi></span
                    >
                  }
                  @if (conflict.imported !== undefined) {
                    <span>
                      {{ t()('bomImportImported') }}:
                      <bdi>{{ conflict.imported }}</bdi></span
                    >
                  }
                  <small>{{ conflict.detail }}</small>
                </li>
              }
            </ul>
          }
          @if (report.articles.created.length) {
            <h3>{{ t()('bomImportCreated') }}</h3>
            <ul>
              @for (article of report.articles.created; track article.sku) {
                <li>
                  <bdi>{{ article.sku }}</bdi> · <bdi>{{ article.name }}</bdi>
                </li>
              }
            </ul>
          }
          @if (report.articles.updated.length) {
            <h3>{{ t()('bomImportUpdated') }}</h3>
            <ul>
              @for (article of report.articles.updated; track article.sku) {
                <li>
                  <bdi>{{ article.sku }}</bdi> · <bdi>{{ article.name }}</bdi>
                  <small>{{ filled(article.filled) }}</small>
                </li>
              }
            </ul>
          }
          @if (report.revisions.length) {
            <h3>{{ t()('bomImportRevisions') }}</h3>
            <ul>
              @for (revision of report.revisions; track revision.identifier) {
                <li>
                  <bdi>{{ revision.identifier }}</bdi> ·
                  {{ outcome(revision.outcome) }}
                </li>
              }
            </ul>
          }
        </details>
      }
    </section>
  `,
  styles: `
    .origin {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--edge);
      border-inline-start: 3px solid var(--primary);
      border-radius: var(--radius);
      background: var(--surface);
    }
    h2 {
      margin: 0;
      font-size: 1rem;
    }
    h3 {
      margin: var(--space-3) 0 var(--space-1);
      font-size: 0.9rem;
    }
    .summary {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin: 0;
    }
    .report summary {
      cursor: pointer;
      font-weight: 600;
    }
    .hint {
      margin: 0;
      color: var(--muted-foreground);
      font-size: 0.875rem;
    }
    ul {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding-inline-start: var(--space-4);
    }
    li span,
    li small {
      display: block;
    }
    small {
      color: var(--muted-foreground);
    }
  `,
})
export class BomImportOrigin {
  private readonly preferences = inject(Preferences);
  readonly t = this.preferences.t;
  readonly origin = input.required<BomOrigin>();

  readonly checkText = computed(() => {
    const findings = this.origin().report?.findings;
    if (!findings) return '';
    if (!findings.error && !findings.warning)
      return this.t()('bomImportCheckClean');
    return this.t()('bomImportCheckFindings')
      .replace('{errors}', String(findings.error))
      .replace('{warnings}', String(findings.warning));
  });

  summary(report: BomImportReport) {
    return this.t()('bomImportSummary')
      .replace('{created}', String(report.articles.created.length))
      .replace('{updated}', String(report.articles.updated.length))
      .replace('{conflicts}', String(report.conflicts.length));
  }

  when(value: string) {
    const time = Date.parse(value);
    if (Number.isNaN(time)) return value;
    return new Intl.DateTimeFormat(this.preferences.locale(), {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(time);
  }

  filled(fields: readonly string[]) {
    return fields
      .map((field) => (filledText[field] ? this.t()(filledText[field]) : field))
      .join(', ');
  }

  field(field: string) {
    return fieldText[field] ? this.t()(fieldText[field]) : field;
  }

  outcome(outcome: string) {
    return this.t()(
      outcome === 'created'
        ? 'bomImportOutcomeCreated'
        : outcome === 'unchanged'
          ? 'bomImportOutcomeUnchanged'
          : 'bomImportOutcomeConflict',
    );
  }
}
