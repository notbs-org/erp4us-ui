import { isSerialNumber } from './order-shipping-api';
import { ownerRead, ownerWrite, type OwnerCall } from './owner-client';
import { receiptId } from './purchase-receipt-api';

// Delivered units ("as built", core#753): Inventory keeps one immutable
// record per shipped serial number with the version that actually shipped and
// the parts recorded at delivery. Service and retrofits are appended as
// changes; the current state is the delivery plus those changes.
export const deliveredUnitsRoute = '/delivered-units';
export const deliveredUnitRead = 'inventory.instance.read';
export const deliveredUnitChange = 'inventory.instance.change';

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const instant = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length <= 40 &&
  /^\d{4}-\d{2}-\d{2}T/.test(value) &&
  !Number.isNaN(Date.parse(value));
const label = (value: unknown): value is string =>
  typeof value === 'string' && /^v\d{1,6}\.\d{1,6}$/.test(value);
const sku = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Z0-9-]{1,32}$/.test(value);

/** What a typed term must look like before the central search asks Inventory
 * for a serial number: one word with at least one digit. */
export const serialSearchTerm = (text: string) =>
  isSerialNumber(text) && !/\s/.test(text) && /\d/.test(text) ? text : null;

/** The words of a text that could be a serial number, each once. */
export const numbersIn = (text: string) => [
  ...new Set(
    (text.match(/[\p{L}\d][\p{L}\d._/-]{2,62}[\p{L}\d]/gu) ?? []).filter(
      (word) => /\d/.test(word),
    ),
  ),
];

export const unitStages = [
  'commissioning',
  'in_warranty',
  'warranty_over',
] as const;
export type UnitStage = (typeof unitStages)[number];

export interface DeliveredUnit {
  id: string;
  serial: string;
  sku: string;
  /** Missing on units shipped before versions were recorded. */
  articleId: string | null;
  version: { id: string; label: string } | null;
  customerId: string | null;
  orderId: string;
  shipmentId: string;
  shippedAt: string;
  /** Service cases that are not done yet. */
  openCases: number;
  /** Null while nobody set how long the warranty runs. */
  stage: UnitStage | null;
  /** `YYYY-MM-DD`, the day its commissioning was finished. */
  acceptedOn: string | null;
  /** The last day, and whether it was agreed for this unit. */
  warranty: { until: string; agreed: boolean } | null;
  /** Set when the unit was assembled here. */
  assembly: { orderId: string; builtAt: string } | null;
}

function decodeUnit(raw: unknown, serial?: string): DeliveredUnit | null {
  if (!object(raw)) return null;
  const {
    instance_id,
    serial_number,
    article_id,
    version_id,
    version,
    customer_id,
    sales_order_id,
    shipment_id,
    shipped_at,
    open_cases = 0,
    assembly_order_id,
    built_at,
    accepted_on,
    warranty_until,
  } = raw;
  const versioned = version_id !== undefined;
  if (
    !receiptId(instance_id) ||
    !isSerialNumber(serial_number) ||
    (serial !== undefined && serial_number !== serial) ||
    !sku(raw['sku']) ||
    !receiptId(sales_order_id) ||
    !receiptId(shipment_id) ||
    !instant(shipped_at) ||
    (article_id !== undefined && !receiptId(article_id)) ||
    (versioned &&
      (article_id === undefined ||
        !receiptId(version_id) ||
        !label(version))) ||
    (customer_id !== undefined && !receiptId(customer_id)) ||
    !Number.isSafeInteger(open_cases) ||
    (open_cases as number) < 0
  )
    return null;
  return {
    id: instance_id,
    serial: serial_number,
    sku: raw['sku'] as string,
    articleId: (article_id as string | undefined) ?? null,
    version: versioned
      ? { id: version_id as string, label: version as string }
      : null,
    customerId: (customer_id as string | undefined) ?? null,
    orderId: sales_order_id,
    shipmentId: shipment_id,
    shippedAt: shipped_at,
    openCases: open_cases as number,
    stage: unitStages.find((known) => known === raw['state']) ?? null,
    acceptedOn: day(accepted_on) ? accepted_on : null,
    warranty: day(warranty_until)
      ? { until: warranty_until, agreed: raw['warranty_agreed'] === true }
      : null,
    assembly:
      receiptId(assembly_order_id) && instant(built_at)
        ? { orderId: assembly_order_id, builtAt: built_at }
        : null,
  };
}

