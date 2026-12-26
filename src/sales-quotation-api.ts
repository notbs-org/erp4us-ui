import { calendarDate } from './calendar-date';
import { decodeTags } from './tag-values';
import { priceBreakFrom } from './price-breaks';
import { ownerRead, ownerWrite } from './owner-client';
import type { Refusal } from './refusal';
import { readOwnerPdf } from './owner-pdf';
import { actorName } from './actor-name';
import { decodeCommercial } from './article-commercial-api';
import { documentText } from './document-text-api';
import {
  isDirectoryId,
  isLineQuantity,
  isLineUnit,
  isPriceBasis,
  offeredVersion,
  type LineUnit,
} from './sales-api';
import { typedDecimal } from './typed-number';

// Sales quotations (sales-v1.yaml, core#541). Sales owns numbering,
// validity, expiry and every lifecycle transition; the browser only sends
// the actor's explicit command with the revision it reviewed.
export const salesQuotationsRoute = '/sales/quotations';
const quotationsPath = `/v1${salesQuotationsRoute}`;
export const quotationPageSize = 25;

export const quotationGrants = {
  read: 'sales.quotation.read',
  draft: 'sales.quotation.draft.write',
  issue: 'sales.quotation.issue',
  decide: 'sales.quotation.record-decision',
  convert: 'sales.quotation.convert',
  orderDraft: 'sales.order.draft.create',
  // Conversion creates the order already confirmed (core#858).
  orderConfirm: 'sales.order.confirm',
} as const;

export const quotationStatuses = [
  'draft',
  'issued',
  'accepted',
  'declined',
  'expired',
] as const;
export type QuotationStatus = (typeof quotationStatuses)[number];

export type QuotationLine = {
  // Owner line id; Sales 2.x returns its single line without one.
  id: string | null;
  /** Empty for a free line, a service that is no article. */
  sku: string;
  // Absent (null) for a Master Data article sold without a Manufacturing
  // product revision (Sales 4.1, core#671).
  product_revision: string | null;
  offeredVersion: string | null;
  name: string;
  // Hours (H) or flat rates (LS) for a Master Data service, else whole EA.
  unit: LineUnit;
  pieces: string;
  // EUR per `price_per` EA as Sales reports it; may carry more than two
  // decimals. The basis is 1 EA unless the article is priced per more,
  // e.g. EUR 23.78 per 100 EA (core#673).
  unit_price: string;
  price_per: string;
  discount_percent: string | null;
  // EUR line net after the line discount, as Sales computed it.
  net: string;
  /** The catalog price came from the quantity break from this quantity. */
  price_break_from: string | null;
  /** The price was entered for this line instead of taken from the catalog. */
  manual_price: boolean;
  /** What the line covers, on reads of one quotation; pages leave it out. */
  text: string | null;
  /** The name was written for this line instead of taken from the article. */
  own_title: boolean;
};

export type QuotationOffer = {
  /** Open (null) while a draft is estimated before its customer is known. */
  customer: { id: string; code: string; name: string } | null;
  lines: QuotationLine[];
  currency: 'EUR';
  subtotal: string;
  discount: { percent: string; amount: string } | null;
  total: string;
  /** Prices, line amounts and totals include VAT. */
  pricesIncludeVat: boolean;
  /** The delivery date the customer asked for, YYYY-MM-DD. */
  deliveryDate: string | null;
  /** What the quotation is about, printed below its number. */
  subject: string | null;
  /** The customer's own number; only for an invoice without an order. */
  customerReference?: string | null;
};

/** What names a quotation to a person: its customer, else its subject. */
export const quotationParty = ({ customer, subject }: QuotationOffer) =>
  customer?.name ?? subject ?? '';

/** The version another one replaces. */
export type ReplacedVersion = { version: number; issuedAt: string };

