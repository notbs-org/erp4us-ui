import { customer } from './novamotion.mjs';

// Own assembly to order (core#854): a filling machine sold on SO-00000012 is
// built from its released BOM. Manufacturing creates the assembly order,
// Inventory reserves its components (one spring is short), a completion
// books them out and the machine in with a serial number, and the shipment
// proposes those serial numbers. Synthetic data only.
const id = (number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const eur = (amount) => ({ amount, currency: 'EUR' });
const ea = (value) => ({ value: String(value), unit: 'EA' });
export const assemblyOrderId = id(28501);
export const assemblyLineId = id(28502);
export const assemblyOrderNumber = 'SO-00000012';
const machine = { sku: 'NM-FILLER', name: 'Filling machine FM-200' };
const ordered = 2;
const bom = {
  sku: machine.sku,
  revision: 'A',
  name: machine.name,
  identifier: `${machine.sku}/A`,
  usage: 'top_level',
  status: 'released',
  source: 'authored',
  version: 1,
  line_count: 3,
  valid_from: '2026-01-01',
};
const components = [
  { sku: 'NM-FRAME-200', name: 'Machine frame FM-200', per: 1 },
  { sku: 'NM-MOTOR-24', name: 'Drive motor 24 V, 250 W', per: 1 },
  { sku: 'SPR-2005', name: 'Compression spring 20 × 5', per: 2 },
];
const ordersPath = '/v1/manufacturing/assembly-orders';
const orderPath = new RegExp(`^${ordersPath}/([0-9a-f-]{36})$`);
const completionPath = new RegExp(
  `^${ordersPath}/([0-9a-f-]{36})/completions$`,
);
const stockPath = /^\/v1\/inventory\/assembly-orders\/([0-9a-f-]{36})$/;
const shipmentsPath = `/v1/inventory/sales-orders/${assemblyOrderId}/shipments`;
const availabilityPath = `/v1/procurement/sales-orders/${assemblyOrderId}/availability`;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const assemblyPermissions = [
  'manufacturing.assembly-order.read',
  'manufacturing.assembly-order.create',
  'manufacturing.assembly-order.complete',
  'inventory.reservation.read',
  'inventory.shipment.write',
];

/** The permissions a path of this scenario needs, or null if it is not one. */
export function assemblyPermission(method, path, query) {
  if (path === ordersPath)
    return method === 'POST'
      ? ['manufacturing.assembly-order.create']
      : ['manufacturing.assembly-order.read'];
  if (orderPath.test(path)) return ['manufacturing.assembly-order.read'];
  if (completionPath.test(path))
    return ['manufacturing.assembly-order.complete'];
  if (stockPath.test(path)) return ['inventory.reservation.read'];
  if (path === shipmentsPath)
    return [
      method === 'POST'
        ? 'inventory.shipment.write'
        : 'inventory.reservation.read',
    ];
  if (path === availabilityPath) return ['procurement.purchase-order.read'];
  if (
    path === '/v1/procurement/order-purchase-orders' &&
    query?.get('sales_order_id') === assemblyOrderId
  )
    return ['procurement.purchase-order.read'];
  if (path === '/v1/manufacturing/assemblable-articles')
    return ['manufacturing.assembly-order.read'];
  return null;
}

const problem = (status, code, detail) => ({
  status,
  problem: true,
  json: { status, code, detail },
});

export function createAssemblyScenario(actor, actorName) {
  const order = {
    id: assemblyOrderId,
    customer,
    status: 'confirmed',
    revision: 2,
    currency: 'EUR',
    delivery_date: '2027-01-29',
    lines: [
      {
        id: assemblyLineId,
        name: machine.name,
        sku: machine.sku,
        product_revision: 'A',
        quantity: ea(ordered),
        unit_price: { ...eur('38500'), per: ea(1) },
        net: eur('77000.00'),
      },
    ],
    subtotal: eur('77000.00'),
    total: eur('77000.00'),
    fulfillment: {
      status: 'not_shipped',
      lines: [
        {
          line_id: assemblyLineId,
          ordered: ea(ordered),
          shipped: ea(0),
          open: ea(ordered),
        },
      ],
      shipments: [],
    },
  };
  const entry = { order_number: assemblyOrderNumber, order };
  // Free stock in the warehouse: enough for one machine, one spring short
  // of the second.
  const free = new Map([
    ['NM-FRAME-200', 2],
    ['NM-MOTOR-24', 2],
    ['SPR-2005', 3],
  ]);
  const assemblies = [];
  const shipments = [];
  // Finished pieces not shipped yet, oldest first.
  const ready = [];
  let shipped = 0;
  let serial = 0;

  const view = (assembly) => {
    const open = assembly.quantity - assembly.completed;
    return {
      id: assembly.id,
      assembly_order_number: assembly.number,
      state: open ? 'open' : 'completed',
      sales_order_id: assemblyOrderId,
      line_id: assemblyLineId,
      sku: machine.sku,
      article_name: machine.name,
      bom_revision: 'A',
      bom_version: 1,
      quantity: ea(assembly.quantity),
      completed: ea(assembly.completed),
      open: ea(open),
      components: components.map((part) => ({
        sku: part.sku,
        revision: null,
        name: part.name,
        per_unit: ea(part.per),
        quantity: ea(part.per * assembly.quantity),
      })),
      completions: assembly.completions,
      created_by: actor,
      created_at: assembly.createdAt,
    };
  };
  const stock = (assembly) => {
    const open = assembly.quantity - assembly.completed;
    return {
      assembly_order_id: assembly.id,
      sales_order_id: assemblyOrderId,
      line_id: assemblyLineId,
      sku: machine.sku,
      product_revision: 'A',
      quantity: ea(assembly.quantity),
      completed: ea(assembly.completed),
      open: ea(open),
      components: components.map((part, index) => {
        const needed = part.per * open;
        const reserved = assembly.reserved.get(part.sku);
        return {
          line_id: id(28600 + assemblies.indexOf(assembly) * 10 + index),
          sku: part.sku,
          product_revision: null,
          per_unit: ea(part.per),
          needed: ea(needed),
          reserved: ea(reserved),
          outstanding: ea(needed - reserved),
          consumed: ea(assembly.consumed.get(part.sku)),
        };
      }),
      completions: assembly.completions,
    };
  };
  const building = () =>
    assemblies.reduce((sum, a) => sum + a.quantity - a.completed, 0);
  const assigned = () => assemblies.reduce((sum, a) => sum + a.quantity, 0);

  const create = (body) => {
    const repeated = assemblies.find((a) => a.id === body?.id);
    const count = Number(body?.quantity?.value);
    if (repeated)
      return repeated.quantity === count
        ? { status: 200, json: view(repeated) }
        : problem(
            409,
            'assembly_order_exists',
            'This assembly order ID is already used',
          );
    if (
      typeof body?.id !== 'string' ||
      !uuid.test(body.id) ||
      body.sales_order_id !== assemblyOrderId ||
      body.line_id !== assemblyLineId ||
      body.quantity?.unit !== 'EA' ||
      !Number.isInteger(count) ||
      count < 1
    )
      return problem(
        422,
        'invalid_assembly_order',
        'Check the order line and the pieces',
      );
    const left = ordered - assigned() - shipped;
    if (count > left)
      return problem(
        409,
        'inventory_refused',
        `Only ${left} pieces of the line are left to assemble`,
      );
    const assembly = {
      id: body.id,
      number: `AO-${String(assemblies.length + 1).padStart(8, '0')}`,
      quantity: count,
      completed: 0,
      completions: [],
      reserved: new Map(),
      consumed: new Map(components.map((part) => [part.sku, 0])),
      createdAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    };
    // Inventory takes free stock now; the rest waits for goods receipt.
    for (const part of components) {
      const take = Math.min(free.get(part.sku), part.per * count);
      free.set(part.sku, free.get(part.sku) - take);
      assembly.reserved.set(part.sku, take);
    }
    assemblies.push(assembly);
    return { status: 201, json: view(assembly) };
  };

  /** A goods receipt of a component: Inventory reserves it for the open
   * assembly orders first. */
  const receive = (sku, count) => {
    let left = count;
    for (const assembly of assemblies) {
      const part = components.find((item) => item.sku === sku);
      const open = assembly.quantity - assembly.completed;
      const short = part.per * open - assembly.reserved.get(sku);
      const take = Math.min(short, left);
      if (take > 0) {
        assembly.reserved.set(sku, assembly.reserved.get(sku) + take);
        left -= take;
      }
    }
    free.set(sku, free.get(sku) + left);
  };

  const complete = (assembly, body) => {
    const count = Number(body?.quantity?.value);
    const serials = body?.serial_numbers ?? [];
    const done = assembly.completions.find(
      (item) => item.command_id === body?.command_id,
    );
    if (done)
      return Number(done.quantity.value) === count
        ? { status: 200, json: view(assembly) }
        : problem(
            409,
            'completion_exists',
            'This completion was already recorded with other facts',
          );
    if (
      typeof body?.command_id !== 'string' ||
      !uuid.test(body.command_id) ||
      !Number.isInteger(count) ||
      count < 1 ||
      !Array.isArray(serials) ||
      (serials.length && serials.length !== count)
    )
      return problem(
        422,
        'invalid_completion',
        'Check the pieces and serial numbers',
      );
    const open = assembly.quantity - assembly.completed;
    if (count > open)
      return {
        ...problem(
          409,
          'inventory_refused',
          `Only ${open} of ${assembly.quantity} pieces are left to complete`,
        ),
        json: {
          status: 409,
          code: 'inventory_refused',
          detail: `Only ${open} of ${assembly.quantity} pieces are left to complete`,
          pieces_left: ea(open),
        },
      };
    // Inventory names what is missing as facts (manufacturing 1.8).
    const missing = components
      .map((part) => [part, part.per * count - assembly.reserved.get(part.sku)])
      .filter(([, short]) => short > 0)
      .map(([part, short]) => ({ sku: part.sku, quantity: ea(short) }));
    if (missing.length)
      return {
        status: 409,
        problem: true,
        json: {
          status: 409,
          code: 'inventory_refused',
          detail: `Not enough components reserved for ${count} pieces`,
          missing,
        },
      };
    const numbers = serials.length
      ? serials
      : Array.from(
          { length: count },
          () => `${machine.sku}-${String((serial += 1)).padStart(6, '0')}`,
        );
    for (const part of components) {
      assembly.reserved.set(
        part.sku,
        assembly.reserved.get(part.sku) - part.per * count,
      );
      assembly.consumed.set(
        part.sku,
        assembly.consumed.get(part.sku) + part.per * count,
      );
    }
    assembly.completed += count;
    assembly.completions.push({
      command_id: body.command_id,
      quantity: ea(count),
      serial_numbers: numbers,
      completed_by: actor,
      completed_at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    });
    ready.push(...numbers);
    return { status: 201, json: view(assembly) };
  };

  const shipmentView = () => ({
    sales_order_id: assemblyOrderId,
    lines: [
      {
        line_id: assemblyLineId,
        sku: machine.sku,
        product_revision: 'A',
        ordered: ea(ordered),
        shipped: ea(shipped),
        ready: ea(ready.length),
        outstanding: ea(ordered - shipped - ready.length),
        serial_numbered: true,
        serial_numbers: [...ready],
      },
    ],
    shipments,
  });

  const ship = (body) => {
    const repeated = shipments.find(
      (item) => item.shipment_id === body?.command_id,
    );
    if (repeated) return { status: 200, json: repeated };
    const [line] = body?.lines ?? [];
    const count = Number(line?.quantity?.value);
    if (
      body?.lines?.length !== 1 ||
      line.line_id !== assemblyLineId ||
      !Number.isInteger(count) ||
      count < 1
    )
      return problem(400, 'invalid_command', 'Check the lines');
    if (count > ready.length)
      return problem(422, 'over_shipment', 'More than is ready');
    const serials = (line.serial_numbers ?? []).map((value) =>
      String(value).trim(),
    );
    if (serials.length !== count || new Set(serials).size !== count)
      return problem(
        422,
        'invalid_command',
        'Enter one serial number per unit',
      );
    if (!serials.every((value) => ready.includes(value)))
      return problem(
        409,
        'serial_unknown',
        `Serial number ${serials.find((value) => !ready.includes(value))} is not ready for this line`,
      );
    for (const value of serials) ready.splice(ready.indexOf(value), 1);
    shipped += count;
    const shipment = {
      shipment_id: body.command_id,
      sales_order_id: assemblyOrderId,
      delivery_note_number: `DN-${String(41 + shipments.length).padStart(8, '0')}`,
      shipped_at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      shipped_by: actor,
      ...(actorName ? { shipped_by_name: actorName } : {}),
      lines: [
        {
          line_id: assemblyLineId,
          sku: machine.sku,
          product_revision: 'A',
          quantity: ea(count),
          shipped_total: ea(shipped),
          ordered: ea(ordered),
          serials: serials.map((serial_number) => ({ serial_number })),
        },
      ],
    };
    shipments.push(shipment);
    const fulfillment = order.fulfillment;
    fulfillment.lines[0] = {
      ...fulfillment.lines[0],
      shipped: ea(shipped),
      open: ea(ordered - shipped),
    };
    fulfillment.status = shipped === ordered ? 'shipped' : 'partly_shipped';
    fulfillment.shipments.push({
      shipment_id: shipment.shipment_id,
      delivery_note_number: shipment.delivery_note_number,
      shipped_at: shipment.shipped_at,
      lines: shipment.lines.map(({ ordered: _ordered, ...rest }) => rest),
    });
    return { status: 201, json: shipment };
  };

  // What is missing for the order: the machine is built, its components
  // are bought (procurement 1.25.0).
  const availability = () => {
    const parts = [
      {
        sku: machine.sku,
        product_revision: 'A',
        line_ids: [assemblyLineId],
        needed: ea(ordered - shipped),
        in_stock: ea(ready.length),
        available: ea(0),
        reserved: ea(ready.length),
        in_assembly: ea(building()),
        drafted: ea(0),
        ordered: ea(0),
        missing: ea(Math.max(0, ordered - shipped - ready.length - building())),
      },
    ];
    components.forEach((part, index) => {
      const needed = assemblies.reduce(
        (sum, a) => sum + part.per * (a.quantity - a.completed),
        0,
      );
      if (!needed) return;
      const reserved = assemblies.reduce(
        (sum, a) => sum + a.reserved.get(part.sku),
        0,
      );
      parts.push({
        sku: part.sku,
        product_revision: null,
        line_ids: [id(28600 + index)],
        needed: ea(needed),
        in_stock: ea(free.get(part.sku) + reserved),
        available: ea(free.get(part.sku)),
        reserved: ea(reserved),
        in_assembly: ea(0),
        drafted: ea(0),
        ordered: ea(0),
        missing: ea(needed - reserved),
      });
    });
    return {
      sales_order_id: assemblyOrderId,
      order_state: 'active',
      blocked: false,
      parts,
    };
  };

  const list = (query) => {
    const number = query.get('number');
    const wanted = number
      ? `AO-${number.replace(/^(?:AO-|#)/i, '').padStart(8, '0')}`
      : null;
    const items = assemblies
      .map(view)
      .filter(
        (item) =>
          (!query.get('sales_order_id') ||
            item.sales_order_id === query.get('sales_order_id')) &&
          (!wanted || item.assembly_order_number === wanted) &&
          (!query.get('state') || item.state === query.get('state')),
      );
    return { status: 200, json: { items, next_after: null } };
  };

  /** One request of this scenario, or null when it is not one. */
  const handle = (method, path, query, body) => {
    if (path === ordersPath)
      return method === 'POST' ? create(body) : list(query);
    const one = orderPath.exec(path);
    if (one && method === 'GET') {
      const found = assemblies.find((a) => a.id === one[1]);
      return found
        ? { status: 200, json: view(found) }
        : problem(404, 'not_found', 'No such assembly order');
    }
    const completion = completionPath.exec(path);
    if (completion && method === 'POST') {
      const found = assemblies.find((a) => a.id === completion[1]);
      return found
        ? complete(found, body)
        : problem(404, 'not_found', 'No such assembly order');
    }
    const held = stockPath.exec(path);
    if (held && method === 'GET') {
      const found = assemblies.find((a) => a.id === held[1]);
      return found
        ? { status: 200, json: stock(found) }
        : { status: 404, json: {} };
    }
    if (path === shipmentsPath)
      return method === 'POST'
        ? ship(body)
        : { status: 200, json: shipmentView() };
    if (path === availabilityPath) return { status: 200, json: availability() };
    if (path === '/v1/procurement/order-purchase-orders')
      return { status: 200, json: { items: [], next_cursor: null } };
    if (path === '/v1/manufacturing/assemblable-articles')
      return {
        status: 200,
        json: {
          items: [...new Set((query.get('skus') ?? '').split(','))]
            .filter(Boolean)
            .map((sku) => ({ sku, assemblable: sku === bom.sku })),
        },
      };
    return null;
  };

  return { entry, handle, receive };
}