/** The delivered units with exactly this serial number (one per article). */
export function readDeliveredUnits(serial: string, call: OwnerCall) {
  const query = new URLSearchParams({ serial_number: serial });
  return ownerRead(`/v1/inventory/instances?${query}`, call, (raw) => {
    if (!object(raw) || !Array.isArray(raw['items'])) return null;
    if (raw['items'].length > 50) return null;
    const units = raw['items'].map((item) => decodeUnit(item, serial));
    return units.every(Boolean) &&
      new Set(units.map((unit) => unit?.id)).size === units.length
      ? (units as DeliveredUnit[])
      : null;
  });
}

/** One delivered unit, with where it was assembled when that was here. */
export function readDeliveredUnit(id: string, call: OwnerCall) {
  return ownerRead(
    `/v1/inventory/instances/${encodeURIComponent(id)}`,
    call,
    (raw) => decodeUnit(raw),
  );
}

export const deliveredUnitsPage = 50;

/** All delivered units, the newest first, 50 per page. `text` is how the
 * serial or article number starts. */
export function listDeliveredUnits(
  filter: {
    text?: string;
    customerId?: string | null;
    stage?: UnitStage | null;
    offset?: number;
  },
  call: OwnerCall,
) {
  const query = new URLSearchParams();
  if (filter.text) query.set('query', filter.text);
  if (filter.customerId) query.set('customer_id', filter.customerId);
  if (filter.stage) query.set('state', filter.stage);
  if (filter.offset) query.set('offset', String(filter.offset));
  return ownerRead(`/v1/inventory/instances?${query}`, call, decodeUnits);
}

/** How many months the company's warranty runs; null when it is not set. */
export interface WarrantyMonths {
  revision: number;
  months: number | null;
}

const settingsPath = '/v1/inventory/service-settings';

function decodeMonths(raw: unknown): WarrantyMonths | null {
  if (!object(raw) || !Number.isSafeInteger(raw['revision'])) return null;
  const months = raw['warranty_months'] ?? null;
  return months === null || Number.isSafeInteger(months)
    ? { revision: raw['revision'] as number, months: months as number | null }
    : null;
}

export const readWarrantyMonths = (call: OwnerCall) =>
  ownerRead(settingsPath, call, decodeMonths);

export const saveWarrantyMonths = (
  { revision, months }: WarrantyMonths,
  call: OwnerCall,
) =>
  ownerWrite(
    settingsPath,
    { expected_revision: revision, warranty_months: months },
    { ...call, method: 'PUT' },
    decodeMonths,
  );

/** Keeps the end agreed for one unit; null returns to the company's months. */
export const agreeWarranty = (
  unitId: string,
  until: string | null,
  call: OwnerCall,
) =>
  ownerWrite(
    `/v1/inventory/instances/${encodeURIComponent(unitId)}/warranty`,
    { warranty_until: until },
    { ...call, method: 'PUT' },
    (raw) => decodeUnit(raw),
  );

function decodeUnits(raw: unknown): UnitsContaining | null {
  if (!object(raw) || !Array.isArray(raw['items'])) return null;
  if (raw['items'].length > deliveredUnitsPage) return null;
  const units = raw['items'].map((item) => decodeUnit(item));
  const total = raw['total'] ?? units.length;
  return units.every(Boolean) &&
    new Set(units.map((unit) => unit?.id)).size === units.length &&
    Number.isSafeInteger(total) &&
    (total as number) >= units.length
    ? { units: units as DeliveredUnit[], total: total as number }
    : null;
}

/** Where-used: the delivered units that contain an article (or one of its
 * versions), directly or inside a numbered part, as delivered or now. */
export interface UnitsContaining {
  units: DeliveredUnit[];
  /** All matches; only the newest 50 are listed. */
  total: number;
}

export function findUnitsContaining(
  filter: { articleId: string; versionId: string | null; current: boolean },
  call: OwnerCall,
) {
  const query = new URLSearchParams({ contains_article_id: filter.articleId });
  if (filter.versionId) query.set('contains_version_id', filter.versionId);
  query.set('current', String(filter.current));
  return ownerRead(`/v1/inventory/instances?${query}`, call, decodeUnits);
}

export const serviceKinds = [
  'maintenance',
  'repair',
  'part_replaced',
  'retrofit',
  'inspection',
  'commissioning',
] as const;
export type ServiceKind = (typeof serviceKinds)[number];