export type Quotation = {
  id: string;
  tags: string[];
  revision: number;
  status: QuotationStatus;
  createdAt: string;
  updatedAt: string;
  /** No offer was written from its calculation yet: only who may calculate
   * sees it. */
  calculationOnly: boolean;
  /** The offer of `version`: the first draft, then the version issued last. */
  offer: QuotationOffer;
  version: number;
  /** The next version while it is written. */
  draft: { version: number; offer: QuotationOffer; createdAt: string } | null;
  issuance: {
    number: string;
    issuedAt: string;
    issuedBy: string;
    issuedByName: string | null;
    /** The last day the offer is valid, as its document prints it. */
    validThrough: string;
    validUntil: string;
    revision: number;
    replaces: ReplacedVersion | null;
  } | null;
  decision: {
    outcome: 'accepted' | 'declined';
    decidedAt: string;
    recordedBy: string;
    recordedByName: string | null;
    revision: number;
  } | null;
  conversion: {
    orderId: string;
    convertedAt: string;
    convertedBy: string;
    convertedByName: string | null;
  } | null;
};

// Sales 3.0 write shape: the actor's lines in order. A line without a unit
// price takes the catalog price when Sales saves the draft.
export type QuotationLineInput = {
  // Omitted for a free line, which then needs a title and a price.
  sku?: string;
  title?: string;
  // Omitted for a Master Data article without a product revision.
  product_revision?: string;
  quantity: { value: string; unit: LineUnit };
  unit_price?: {
    amount: string;
    currency: 'EUR';
    per: { value: string; unit: LineUnit };
  };
  discount_percent?: string;
  text?: string;
};

export type QuotationOfferInput = {
  /** Left out while the customer is open; the subject is then required. */
  customer_id?: string;
  lines: QuotationLineInput[];
  discount_percent?: string;
  delivery_date?: string;
  subject?: string;
  /** Only for an invoice without an order. */
  customer_reference?: string;
};

export type QuotationRead =
  | { kind: 'found'; quotation: Quotation }
  | { kind: 'missing' | 'denied' | 'unavailable' };
export type QuotationPage =
  | { kind: 'ready'; items: Quotation[]; next: string | null }
  | { kind: 'denied' | 'unavailable' };
export type QuotationCommand =
  | { kind: 'saved'; quotation: Quotation }
  | {
      kind: 'missing' | 'conflict' | 'invalid' | 'denied' | 'unavailable';
      refusal?: Refusal;
    };
export type QuotationConversion =
  | { kind: 'converted'; orderId: string }
  | {
      kind: 'missing' | 'conflict' | 'invalid' | 'denied' | 'unavailable';
      refusal?: Refusal;
    };
export type QuotationPdf =
  | { kind: 'ready'; pdf: Blob }
  | { kind: 'draft' | 'missing' | 'denied' | 'unavailable' };

export function isQuotationNumber(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    /^SQ-(?!00000000(?![\s\S]))(?:[0-9]{8}|[1-9][0-9]{8,18})(?![\s\S])/.test(
      value,
    )
  );
}

export const isQuotationSku = (value: string) =>
  /^[A-Z0-9-]{1,64}(?![\s\S])/.test(value);

/** The actor's EUR price per 1 EA as Sales' canonical decimal text (no
 * insignificant zeros, at most six decimals, not negative), or null. */
export function canonicalUnitPrice(
  value: string,
  german: boolean,
): string | null {
  return typedDecimal(value, german, 6);
}

/** A discount percentage from 0 to 100 with at most two decimals, as
 * canonical text, or null. */
export function canonicalPercent(
  value: string,
  german: boolean,
): string | null {
  const text = typedDecimal(value, german, 2);
  return text !== null && Number(text) <= 100 ? text : null;
}

export const isQuotationRevision = (value: string) =>
  /^[A-Za-z0-9._-]{1,32}(?![\s\S])/.test(value);

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
const text = (value: unknown, max = 200): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max;
const instant = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length <= 40 &&
  /^\d{4}-\d{2}-\d{2}T/.test(value) &&
  !Number.isNaN(Date.parse(value));
const isCalendarDay = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const revision = (value: unknown): value is number =>
  Number.isInteger(value) &&
  (value as number) >= 1 &&
  (value as number) <= 4294967295;
const money = (value: unknown): value is string =>
  typeof value === 'string' && /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value);
const unitAmount = (value: unknown): value is string =>
  typeof value === 'string' && /^(?:0|[1-9]\d{0,9})(?:\.\d{1,6})?$/.test(value);
