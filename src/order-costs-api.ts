import { calculationGrants } from './calculation-api';
import { ownerRead, type OwnerCall } from './owner-client';
import { isDirectoryId } from './sales-api';

// What an order was to cost and what it has cost so far (sales-v1.yaml,
// getSalesOrderCosts). Sales computes every figure and names what it does
// not know; nothing unknown is counted as zero.
export const orderCostGrants = [
  'sales.order.read',
  calculationGrants.read,
] as const;

const costGaps = [
  'part_price',
  'material',
  'working_time',
  'hourly_cost',
  'planned_cost',
  'nothing_used',
  'no_hours',
] as const;
export type CostGap = (typeof costGaps)[number];

type Quantity = { value: string; unit: string };
export type CostFigures = {
  material: string | null;
  hours: Quantity | null;
  labour: string | null;
  other: string | null;
  cost: string | null;
  margin: string | null;
  marginPercent: string | null;
};
export type BoughtPart = {
  sku: string | null;
  name: string;
  quantity: Quantity;
  net: string | null;
  purchaseOrder: { id: string; number: string } | null;
  state: 'used' | 'ordered' | 'service';
  invoiced: boolean;
};
export type OrderCosts = {
  net: string;
  complete: boolean;
  quotation: { id: string; number: string | null } | null;
  planned: CostFigures | null;
  soFar: CostFigures;
  otherAsPlanned: boolean;
  missing: CostGap[];
  bought: BoughtPart[];
};

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const label = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 300;

/** Two-decimal EUR; an absent amount is not known. */
function amount(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  return object(value) &&
    value['currency'] === 'EUR' &&
    typeof value['amount'] === 'string' &&
    /^-?(?:0|[1-9]\d{0,17})\.\d{2}$/.test(value['amount'])
    ? value['amount']
    : undefined;
}

const quantity = (value: unknown): Quantity | null =>
  object(value) &&
  typeof value['value'] === 'string' &&
  /^\d{1,18}(?:\.\d{1,6})?$/.test(value['value']) &&
  typeof value['unit'] === 'string' &&
  /^[A-Za-z0-9_-]{1,16}$/.test(value['unit'])
    ? { value: value['value'], unit: value['unit'] }
    : null;

function figures(value: unknown): CostFigures | null {
  if (!object(value)) return null;
  const material = amount(value['material']);
  const labour = amount(value['labour']);
  const other = amount(value['other']);
  const cost = amount(value['cost']);
  const margin = amount(value['margin']);
  const percent = value['margin_percent'];
  return material === undefined ||
    labour === undefined ||
    other === undefined ||
    cost === undefined ||
    margin === undefined
    ? null
    : {
        material,
        hours: quantity(value['hours']),
        labour,
        other,
        cost,
        margin,
        marginPercent:
          typeof percent === 'string' && /^-?\d{1,9}(?:\.\d)?$/.test(percent)
            ? percent
            : null,
      };
}

function boughtPart(value: unknown): BoughtPart | null {
  if (!object(value)) return null;
  const pieces = quantity(value['quantity']);
  const net = amount(value['net']);
  const { state, purchase_order: order } = value;
  return label(value['name']) &&
    pieces &&
    net !== undefined &&
    (state === 'used' || state === 'ordered' || state === 'service')
    ? {
        sku: label(value['sku']) ? value['sku'] : null,
        name: value['name'],
        quantity: pieces,
        net,
        purchaseOrder:
          object(order) && isDirectoryId(order['id']) && label(order['number'])
            ? { id: order['id'], number: order['number'] }
            : null,
        state,
        invoiced: value['invoiced'] === true,
      }
    : null;
}

export function decodeOrderCosts(value: unknown): OrderCosts | null {
  if (!object(value)) return null;
  const net = amount(value['net']);
  const soFar = figures(value['so_far']);
  const planned =
    value['planned'] === undefined ? null : figures(value['planned']);
  const { quotation, missing, bought } = value;
  if (
    !net ||
    !soFar ||
    (value['planned'] !== undefined && !planned) ||
    typeof value['complete'] !== 'boolean' ||
    !Array.isArray(missing) ||
    !Array.isArray(bought)
  )
    return null;
  const parts = bought.map(boughtPart);
  return parts.every((part) => part !== null)
    ? {
        net,
        complete: value['complete'],
        quotation:
          object(quotation) && isDirectoryId(quotation['id'])
            ? {
                id: quotation['id'],
                number: label(quotation['quotation_number'])
                  ? quotation['quotation_number']
                  : null,
              }
            : null,
        planned,
        soFar,
        otherAsPlanned: value['other_as_planned'] === true,
        missing: costGaps.filter((gap) => missing.includes(gap)),
        bought: parts,
      }
    : null;
}

export const readOrderCosts = (orderId: string, call: OwnerCall) =>
  ownerRead(
    `/v1/sales/orders/${encodeURIComponent(orderId)}/costs`,
    call,
    decodeOrderCosts,
  );

const cents = (value: string) => BigInt(value.replace('.', ''));

/** How far the costs are from the plan; null while one of them is unknown. */
export function overPlan(planned: string | null, soFar: string | null) {
  if (planned === null || soFar === null) return null;
  const difference = cents(soFar) - cents(planned);
  const size = difference < 0n ? -difference : difference;
  return {
    sign: difference > 0n ? 1 : difference < 0n ? -1 : 0,
    amount: `${size / 100n}.${String(size % 100n).padStart(2, '0')}`,
  };
}
