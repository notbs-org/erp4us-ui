import { readBoundedJson } from './bounded-json';
import {
  exactPlan,
  frozenShortagesPath,
  timestamp,
  type PlanSelection,
} from './material-shortages-api';
import { receiptId } from './purchase-receipt-api';
import type { OwnerText } from './record-file-api';
import type { TaskRecord } from './workspace-tasks-api';

const inboxPath = '/v1/workspace/notifications';
const pageSize = 25;
export const shortageCode = 'inventory.material-shortage';

export type NotificationUpdate = 'read' | 'acknowledged';
/** One inbox entry: Inventory's frozen shortage, or a notice Registry
 * derived about a record (include=all). */
export type WorkspaceNotification = {
  id: string;
  code: string;
  severity: 'info' | 'warning';
  occurredAt: string;
  state: 'unread' | NotificationUpdate;
} & (
  | { kind: 'shortage'; uncoveredMaterials: number; evidence: PlanSelection }
  | {
      kind: 'record';
      title: OwnerText;
      detail?: OwnerText;
      record: TaskRecord;
    }
);

export type NotificationReadError = { kind: 'denied' | 'unavailable' };
export type NotificationCount =
  NotificationReadError | { kind: 'count'; unread: number; truncated: boolean };
export type NotificationPage =
  | NotificationReadError
  | { kind: 'page'; items: WorkspaceNotification[]; nextCursor: string | null };

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function integer(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

function notificationRequest(
  path: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  write?: { state: NotificationUpdate },
): Promise<Response> {
  return fetch(path, {
    headers: write
      ? { ...headers, 'Content-Type': 'application/json' }
      : headers,
    method: write ? 'PUT' : 'GET',
    body: write ? JSON.stringify(write) : undefined,
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    mode: 'same-origin',
  });
}

async function readError(response: Response): Promise<NotificationReadError> {
  await response.body?.cancel();
  return {
    kind:
      response.status === 401 || response.status === 403
        ? 'denied'
        : 'unavailable',
  };
}

export async function readNotificationCount(
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<NotificationCount> {
  try {
    const response = await notificationRequest(
      `${inboxPath}/count?include=all`,
      headers,
      signal,
    );
    if (response.status !== 200) return await readError(response);
    const body = await readBoundedJson(response, 4096);
    if (object(body)) {
      const { total, unread, truncated } = body;
      if (
        integer(total, 0, 1000) &&
        integer(unread, 0, total) &&
        typeof truncated === 'boolean'
      )
        return { kind: 'count', unread, truncated };
    }
  } catch {
    // Transport, timeout and unusable payloads do not establish an unread count.
  }
  return { kind: 'unavailable' };
}

function ownerText(value: unknown): OwnerText | null {
  if (!object(value)) return null;
  const { key, params, text } = value;
  if (typeof key !== 'string' || typeof text !== 'string' || !object(params))
    return null;
  if (!Object.values(params).every((param) => typeof param === 'string'))
    return null;
  return { key, params: params as Record<string, string>, text };
}

function decodeRecordNotification(
  value: Record<string, unknown>,
): WorkspaceNotification {
  const { id, code, severity, occurredAt, state, record } = value;
  const title = ownerText(value['title']);
  const detail =
    value['detail'] === undefined ? undefined : ownerText(value['detail']);
  if (
    !receiptId(id) ||
    typeof code !== 'string' ||
    (severity !== 'info' && severity !== 'warning') ||
    !timestamp(occurredAt) ||
    (state !== 'unread' && state !== 'read' && state !== 'acknowledged') ||
    !title ||
    detail === null ||
    !object(record) ||
    typeof record['kind'] !== 'string' ||
    typeof record['id'] !== 'string' ||
    (record['number'] !== undefined && typeof record['number'] !== 'string')
  )
    throw new Error('Invalid Workspace notification');
  return {
    kind: 'record',
    id,
    code,
    severity,
    occurredAt,
    state,
    title,
    ...(detail ? { detail } : {}),
    record: {
      kind: record['kind'],
      id: record['id'],
      ...(typeof record['number'] === 'string'
        ? { number: record['number'] }
        : {}),
    },
  };
}

function decodeNotification(value: unknown): WorkspaceNotification {
  if (!object(value)) throw new Error('Invalid Workspace notification');
  if (value['code'] !== shortageCode) return decodeRecordNotification(value);
  const { id, occurredAt, parameters, evidence, state } = value;
  if (
    !receiptId(id) ||
    !timestamp(occurredAt) ||
    !receiptId(value['correlationId']) ||
    value['code'] !== 'inventory.material-shortage' ||
    value['category'] !== 'business-alert' ||
    value['severity'] !== 'warning' ||
    !object(parameters) ||
    !integer(parameters['uncoveredMaterials'], 1, 256) ||
    !object(evidence) ||
    evidence['kind'] !== 'frozen-material-shortages' ||
    (state !== 'unread' && state !== 'read' && state !== 'acknowledged')
  )
    throw new Error('Invalid Workspace notification');
  const plan = exactPlan(
    evidence['orderId'],
    evidence['lineId'],
    evidence['planId'],
  );
  if (!plan || evidence['path'] !== frozenShortagesPath(plan))
    throw new Error('Invalid frozen evidence reference');
  return {
    kind: 'shortage',
    id,
    code: shortageCode,
    severity: 'warning',
    occurredAt,
    uncoveredMaterials: parameters['uncoveredMaterials'],
    evidence: plan,
    state,
  };
}

export async function readNotificationPage(
  headers: Record<string, string>,
  signal: AbortSignal,
  cursor: string | null,
): Promise<NotificationPage> {
  const query = new URLSearchParams({
    limit: String(pageSize),
    include: 'all',
  });
  if (cursor !== null) query.set('cursor', cursor);
  try {
    const response = await notificationRequest(
      `${inboxPath}?${query}`,
      headers,
      signal,
    );
    if (response.status !== 200) return await readError(response);
    const body = await readBoundedJson(response, 64 * 1024);
    if (!object(body)) return { kind: 'unavailable' };
    const { items, nextCursor } = body;
    if (
      !Array.isArray(items) ||
      items.length > pageSize ||
      (nextCursor !== null &&
        (typeof nextCursor !== 'string' ||
          nextCursor.length < 1 ||
          nextCursor.length > 64 ||
          nextCursor === cursor))
    )
      return { kind: 'unavailable' };
    const decoded = items.map(decodeNotification);
    if (new Set(decoded.map(({ id }) => id)).size === decoded.length)
      return { kind: 'page', items: decoded, nextCursor };
  } catch {
    // Unknown codes, bad references and failed reads cannot establish a page.
  }
  return { kind: 'unavailable' };
}

export async function advanceNotificationState(
  headers: Record<string, string>,
  signal: AbortSignal,
  id: string,
  state: NotificationUpdate,
): Promise<'confirmed' | 'denied' | 'missing' | 'unconfirmed'> {
  try {
    const response = await notificationRequest(
      `${inboxPath}/${id}/state`,
      headers,
      signal,
      { state },
    );
    if (response.status === 204) return 'confirmed';
    await response.body?.cancel();
    if (response.status === 401 || response.status === 403) return 'denied';
    if (response.status === 404) return 'missing';
  } catch {
    // A lost response does not establish whether the actor state advanced.
  }
  return 'unconfirmed';
}

/** Which kinds a person wants and how they want to hear of new ones. */
export interface NotificationSettings {
  kinds: { code: string; enabled: boolean }[];
  toasts: boolean;
  browser: boolean;
}

function decodeSettings(body: unknown): NotificationSettings | null {
  if (
    !object(body) ||
    !Array.isArray(body['kinds']) ||
    typeof body['toasts'] !== 'boolean' ||
    typeof body['browser'] !== 'boolean'
  )
    return null;
  const kinds: NotificationSettings['kinds'] = [];
  for (const kind of body['kinds'] as unknown[]) {
    if (
      !object(kind) ||
      typeof kind['code'] !== 'string' ||
      typeof kind['enabled'] !== 'boolean'
    )
      return null;
    kinds.push({ code: kind['code'], enabled: kind['enabled'] });
  }
  return { kinds, toasts: body['toasts'], browser: body['browser'] };
}

export async function readNotificationSettings(
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<NotificationSettings | null> {
  try {
    const response = await notificationRequest(
      `${inboxPath}/settings`,
      headers,
      signal,
    );
    if (response.status !== 200) {
      await response.body?.cancel();
      return null;
    }
    return decodeSettings(await readBoundedJson(response, 8192));
  } catch {
    return null;
  }
}

export async function saveNotificationSettings(
  headers: Record<string, string>,
  signal: AbortSignal,
  settings: NotificationSettings,
): Promise<NotificationSettings | null> {
  try {
    const response = await fetch(`${inboxPath}/settings`, {
      headers: { ...headers, 'Content-Type': 'application/json' },
      method: 'PUT',
      body: JSON.stringify({
        disabled: settings.kinds
          .filter((kind) => !kind.enabled)
          .map((kind) => kind.code),
        toasts: settings.toasts,
        browser: settings.browser,
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      mode: 'same-origin',
    });
    if (response.status !== 200) {
      await response.body?.cancel();
      return null;
    }
    return decodeSettings(await readBoundedJson(response, 8192));
  } catch {
    return null;
  }
}