const percent = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^(?:100(?:\.0{1,2})?|[1-9]?\d(?:\.\d{1,2})?)$/.test(value);
const eur = (value: unknown): string | null =>
  object(value) && value.currency === 'EUR' && money(value.amount)
    ? value.amount
    : null;
export const maxQuotationLines = 50;

function decodeCustomer(customer: unknown) {
  return object(customer) &&
    isDirectoryId(customer.id) &&
    text(customer.code, 64) &&
    text(customer.name)
    ? // Keep only what the page shows; the captured profile stays with Sales.
      {
        id: customer.id.toLowerCase(),
        code: customer.code,
        name: customer.name,
      }
    : null;
}

// Sales 3.0 (core#637): several lines with money objects, an optional
// discount per line and per document, and the owner's subtotal and total.
function decodeLine(line: unknown): QuotationLine | null {
  if (
    !object(line) ||
    !isDirectoryId(line.id) ||
    (line.sku !== undefined &&
      (typeof line.sku !== 'string' || !isQuotationSku(line.sku))) ||
    (line.product_revision !== undefined &&
      (typeof line.product_revision !== 'string' ||
        !isQuotationRevision(line.product_revision))) ||
    !text(line.name) ||
    !object(line.quantity) ||
    !isLineUnit(line.quantity.unit) ||
    typeof line.quantity.value !== 'string' ||
    !(line.quantity.unit === 'EA'
      ? /^[1-9]\d{0,9}$/.test(line.quantity.value)
      : isLineQuantity(line.quantity.value, line.quantity.unit)) ||
    !object(line.unit_price) ||
    line.unit_price.currency !== 'EUR' ||
    !unitAmount(line.unit_price.amount) ||
    !object(line.unit_price.per) ||
    !isPriceBasis(line.unit_price.per.value) ||
    line.unit_price.per.unit !== line.quantity.unit ||
    (line.discount_percent !== undefined && !percent(line.discount_percent))
  )
    return null;
  const net = eur(line.net);
  const version = offeredVersion(line, line.quantity.unit);
  const lineText = documentText(line.text);
  if (net === null || version === false || lineText === 'invalid') return null;
  return {
    id: line.id.toLowerCase(),
    sku: line.sku ?? '',
    offeredVersion: version,
    product_revision:
      typeof line.product_revision === 'string' ? line.product_revision : null,
    name: line.name,
    unit: line.quantity.unit,
    pieces: line.quantity.value,
    unit_price: line.unit_price.amount,
    price_per: line.unit_price.per.value,
    discount_percent: (line.discount_percent as string | undefined) ?? null,
    net,
    price_break_from: priceBreakFrom(line.price_break_from, line.quantity.unit),
    manual_price: line.manual_price === true,
    text: lineText,
    own_title: line.own_title === true,
  };
}

function decodeLines(value: Record<string, unknown>): QuotationOffer | null {
  const open = value.customer === undefined;
  const customer = decodeCustomer(value.customer);
  const { lines, currency, discount } = value;
  const subtotal = eur(value.subtotal);
  const total = eur(value.total);
  if (
    (!customer && !open) ||
    !Array.isArray(lines) ||
    lines.length > maxQuotationLines ||
    currency !== 'EUR' ||
    subtotal === null ||
    total === null
  )
    return null;
  const decoded = lines
    .map(decodeLine)
    .filter((line): line is QuotationLine => line !== null);
  if (decoded.length !== lines.length) return null;
  const ids = new Set(decoded.map((line) => line.id));
  if (ids.size !== decoded.length) return null;
  let documentDiscount: QuotationOffer['discount'] = null;
  if (discount !== undefined) {
    const amount = object(discount) ? eur(discount.amount) : null;
    if (!object(discount) || !percent(discount.percent) || amount === null)
      return null;
    documentDiscount = { percent: discount.percent, amount };
  }
  const { delivery_date, subject } = value;
  if (delivery_date !== undefined && !isCalendarDay(delivery_date)) return null;
  if (subject !== undefined && !text(subject, 80)) return null;
  return {
    customer,
    lines: decoded,
    currency,
    subtotal,
    discount: documentDiscount,
    total,
    pricesIncludeVat: value.prices_include_vat === true,
    deliveryDate: delivery_date ?? null,
    subject: subject ?? null,
  };
}

