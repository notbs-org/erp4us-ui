import { readBoundedJson } from './bounded-json';
import type { Message } from './messages';

export const POLL_MS = 6000;
export const MODEL_HEALTH_PATH = '/v1/admin/workspace-model-health';
const BODY_LIMIT = 64 * 1024;

const SERVICE_LABELS = {
  'master-data': 'diagnosticsMasterData',
  manufacturing: 'manufacturing',
  'article-relay': 'diagnosticsArticleRelay',
} as const satisfies Record<string, Message>;

export function serviceLabel(service: string): Message | undefined {
  return Object.hasOwn(SERVICE_LABELS, service)
    ? SERVICE_LABELS[service as keyof typeof SERVICE_LABELS]
    : undefined;
}

type ModelHealthResponse =
  { kind: 'ok'; body: unknown } | { kind: 'denied' | 'gap' | 'unavailable' };

export async function readModelHealth(
  headers: { Authorization: string },
  signal: AbortSignal,
): Promise<ModelHealthResponse> {
  try {
    const response = await fetch(MODEL_HEALTH_PATH, {
      headers,
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
    });
    if (response.status === 200) {
      const body = await readBoundedJson(response, BODY_LIMIT);
      return { kind: 'ok', body };
    }
    await response.body?.cancel();
    if (response.status === 401 || response.status === 403)
      return { kind: 'denied' };
    if (response.status === 410) return { kind: 'gap' };
  } catch {
    // No response bodies or upstream errors are exposed to the UI.
  }
  return { kind: 'unavailable' };
}
