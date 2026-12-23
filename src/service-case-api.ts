import { isSerialNumber } from './order-shipping-api';
import { ownerRead, ownerWrite, type OwnerCall } from './owner-client';
import { receiptId } from './purchase-receipt-api';

// Service cases of delivered units (core#950): what is wrong, who looks after
// it and until when. Recording the work on the unit closes the case.
export const serviceCasesRoute = '/service-cases';
const path = '/v1/inventory/service-cases';

/** The work that closes a commissioning case is the product's acceptance. */
export const serviceCaseKinds = ['fault', 'commissioning'] as const;
export type ServiceCaseKind = (typeof serviceCaseKinds)[number];
export type ServiceCaseState = 'open' | 'in_work' | 'done';

export interface ServiceCaseFacts {
  problem: string;
  contact: string | null;
  assignee: string | null;
  /** `YYYY-MM-DD`. */
  dueOn: string | null;
}

export interface ServiceCase extends ServiceCaseFacts {
  id: string;
  number: string;
  revision: number;
  kind: ServiceCaseKind;
  state: ServiceCaseState;
  unitId: string;
  serial: string;
  sku: string;
  articleId: string | null;
  customerId: string | null;
  mailId: string | null;
  createdAt: string;
  createdBy: string | null;
}

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) =>
  typeof value === 'string' && value ? value : null;
const optionalId = (value: unknown) =>
  value === undefined || receiptId(value) ? { id: value ?? null } : null;

export function decodeServiceCase(raw: unknown): ServiceCase | null {
  if (!object(raw)) return null;
  const { id, number, revision, state, instance_id, serial_number } = raw;
  const kind = serviceCaseKinds.find((known) => known === raw['kind']);
  const article = optionalId(raw['article_id']);
  const customer = optionalId(raw['customer_id']);
  const mail = optionalId(raw['mail_id']);
  const problem = text(raw['problem']);
  const createdAt = text(raw['created_at']);
  if (
    !receiptId(id) ||
    typeof number !== 'string' ||
    !/^SF-\d{8}$/.test(number) ||
    !Number.isSafeInteger(revision) ||
    !kind ||
    (state !== 'open' && state !== 'in_work' && state !== 'done') ||
    !receiptId(instance_id) ||
    !isSerialNumber(serial_number) ||
    typeof raw['sku'] !== 'string' ||
    !article ||
    !customer ||
    !mail ||
    !problem ||
    !createdAt ||
    Number.isNaN(Date.parse(createdAt))
  )
    return null;
  return {
    id,
    number,
    revision: revision as number,
    kind,
    state,
    unitId: instance_id,
    serial: serial_number,
    sku: raw['sku'],
    articleId: article.id as string | null,
    customerId: customer.id as string | null,
    mailId: mail.id as string | null,
    problem,
    contact: text(raw['contact']),
    assignee: text(raw['assignee']),
    dueOn: text(raw['due_on']),
    createdAt,
    createdBy: text(raw['created_by_name']),
  };
}

/** `sf-12` names SF-00000012; null for anything else. */
export function serviceCaseNumber(text: string): string | null {
  const digits = /^SF-?(\d{1,8})$/i.exec(text.trim())?.[1];
  return digits ? `SF-${digits.padStart(8, '0')}` : null;
}

export interface ServiceCasePage {
  cases: ServiceCase[];
  more: boolean;
}

export function listServiceCases(
  filter: {
    unitId?: string;
    customerId?: string | null;
    state?: 'open';
    /** The most urgent first, at most 200. */
    order?: 'due';
    number?: string;
  },
  call: OwnerCall,
) {
  const query = new URLSearchParams();
  if (filter.unitId) query.set('instance_id', filter.unitId);
  if (filter.customerId) query.set('customer_id', filter.customerId);
  if (filter.state) query.set('state', filter.state);
  if (filter.order) query.set('order', filter.order);
  if (filter.number) query.set('number', filter.number);
  return ownerRead(`${path}?${query}`, call, (raw): ServiceCasePage | null => {
    if (!object(raw) || !Array.isArray(raw['items'])) return null;
    const cases = raw['items'].map(decodeServiceCase);
    return cases.every(Boolean)
      ? { cases: cases as ServiceCase[], more: !!raw['next_after'] }
      : null;
  });
}

export function readServiceCase(id: string, call: OwnerCall) {
  return ownerRead(
    `${path}/${encodeURIComponent(id)}`,
    call,
    decodeServiceCase,
  );
}

const body = (facts: ServiceCaseFacts) => ({
  problem: facts.problem,
  ...(facts.contact ? { contact: facts.contact } : {}),
  ...(facts.assignee ? { assignee: facts.assignee } : {}),
  ...(facts.dueOn ? { due_on: facts.dueOn } : {}),
});

/** Opens a case; the same ID again answers with the case it created. */
export function openServiceCase(
  id: string,
  unitId: string,
  kind: ServiceCaseKind,
  facts: ServiceCaseFacts,
  mailId: string | null,
  call: OwnerCall,
) {
  return ownerWrite(
    path,
    {
      id,
      instance_id: unitId,
      kind,
      ...body(facts),
      ...(mailId ? { mail_id: mailId } : {}),
    },
    call,
    decodeServiceCase,
  );
}

export function changeServiceCase(
  item: Pick<ServiceCase, 'id' | 'revision'>,
  state: 'open' | 'in_work',
  facts: ServiceCaseFacts,
  call: OwnerCall,
) {
  return ownerWrite(
    `${path}/${encodeURIComponent(item.id)}`,
    { expected_revision: item.revision, state, ...body(facts) },
    { ...call, method: 'PUT' },
    decodeServiceCase,
  );
}