function decodeOffer(value: unknown): QuotationOffer | null {
  if (!object(value)) return null;
  if (value.lines !== undefined) return decodeLines(value);
  // Sales 2.x: one flat line whose net is the total.
  const { line, currency, total } = value;
  const customer = decodeCustomer(value.customer);
  if (
    !customer ||
    !object(line) ||
    typeof line.sku !== 'string' ||
    !isQuotationSku(line.sku) ||
    typeof line.product_revision !== 'string' ||
    !isQuotationRevision(line.product_revision) ||
    !text(line.name) ||
    line.unit !== 'EA' ||
    typeof line.pieces !== 'string' ||
    !/^[1-9]\d{0,9}$/.test(line.pieces) ||
    !money(line.unit_price) ||
    currency !== 'EUR' ||
    !money(total)
  )
    return null;
  return {
    customer,
    lines: [
      {
        id: null,
        sku: line.sku,
        product_revision: line.product_revision,
        offeredVersion: null,
        name: line.name,
        unit: 'EA',
        pieces: line.pieces,
        unit_price: line.unit_price,
        price_per: '1',
        discount_percent: null,
        net: total,
        price_break_from: null,
        manual_price: false,
        text: null,
        own_title: false,
      },
    ],
    currency,
    subtotal: total,
    discount: null,
    total,
    pricesIncludeVat: false,
    deliveryDate: null,
    subject: null,
  };
}

function decodeReplaced(value: unknown): ReplacedVersion | null | 'invalid' {
  if (value === undefined) return null;
  return object(value) && revision(value.version) && instant(value.issued_at)
    ? { version: value.version, issuedAt: value.issued_at }
    : 'invalid';
}

export function decodeQuotation(value: unknown): Quotation | null {
  if (!object(value)) return null;
  const { id, status, created_at, updated_at, decision, conversion } = value;
  const offer = decodeOffer(value.offer);
  if (
    !isDirectoryId(id) ||
    !revision(value.revision) ||
    !quotationStatuses.includes(status as QuotationStatus) ||
    !instant(created_at) ||
    !instant(updated_at) ||
    !offer
  )
    return null;
  const issued =
    value.quotation_number !== undefined ||
    value.issued_at !== undefined ||
    value.valid_until !== undefined;
  if (
    issued &&
    (!isQuotationNumber(value.quotation_number) ||
      !instant(value.issued_at) ||
      !isDirectoryId(value.issued_by) ||
      !instant(value.valid_until) ||
      !calendarDate(value.valid_through) ||
      !revision(value.issued_revision))
  )
    return null;
  // A draft has no issuance; every later state carries the owner's evidence.
  if ((status === 'draft') === issued) return null;
  // An older Sales kept one version only.
  const version = value.version ?? 1;
  const replaces = decodeReplaced(value.replaces);
  if (!revision(version) || replaces === 'invalid') return null;
  // Only a draft can lack its lines or its customer.
  if (issued && (!offer.lines.length || !offer.customer)) return null;
  let draft: Quotation['draft'] = null;
  if (value.draft !== undefined) {
    const next = object(value.draft) ? value.draft : {};
    const nextOffer = decodeOffer(next.offer);
    if (
      !issued ||
      !nextOffer ||
      next.version !== version + 1 ||
      !instant(next.created_at)
    )
      return null;
    draft = {
      version: next.version,
      offer: nextOffer,
      createdAt: next.created_at,
    };
  }
  let recorded: Quotation['decision'] = null;
  if (decision !== undefined) {
    if (
      !object(decision) ||
      (decision.outcome !== 'accepted' && decision.outcome !== 'declined') ||
      !instant(decision.decided_at) ||
      !isDirectoryId(decision.recorded_by) ||
      !revision(decision.revision)
    )
      return null;
    recorded = {
      outcome: decision.outcome,
      decidedAt: decision.decided_at,
      recordedBy: decision.recorded_by,
      recordedByName: actorName(decision.recorded_by_name),
      revision: decision.revision,
    };
  }
  if (
    (status === 'accepted' || status === 'declined') !== !!recorded ||
    (recorded && recorded.outcome !== status)
  )
    return null;
  let converted: Quotation['conversion'] = null;
  if (conversion !== undefined) {
    if (
      status !== 'accepted' ||
      !object(conversion) ||
      !isDirectoryId(conversion.order_id) ||
      !instant(conversion.converted_at) ||
      !isDirectoryId(conversion.converted_by)
    )
      return null;
    converted = {
      orderId: conversion.order_id.toLowerCase(),
      convertedAt: conversion.converted_at,
      convertedBy: conversion.converted_by,
      convertedByName: actorName(conversion.converted_by_name),
    };
  }
  return {
    id: id.toLowerCase(),
    tags: decodeTags(value['tags']),
    revision: value.revision as number,
    status: status as QuotationStatus,
    createdAt: created_at,
    updatedAt: updated_at,
    calculationOnly: value['calculation_only'] === true,
    offer,
    version,
    draft,
    issuance: issued
      ? {
          number: value.quotation_number as string,
          issuedAt: value.issued_at as string,
          issuedBy: value.issued_by as string,
          issuedByName: actorName(value.issued_by_name),
          validThrough: value.valid_through as string,
          validUntil: value.valid_until as string,
          revision: value.issued_revision as number,
          replaces,
        }
      : null,
    decision: recorded,
    conversion: converted,
  };
}