export interface UnitPart {
  articleId: string;
  versionId: string;
  quantity: { value: string; unit: string };
  /** A numbered part that is itself a delivered unit. */
  unitId: string | null;
  /** A numbered bought part's own number, e.g. a drive. */
  serial: string | null;
  /** Parts inside a numbered part (one level only). */
  components: UnitPart[];
}

export interface UnitChange {
  revision: number;
  changedAt: string;
  changedBy: string;
  reason: string;
  kind: ServiceKind | null;
  /** `YYYY-MM-DD`, the day of the work; null when only recorded. */
  performedOn: string | null;
  /** How long it took, decimal hours; null when nobody said so. */
  hours: string | null;
  /** The service case this work closed. */
  caseId: string | null;
  removed: UnitPart[];
  installed: UnitPart[];
}

export interface UnitHistory {
  revision: number;
  delivered: UnitPart[];
  current: UnitPart[];
  changes: UnitChange[];
  nextAfter: number | null;
}

const day = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

function decodeParts(raw: unknown, inner = false): UnitPart[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 50) return null;
  const parts: UnitPart[] = [];
  for (const item of raw) {
    if (!object(item)) return null;
    const { article_id, version_id, quantity, instance_id, serial_number } =
      item;
    // Only a numbered part holds parts, and only one level deep.
    const components =
      item['components'] === undefined ||
      (!inner && serial_number !== undefined)
        ? decodeParts(item['components'], true)
        : null;
    if (
      !receiptId(article_id) ||
      !receiptId(version_id) ||
      !object(quantity) ||
      typeof quantity['value'] !== 'string' ||
      !/^(?:[1-9]\d{0,17}(?:\.\d{0,5}[1-9])?|0\.\d{0,5}[1-9])$/.test(
        quantity['value'],
      ) ||
      typeof quantity['unit'] !== 'string' ||
      !/^[A-Z][A-Z0-9_-]{0,15}$/.test(quantity['unit']) ||
      (instance_id !== undefined && !receiptId(instance_id)) ||
      (serial_number !== undefined && !isSerialNumber(serial_number)) ||
      !components
    )
      return null;
    parts.push({
      articleId: article_id,
      versionId: version_id,
      quantity: { value: quantity['value'], unit: quantity['unit'] },
      unitId: (instance_id as string | undefined) ?? null,
      serial: (serial_number as string | undefined) ?? null,
      components,
    });
  }
  return parts;
}

const decodeHours = (value: unknown) =>
  object(value) &&
  value['unit'] === 'H' &&
  typeof value['value'] === 'string' &&
  /^\d{1,4}(?:\.\d{1,2})?$/.test(value['value'])
    ? value['value']
    : null;

function decodeChange(raw: unknown): UnitChange | null {
  if (!object(raw) || !object(raw['command'])) return null;
  const { revision, changed_at, changed_by, command } = raw;
  const removed = decodeParts(command['removed']);
  const installed = decodeParts(command['installed']);
  const { reason, kind, performed_on, case_id, hours } = command;
  return Number.isSafeInteger(revision) &&
    (revision as number) >= 1 &&
    instant(changed_at) &&
    receiptId(changed_by) &&
    typeof reason === 'string' &&
    reason.length >= 1 &&
    reason.length <= 500 &&
    (kind === undefined || serviceKinds.includes(kind as ServiceKind)) &&
    (performed_on === undefined || day(performed_on)) &&
    (case_id === undefined || receiptId(case_id)) &&
    removed &&
    installed
    ? {
        revision: revision as number,
        changedAt: changed_at,
        changedBy: changed_by,
        reason,
        kind: (kind as ServiceKind | undefined) ?? null,
        performedOn: (performed_on as string | undefined) ?? null,
        hours: decodeHours(hours),
        caseId: (case_id as string | undefined) ?? null,
        removed,
        installed,
      }
    : null;
}

/** The delivery record, the current parts and a page of recorded changes. */
export function readUnitHistory(unitId: string, call: OwnerCall, after = 0) {
  const query = after ? `?after_revision=${after}` : '';
  return ownerRead(
    changesPath(unitId) + query,
    call,
    (raw): UnitHistory | null => {
      if (!object(raw) || !Array.isArray(raw['items'])) return null;
      const { revision, next_after_revision: next } = raw;
      const delivered = decodeParts(raw['delivered_components']);
      const current = decodeParts(raw['current_components']);
      const changes = raw['items'].slice(0, 26).map(decodeChange);
      return Number.isSafeInteger(revision) &&
        (revision as number) >= 0 &&
        raw['items'].length <= 25 &&
        delivered &&
        current &&
        changes.every(Boolean) &&
        (next === null || (Number.isSafeInteger(next) && (next as number) >= 1))
        ? {
            revision: revision as number,
            delivered,
            current,
            changes: changes as UnitChange[],
            nextAfter: next as number | null,
          }
        : null;
    },
  );
}

