import {
  Component,
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { LucideDownload } from '@lucide/angular';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSpinner } from '@spartan-ng/helm/spinner';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { Preferences } from './preferences';

/** The list or record the page shows, as its owner exports it: the same path
 * with the same filters, so the file holds what the page shows, all pages. */
export interface ExportSource {
  /** Up to the question mark, e.g. `/v1/sales/invoices`. */
  path: string;
  /** What the person searched and filtered; empty values are left out. */
  query?: Readonly<Record<string, string | null | undefined>>;
  /** For an owner that takes its query as a body. */
  body?: unknown;
  headers?: Readonly<Record<string, string>>;
  /** What the menu calls it where there is more than one. */
  name?: Message;
  /** A second file of the same page, such as only the missing parts. */
  more?: ExportSource;
  /** The visible columns; left out where the file has a fixed form. */
  columns?: readonly string[];
}

export type ExportFormat = 'xlsx' | 'csv';
export type ExportResult =
  | { kind: 'saved'; rows: number }
  | { kind: 'denied' | 'failed' }
  | { kind: 'refused'; code: string };

const exportPath = /^\/v1\/[A-Za-z0-9._~%:/-]{1,300}$/;

/** Reads the file with the person's own credentials and saves it. */
export async function saveExport(
  source: ExportSource,
  format: ExportFormat,
  language: string,
  headers: Record<string, string>,
): Promise<ExportResult> {
  if (!exportPath.test(source.path)) return { kind: 'failed' };
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(source.query ?? {}))
    if (value) query.set(name, value);
  query.set('format', format);
  query.set('language', language);
  if (source.columns) query.set('columns', source.columns.join(','));
  const post = source.body !== undefined;
  try {
    const response = await fetch(`${source.path}/export?${query}`, {
      method: post ? 'POST' : 'GET',
      headers: {
        ...headers,
        ...source.headers,
        ...(post ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(post ? { body: JSON.stringify(source.body) } : {}),
      signal: AbortSignal.timeout(120_000),
      cache: 'no-store',
      redirect: 'error',
    });
    if (response.status === 401 || response.status === 403)
      return { kind: 'denied' };
    if (response.status === 422) {
      const problem = (await response.json().catch(() => null)) as {
        type?: unknown;
      } | null;
      return { kind: 'refused', code: String(problem?.type ?? '') };
    }
    const name = /filename="([A-Za-z0-9._-]{1,120})"/.exec(
      response.headers.get('Content-Disposition') ?? '',
    )?.[1];
    if (!response.ok || !name) return { kind: 'failed' };
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return {
      kind: 'saved',
      rows: Number(response.headers.get('Nabs-Rows') ?? 0),
    };
  } catch {
    return { kind: 'failed' };
  }
}

/** The file the assistant names, or null when it is no export. */
export function exportFileFrom(
  file: string,
): { source: ExportSource; format: ExportFormat } | null {
  const [, path, search] = /^(.{1,300})\/export\?(.{1,1000})$/.exec(file) ?? [];
  if (!path || !exportPath.test(path)) return null;
  const { format, ...query } = Object.fromEntries(new URLSearchParams(search));
  return format === 'xlsx' || format === 'csv'
    ? { source: { path, query }, format }
    : null;
}

/** The page lends what it shows to the export icon in the rail. */
@Injectable({ providedIn: 'root' })
export class TableExport {
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  private readonly offers = signal<readonly (() => ExportSource | null)[]>([]);
  readonly source = computed(
    () =>
      this.offers()
        .map((offer) => offer())
        .filter((source) => source !== null)
        .at(-1) ?? null,
  );

  offer(source: () => ExportSource | null) {
    this.offers.update((offers) => [...offers, source]);
    return () =>
      this.offers.update((offers) => offers.filter((item) => item !== source));
  }

  /** Saves the file and says how it went. */
  async save(source: ExportSource, format: ExportFormat) {
    const t = this.preferences.t();
    const result = await saveExport(
      source,
      format,
      this.preferences.locale(),
      this.api.requestHeaders(),
    );
    if (result.kind === 'saved')
      toast.success(
        t(result.rows === 1 ? 'exportSavedOne' : 'exportSaved').replace(
          '{rows}',
          new Intl.NumberFormat(this.preferences.locale()).format(result.rows),
        ),
      );
    else
      toast.error(
        t(
          result.kind === 'denied'
            ? 'exportDenied'
            : result.kind === 'refused' &&
                result.code === 'urn:nabs:problem:export-too-large'
              ? 'exportTooLarge'
              : 'exportFailed',
        ),
      );
  }
}

/** Offers what the page shows for export, as long as the page is open. */
export function offerExport(source: () => ExportSource | null) {
  inject(DestroyRef).onDestroy(inject(TableExport).offer(source));
}

/** One icon next to the column settings: Excel or CSV. */
@Component({
  selector: 'nabs-table-export',
  imports: [
    HlmButton,
    HlmDropdownMenuImports,
    HlmSpinner,
    HlmTooltip,
    LucideDownload,
  ],
  host: { class: 'contents' },
  template: `
    @if (exports.source(); as source) {
      <button
        hlmBtn
        variant="outline"
        size="icon"
        type="button"
        [attr.aria-label]="t()('exportTable')"
        [hlmTooltip]="t()('exportTable')"
        position="left"
        [hlmDropdownMenuTrigger]="formats"
        align="end"
        [disabled]="busy()"
      >
        @if (busy()) {
          <hlm-spinner />
        } @else {
          <svg lucideDownload aria-hidden="true"></svg>
        }
      </button>
      <ng-template #formats>
        <div hlmDropdownMenu>
          @for (
            file of source.more ? [source, source.more] : [source];
            track $index
          ) {
            @if (file.name) {
              <hlm-dropdown-menu-label>{{
                t()(file.name)
              }}</hlm-dropdown-menu-label>
            }
            @for (format of choices; track format.id) {
              <button
                hlmDropdownMenuItem
                type="button"
                (triggered)="save(file, format.id)"
              >
                {{ t()(format.label) }}
              </button>
            }
          }
        </div>
      </ng-template>
    }
  `,
})
export class TableExportButton {
  protected readonly exports = inject(TableExport);
  protected readonly t = inject(Preferences).t;
  protected readonly busy = signal(false);
  protected readonly choices = [
    { id: 'xlsx', label: 'exportXlsx' },
    { id: 'csv', label: 'exportCsv' },
  ] as const;

  protected async save(source: ExportSource, format: ExportFormat) {
    if (this.busy()) return;
    this.busy.set(true);
    await this.exports.save(source, format);
    this.busy.set(false);
  }
}