const call = (headers: Record<string, string>, signal: AbortSignal) => ({
  headers,
  signal,
  timeout: 8000,
});
const unknownAsUnavailable = <K extends string>(kind: K) =>
  (kind === 'unknown' ? 'unavailable' : kind) as
    Exclude<K, 'unknown'> | 'unavailable';

export async function listQuotations(
  headers: Record<string, string>,
  signal: AbortSignal,
  after?: string,
  // Issued quotations only: one number exactly, or the numbers it starts.
  // `pending: answer`: issued, and the customer has not decided yet.
  filter?:
    | { quotation_number: string }
    | { number_prefix: string }
    | { tag?: string; pending?: 'answer' },
): Promise<QuotationPage> {
  const query = new URLSearchParams({ limit: String(quotationPageSize) });
  if (after) query.set('after', after);
  for (const [name, value] of Object.entries(filter ?? {}))
    query.set(name, value);
  const read = await ownerRead(
    `${quotationsPath}?${query}`,
    // Up to 25 quotations of up to 50 lines each.
    { ...call(headers, signal) },
    (body) => {
      if (
        !object(body) ||
        !Array.isArray(body.items) ||
        body.items.length > quotationPageSize
      )
        return null;
      const items: Quotation[] = [];
      const ids = new Set<string>();
      for (const raw of body.items) {
        const quotation = decodeQuotation(raw);
        if (!quotation || ids.has(quotation.id)) return null;
        ids.add(quotation.id);
        items.push(quotation);
      }
      const next = body.next_after;
      if (
        next !== null &&
        (!isDirectoryId(next) || next === after || !items.length)
      )
        return null;
      return { items, next: next === null ? null : next.toLowerCase() };
    },
  );
  return read.kind === 'ok'
    ? { kind: 'ready', ...read.value }
    : { kind: read.kind === 'denied' ? 'denied' : 'unavailable' };
}

