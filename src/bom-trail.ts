import { Location } from '@angular/common';
import { inject } from '@angular/core';
import { validRevision, validSku } from './bom-pin';

/** An assembly on the way down to the open one. */
export interface BomStep {
  sku: string;
  revision: string;
  name: string;
  articleId?: string;
}

const key = 'bomTrail';

export const bomTrailState = (steps: readonly BomStep[]) => ({
  [key]: steps.map(({ sku, revision, name, articleId }) => ({
    sku,
    revision,
    name,
    ...(articleId ? { articleId } : {}),
  })),
});

function step(value: unknown): BomStep | null {
  if (!value || typeof value !== 'object') return null;
  const { sku, revision, name, articleId } = value as Record<string, unknown>;
  return validSku(sku) &&
    validRevision(revision) &&
    typeof name === 'string' &&
    (articleId === undefined || typeof articleId === 'string')
    ? { sku, revision, name, ...(articleId ? { articleId } : {}) }
    : null;
}

/** The assemblies a person came down through. The browser keeps them with the
 * page, so Back and reload show the same way up. */
export function bomTrail() {
  const location = inject(Location);
  return (): BomStep[] => {
    const state = location.getState();
    const saved =
      state && typeof state === 'object'
        ? (state as Record<string, unknown>)[key]
        : null;
    if (!Array.isArray(saved) || saved.length > 16) return [];
    const steps = saved.map(step);
    return steps.every((item) => item !== null) ? (steps as BomStep[]) : [];
  };
}