const changesPath = (unitId: string) =>
  `/v1/inventory/instances/${encodeURIComponent(unitId)}/changes`;

export interface ServiceEntry {
  commandId: string;
  expectedRevision: number;
  reason: string;
  kind: ServiceKind;
  performedOn: string;
  hours?: string | null;
  /** The service case this work closes. */
  caseId?: string;
  /** The customer accepted the unit; only this closes a commissioning. */
  accepted?: boolean;
  removed: UnitPart[];
  installed: UnitPart[];
}

const encodePart = (part: UnitPart): Record<string, unknown> => ({
  article_id: part.articleId,
  version_id: part.versionId,
  quantity: part.quantity,
  ...(part.unitId ? { instance_id: part.unitId } : {}),
  ...(part.serial ? { serial_number: part.serial } : {}),
  ...(part.components.length
    ? { components: part.components.map(encodePart) }
    : {}),
});

/** Appends one service entry. A stale revision, a part that is no longer
 * installed or a number already in the unit answers `conflict`. */
export function recordServiceEntry(
  unitId: string,
  entry: ServiceEntry,
  call: OwnerCall,
) {
  return ownerWrite(
    changesPath(unitId),
    {
      command_id: entry.commandId,
      expected_revision: entry.expectedRevision,
      reason: entry.reason,
      kind: entry.kind,
      performed_on: entry.performedOn,
      ...(entry.hours ? { hours: { value: entry.hours, unit: 'H' } } : {}),
      ...(entry.caseId ? { case_id: entry.caseId } : {}),
      ...(entry.accepted ? { accepted: true } : {}),
      ...(entry.removed.length
        ? { removed: entry.removed.map(encodePart) }
        : {}),
      ...(entry.installed.length
        ? { installed: entry.installed.map(encodePart) }
        : {}),
    },
    call,
    decodeChange,
  );
}

/** The whole history: the owner answers 25 entries at a time. */
export async function readWholeUnitHistory(unitId: string, call: OwnerCall) {
  const first = await readUnitHistory(unitId, call);
  if (first.kind !== 'ok') return first;
  const changes = [...first.value.changes];
  let next = first.value.nextAfter;
  for (let page = 0; next !== null && page < 40; page += 1) {
    const more = await readUnitHistory(unitId, call, next);
    if (more.kind !== 'ok') return more;
    changes.push(...more.value.changes);
    next = more.value.nextAfter;
  }
  return { ...first, value: { ...first.value, changes, nextAfter: next } };
}

/** What went out and what came in. A numbered part taken out and put
 * back with other inner parts shows only the inner parts that changed; an
 * entry names a removed part without them, so its last known ones count. */
export function partsMoved(change: UnitChange, history: UnitHistory) {
  const key = (part: UnitPart) =>
    part.serial ? `${part.articleId}/${part.serial}` : null;
  const twin = (part: UnitPart, others: readonly UnitPart[]) =>
    key(part) ? others.find((other) => key(other) === key(part)) : undefined;
  const before = history.changes
    .filter((other) => other.revision < change.revision)
    .sort((a, b) => b.revision - a.revision)
    .flatMap((other) => other.installed)
    .concat(history.delivered);
  const removed = change.removed.map((part) =>
    part.components.length ? part : (twin(part, before) ?? part),
  );
  const same = (a: UnitPart, b: UnitPart) =>
    a.articleId === b.articleId &&
    a.versionId === b.versionId &&
    a.serial === b.serial &&
    a.quantity.value === b.quantity.value;
  const moved = (parts: readonly UnitPart[], others: readonly UnitPart[]) =>
    parts.flatMap((part) => {
      const other = twin(part, others);
      return other
        ? part.components.filter(
            (inner) => !other.components.some((known) => same(known, inner)),
          )
        : [part];
    });
  return {
    removed: moved(removed, change.installed),
    installed: moved(change.installed, removed),
  };
}