export async function readQuotation(
  id: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<QuotationRead> {
  // A link may name the quotation number instead of the ID (core#855).
  const byNumber = isQuotationNumber(id);
  const read = await ownerRead(
    byNumber
      ? `${quotationsPath}/by-number/${encodeURIComponent(id)}`
      : `${quotationsPath}/${encodeURIComponent(id)}`,
    call(headers, signal),
    (body) => {
      const quotation = decodeQuotation(body);
      return (
        byNumber
          ? quotation?.issuance?.number === id
          : quotation?.id === id.toLowerCase()
      )
        ? quotation
        : null;
    },
  );
  return read.kind === 'ok'
    ? { kind: 'found', quotation: read.value }
    : { kind: read.kind };
}

async function command(
  path: string,
  method: 'POST' | 'PUT',
  body: unknown,
  id: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<QuotationCommand> {
  const write = await ownerWrite(
    path,
    body,
    { ...call(headers, signal), method },
    (answer) => {
      const quotation = decodeQuotation(answer);
      return quotation?.id === id ? quotation : null;
    },
  );
  return write.kind === 'ok'
    ? { kind: 'saved', quotation: write.value }
    : { kind: unknownAsUnavailable(write.kind), refusal: write.refusal };
}

export function createQuotation(
  id: string,
  offer: QuotationOfferInput,
  headers: Record<string, string>,
  signal: AbortSignal,
) {
  return command(quotationsPath, 'POST', { id, offer }, id, headers, signal);
}

export function updateQuotation(
  quotation: Quotation,
  offer: QuotationOfferInput,
  headers: Record<string, string>,
  signal: AbortSignal,
) {
  const { id, revision: expected_revision } = quotation;
  return command(
    `${quotationsPath}/${id}`,
    'PUT',
    { expected_revision, offer },
    id,
    headers,
    signal,
  );
}

/** Names or changes the customer or the subject of a draft; all else stays
 * as it is. */
export function setQuotationHeading(
  quotation: Quotation,
  heading: { customer_id: string } | { subject: string },
  headers: Record<string, string>,
  signal: AbortSignal,
) {
  const { id, revision: expected_revision } = quotation;
  return command(
    `${quotationsPath}/${id}/heading`,
    'PUT',
    { expected_revision, ...heading },
    id,
    headers,
    signal,
  );
}

export function issueQuotation(
  quotation: Quotation,
  validThrough: string,
  headers: Record<string, string>,
  signal: AbortSignal,
) {
  const { id, revision: expected_revision } = quotation;
  return command(
    `${quotationsPath}/${id}/issue`,
    'POST',
    { expected_revision, valid_until: validThrough },
    id,
    headers,
    signal,
  );
}

export function decideQuotation(
  quotation: Quotation,
  outcome: 'accept' | 'decline',
  headers: Record<string, string>,
  signal: AbortSignal,
) {
  const { id, revision: expected_revision } = quotation;
  return command(
    `${quotationsPath}/${id}/${outcome}`,
    'POST',
    { expected_revision },
    id,
    headers,
    signal,
  );
}

// The caller keeps command_id for the same reviewed revision so a retry after
// a lost response returns the order Sales already created and confirmed.
export async function convertQuotation(
  quotation: Quotation,
  conversion: { command: string; deliveryDate?: string },
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<QuotationConversion> {
  // 422: a delivery date in the past.
  const write = await ownerWrite(
    `${quotationsPath}/${quotation.id}/conversion`,
    {
      expected_revision: quotation.revision,
      command_id: conversion.command,
      ...(conversion.deliveryDate
        ? { delivery_date: conversion.deliveryDate }
        : {}),
    },
    call(headers, signal),
    (body) =>
      object(body) && isDirectoryId(body.id) ? body.id.toLowerCase() : null,
  );
  return write.kind === 'ok'
    ? { kind: 'converted', orderId: write.value }
    : { kind: unknownAsUnavailable(write.kind), refusal: write.refusal };
}

const versioned =
  (step: 'versions' | 'draft-version/discard') =>
  (
    quotation: Quotation,
    headers: Record<string, string>,
    signal: AbortSignal,
  ) => {
    const { id, revision: expected_revision } = quotation;
    const path = `${quotationsPath}/${id}/${step}`;
    return command(path, 'POST', { expected_revision }, id, headers, signal);
  };

/** The next version of an issued quotation, as a copy to change. */
export const startVersion = versioned('versions');
/** Drops the next version before it is issued. */
export const discardVersion = versioned('draft-version/discard');

export const versionStatuses = [...quotationStatuses, 'replaced'] as const;
export type VersionStatus = (typeof versionStatuses)[number];

export type QuotationVersion = {
  version: number;
  status: VersionStatus;
  total: string;
  issuedAt: string | null;
  issuedByName: string | null;
  validUntil: string | null;
};

export type ChangeKind = 'added' | 'removed' | 'changed';
export const changeKinds: readonly unknown[] = ['added', 'removed', 'changed'];

type ChangedLine = {
  name: string;
  quantity: string;
  unit: LineUnit;
  net: string;
};

export type VersionChanges = {
  lines: {
    kind: ChangeKind;
    before: ChangedLine | null;
    after: ChangedLine | null;
    textChanged: boolean;
  }[];
  totalBefore: string;
  totalAfter: string;
};

export type QuotationVersionDetail = QuotationVersion & {
  offer: QuotationOffer;
  /** Against the version before; null for the first. */
  changes: VersionChanges | null;
};

function decodeVersion(value: unknown): QuotationVersion | null {
  if (!object(value)) return null;
  const total = eur(value.total);
  const { issued_at, valid_until } = value;
  return revision(value.version) &&
    versionStatuses.includes(value.status as VersionStatus) &&
    total !== null &&
    (issued_at === undefined || instant(issued_at)) &&
    (valid_until === undefined || instant(valid_until))
    ? {
        version: value.version,
        status: value.status as VersionStatus,
        total,
        issuedAt: issued_at ?? null,
        issuedByName: actorName(value.issued_by_name),
        validUntil: valid_until ?? null,
      }
    : null;
}

function decodeChangedLine(value: unknown): ChangedLine | null | 'invalid' {
  if (value === undefined) return null;
  const net = object(value) ? eur(value.net) : null;
  return object(value) &&
    text(value.name) &&
    net !== null &&
    object(value.quantity) &&
    typeof value.quantity.value === 'string' &&
    isLineUnit(value.quantity.unit)
    ? {
        name: value.name,
        quantity: value.quantity.value,
        unit: value.quantity.unit,
        net,
      }
    : 'invalid';
}

function decodeChanges(value: unknown): VersionChanges | null {
  if (!object(value) || !Array.isArray(value.lines)) return null;
  const totalBefore = eur(value.total_before);
  const totalAfter = eur(value.total_after);
  const lines: VersionChanges['lines'] = [];
  for (const line of value.lines) {
    const before = decodeChangedLine(object(line) ? line.before : null);
    const after = decodeChangedLine(object(line) ? line.after : null);
    if (
      !object(line) ||
      !changeKinds.includes(line.kind) ||
      before === 'invalid' ||
      after === 'invalid'
    )
      return null;
    lines.push({
      kind: line.kind as ChangeKind,
      before,
      after,
      textChanged: line.text_changed === true,
    });
  }
  return totalBefore !== null && totalAfter !== null
    ? { lines, totalBefore, totalAfter }
    : null;
}

/** Every version, the newest first. */
export const readVersions = (
  id: string,
  headers: Record<string, string>,
  signal: AbortSignal,
) =>
  ownerRead(
    `${quotationsPath}/${id}/versions`,
    call(headers, signal),
    (body): QuotationVersion[] | null => {
      if (!object(body) || !Array.isArray(body.items)) return null;
      const items = body.items.map(decodeVersion);
      return items.every((item) => item !== null) ? items : null;
    },
  );

export const readVersion = (
  id: string,
  version: number,
  headers: Record<string, string>,
  signal: AbortSignal,
) =>
  ownerRead(
    `${quotationsPath}/${id}/versions/${version}`,
    call(headers, signal),
    (body): QuotationVersionDetail | null => {
      const summary = decodeVersion(body);
      const offer = object(body) ? decodeOffer(body.offer) : null;
      const changes =
        object(body) && body.changes !== undefined
          ? decodeChanges(body.changes)
          : null;
      if (!summary || !offer || summary.version !== version) return null;
      if (object(body) && body.changes !== undefined && !changes) return null;
      return { ...summary, offer, changes };
    },
  );

/** The document of an issued version, also after a later one replaced it. */
export const readVersionPdf = (
  id: string,
  version: number,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<QuotationPdf> =>
  readOwnerPdf(
    `${quotationsPath}/${id}/versions/${version}/pdf`,
    headers,
    signal,
  );

/** The printable A4 quotation Sales renders from the issued snapshot. */
export function readQuotationPdf(
  quotation: Quotation,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<QuotationPdf> {
  return readOwnerPdf(
    `${quotationsPath}/${encodeURIComponent(quotation.id)}/pdf`,
    headers,
    signal,
  );
}

/** Whether a decision can still be recorded: the owner decides expiry, the
 * browser only hides actions whose deadline has already passed. */
export function quotationOpen(quotation: Quotation, now = Date.now()) {
  return (
    quotation.status === 'issued' &&
    !!quotation.issuance &&
    Date.parse(quotation.issuance.validUntil) > now
  );
}

/** An open offer whose cutoff falls within the next seven days. */
export function quotationExpiringSoon(quotation: Quotation, now = Date.now()) {
  return (
    quotationOpen(quotation, now) &&
    Date.parse(quotation.issuance?.validUntil ?? '') <= now + 7 * 86_400_000
  );
}

/** A Master Data article Sales can quote as it is, without a product
 * revision: Sales prices it from its EUR sales price (core#671, core#673).
 * Without one, the line needs its own price. */
export type SellableArticle = {
  id: string;
  sku: string;
  name: string;
  /** A service is sold in hours or flat rates, goods in pieces. */
  service: boolean;
  price: {
    amount: string;
    per: string;
    unit: LineUnit;
    includesVat: boolean;
  } | null;
};
export type SellableArticleLookup =
  | { kind: 'found'; article: SellableArticle }
  | { kind: 'missing' | 'denied' | 'unavailable' };

export async function findSellableArticle(
  sku: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<SellableArticleLookup> {
  if (!isQuotationSku(sku)) return { kind: 'missing' };
  const read = await ownerRead(
    `/v1/articles:find-by-sku?${new URLSearchParams({ sku })}`,
    { headers, signal, timeout: 8000, credentials: 'omit' },
    (body): SellableArticle | null => {
      // Only the exact, case-sensitive SKU identifies the Article.
      if (
        !object(body) ||
        body.sku !== sku ||
        !text(body.name) ||
        !isDirectoryId(body.id)
      )
        return null;
      const commercial = decodeCommercial(body);
      if (commercial === 'invalid') return null;
      const service = commercial?.kind === 'service';
      const price = commercial?.salesPrice;
      const unit = price?.per.unit;
      return {
        id: body.id.toLowerCase(),
        sku,
        name: body.name,
        service,
        price:
          price &&
          price.currency === 'EUR' &&
          isLineUnit(unit) &&
          service === (unit !== 'EA') &&
          isPriceBasis(price.per.value)
            ? {
                amount: price.amount,
                per: price.per.value,
                unit,
                includesVat: commercial.salesPriceIncludesVat,
              }
            : null,
      };
    },
  );
  return read.kind === 'ok'
    ? { kind: 'found', article: read.value }
    : { kind: read.kind };
}

export type ArticleSuggestions =
  | {
      kind: 'found';
      articles: { id: string | null; sku: string; name: string }[];
    }
  | { kind: 'denied' | 'unavailable' };

/** Articles whose number or name matches the text, an exact number first. */
export async function suggestArticles(
  query: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<ArticleSuggestions> {
  const found = await ownerWrite(
    '/v1/articles:search',
    { query, limit: 10, exact_sku_first: true },
    { headers, signal, timeout: 8000, credentials: 'omit' },
    (body) => {
      if (!object(body) || !Array.isArray(body.matches)) return null;
      const articles: { id: string | null; sku: string; name: string }[] = [];
      for (const row of body.matches) {
        if (
          !object(row) ||
          typeof row.sku !== 'string' ||
          !isQuotationSku(row.sku) ||
          !text(row.name)
        )
          return null;
        articles.push({
          id: isDirectoryId(row.id) ? row.id : null,
          sku: row.sku,
          name: row.name,
        });
      }
      return articles;
    },
  );
  if (found.kind === 'ok') return { kind: 'found', articles: found.value };
  // Nothing in the text can be searched for, such as "--".
  if (found.kind === 'invalid') return { kind: 'found', articles: [] };
  return { kind: found.kind === 'denied' ? 'denied' : 'unavailable' };
}
