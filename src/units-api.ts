import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { ArticleApi } from './article-api';
import { readBoundedJson } from './bounded-json';
import { Preferences } from './preferences';

/** A unit from Master Data: the standard units with names in the
 * Workspace language, then the ones the company registered. */
export interface Unit {
  code: string;
  name: string;
  standard: boolean;
}

export const unitRead = 'master-data.unit.read';

function isUnit(value: unknown): value is Unit {
  if (value === null || typeof value !== 'object') return false;
  const { code, name, standard } = value as Record<string, unknown>;
  return (
    typeof code === 'string' &&
    /^[A-Z][A-Z0-9-]{0,15}$/.test(code) &&
    typeof name === 'string' &&
    name.length > 0 &&
    typeof standard === 'boolean'
  );
}

/** "Stück (EA)"; a registered unit shows its code only. */
export function unitLabel(unit: Unit | undefined, code: string): string {
  return unit && unit.name !== code ? `${unit.name} (${code})` : code;
}

@Injectable({ providedIn: 'root' })
export class UnitCatalog {
  private readonly api = inject(ArticleApi);
  private readonly locale = inject(Preferences).locale;
  /** Null until read, or when the list cannot be read. */
  readonly units = signal<Unit[] | null>(null);
  private readonly byCode = computed(
    () => new Map((this.units() ?? []).map((unit) => [unit.code, unit])),
  );

  constructor() {
    // Read again when the company or the language changes.
    effect((onCleanup) => {
      this.api.scopedContext();
      this.locale();
      this.units.set(null);
      if (!(this.api.grant()?.permissions.includes(unitRead) ?? false)) return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void this.read(controller.signal).then((units) => {
        if (!controller.signal.aborted) this.units.set(units);
      });
    });
  }

  label(code: string): string {
    return unitLabel(this.byCode().get(code), code);
  }

  /** The unit's name alone, e.g. "Karton"; the code for others. */
  name(code: string): string {
    return this.byCode().get(code)?.name ?? code;
  }

  private async read(signal: AbortSignal): Promise<Unit[] | null> {
    try {
      const response = await fetch('/v1/units', {
        headers: this.api.requestHeaders(),
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      });
      if (response.status !== 200) return null;
      const body = await readBoundedJson(response, 65536);
      const units =
        body && typeof body === 'object' && 'units' in body
          ? (body as { units: unknown }).units
          : null;
      return Array.isArray(units) && units.length && units.every(isUnit)
        ? units
        : null;
    } catch {
      return null;
    }
  }
}
