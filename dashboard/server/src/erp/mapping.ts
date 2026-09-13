import type { ResourceConfig } from '../config.js';
import type {
  BusinessId,
  InventoryItem,
  Invoice,
  InvoiceStatus,
  OrderStatus,
  SalesOrder,
  WorkOrder,
} from '../types.js';

/** Read `a.b[0].c` out of an unknown payload without throwing. */
export function pick(source: unknown, path: string): unknown {
  const segments = path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(Boolean);

  let cursor: unknown = source;
  for (const segment of segments) {
    if (cursor === null || cursor === undefined) return undefined;
    if (Array.isArray(cursor)) {
      const index = Number(segment);
      cursor = Number.isInteger(index) ? cursor[index] : undefined;
      continue;
    }
    if (typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[segment];
  }
  return cursor;
}

/** First candidate path that yields something. This is what makes one config work across vendors. */
function first(source: unknown, paths: string | string[] | undefined): unknown {
  if (!paths) return undefined;
  const list = Array.isArray(paths) ? paths : [paths];
  for (const path of list) {
    const value = pick(source, path);
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function asString(value: unknown, fallback = ''): string {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'object') {
    const named = (value as Record<string, unknown>)['name'] ?? (value as Record<string, unknown>)['refName'];
    return named === undefined ? fallback : String(named);
  }
  return String(value);
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    // Tolerate "$1,234.56", "(250.00)" for credits, and "1 234,56".
    const negative = /^\(.*\)$/.test(value.trim());
    const cleaned = value.replace(/[^0-9.,-]/g, '').replace(/,(?=\d{3}\b)/g, '');
    const parsed = Number(cleaned.replace(',', '.'));
    if (Number.isFinite(parsed)) return negative ? -Math.abs(parsed) : parsed;
  }
  return fallback;
}

function asBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return /^(true|t|yes|y|1|rush|high|urgent)$/i.test(value.trim());
  return false;
}

function asIsoDate(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Order matters, and the composite statuses have to come first.
 * "Pending Fulfillment" means NOT shipped — a bare /fulfil/ rule would read it
 * as shipped and quietly drop the order out of the open-order count. Same trap
 * with "Pending Billing", which *is* shipped, just not invoiced yet.
 */
const ORDER_STATUS_RULES: [RegExp, OrderStatus][] = [
  [/cancel|void|rejected/i, 'cancelled'],
  [/hold|blocked|credit ?stop/i, 'on_hold'],
  [/pending ?(approval|fulfil|fulfill?ment|release|schedul)|awaiting ?(approval|fulfil|production|stock)|not ?(yet )?(fulfil|ship)/i, 'open'],
  [/quote|estimate|proposal|draft|rfq/i, 'quote'],
  [/partially ?(fulfil|ship|produc)|produc|manufact|press|embroid|print|wip|in ?progress|building|assembl/i, 'in_production'],
  [/ready|packed|staged|awaiting ?(pickup|pick ?up|collection)|pick ?up/i, 'ready'],
  [/pending ?billing|billed ?and ?shipped|ship|fulfil|deliver|dispatch/i, 'shipped'],
  [/clos|complet|invoiced|billed|paid ?in ?full|done|finished/i, 'closed'],
  [/pending|open|approved|new|confirmed|booked|entered/i, 'open'],
];

export function normalizeOrderStatus(raw: unknown, shippedAt: string | null): OrderStatus {
  const text = asString(raw);
  for (const [pattern, status] of ORDER_STATUS_RULES) {
    if (pattern.test(text)) return status;
  }
  return shippedAt ? 'shipped' : 'open';
}

function normalizeInvoiceStatus(raw: unknown, amount: number, balance: number): InvoiceStatus {
  const text = asString(raw);
  if (/void|cancel/i.test(text)) return 'void';
  if (/paid ?in ?full|^paid$/i.test(text) || balance <= 0.005) return 'paid';
  if (balance < amount - 0.005) return 'partial';
  return 'open';
}

export interface BusinessResolver {
  field?: string | string[];
  map?: Record<string, BusinessId>;
  fallback: BusinessId;
}

function resolveBusiness(row: unknown, resolver: BusinessResolver): BusinessId {
  const raw = asString(first(row, resolver.field)).trim();
  if (!raw) return resolver.fallback;
  const map = resolver.map ?? {};
  if (map[raw]) return map[raw]!;
  const ciKey = Object.keys(map).find((k) => k.toLowerCase() === raw.toLowerCase());
  if (ciKey) return map[ciKey]!;
  // Already one of our ids (a well-behaved ERP configured to match).
  return raw as BusinessId;
}

/** Pull the record array out of whatever envelope the ERP wrapped it in. */
export function extractList(payload: unknown, listPath: string[] | undefined): unknown[] {
  if (Array.isArray(payload)) return payload;
  for (const path of listPath ?? ['items', 'data', 'records', 'results', 'value']) {
    const candidate = pick(payload, path);
    if (Array.isArray(candidate)) return candidate;
  }
  return [];
}

type Mapper<T> = (row: unknown, map: ResourceConfig['map'], resolver: BusinessResolver, index: number) => T;

export const mapOrder: Mapper<SalesOrder> = (row, map, resolver, index) => {
  const shippedAt = asIsoDate(first(row, map['shippedAt']));
  return {
    id: asString(first(row, map['id']), `SO-${index + 1}`),
    business: resolveBusiness(row, resolver),
    customer: asString(first(row, map['customer']), 'Unknown customer'),
    status: normalizeOrderStatus(first(row, map['status']), shippedAt),
    total: asNumber(first(row, map['total'])),
    currency: asString(first(row, map['currency']), 'USD'),
    orderedAt: asIsoDate(first(row, map['orderedAt'])) ?? new Date().toISOString(),
    promisedAt: asIsoDate(first(row, map['promisedAt'])),
    shippedAt,
    stage: (() => {
      const stage = asString(first(row, map['stage']));
      return stage ? stage : null;
    })(),
    itemCount: Math.max(0, Math.round(asNumber(first(row, map['itemCount']), 1))),
    rush: asBoolean(first(row, map['rush'])),
  };
};

export const mapInventory: Mapper<InventoryItem> = (row, map, resolver, index) => ({
  sku: asString(first(row, map['sku']), `SKU-${index + 1}`),
  business: resolveBusiness(row, resolver),
  name: asString(first(row, map['name']), 'Unnamed item'),
  onHand: asNumber(first(row, map['onHand'])),
  committed: asNumber(first(row, map['committed'])),
  reorderPoint: asNumber(first(row, map['reorderPoint'])),
  unitCost: asNumber(first(row, map['unitCost'])),
  location: asString(first(row, map['location'])) || null,
  leadTimeDays: (() => {
    const raw = first(row, map['leadTimeDays']);
    return raw === undefined ? null : asNumber(raw);
  })(),
});

export const mapInvoice: Mapper<Invoice> = (row, map, resolver, index) => {
  const amount = asNumber(first(row, map['amount']));
  const balanceRaw = first(row, map['balance']);
  const balance = balanceRaw === undefined ? amount : asNumber(balanceRaw);
  return {
    id: asString(first(row, map['id']), `INV-${index + 1}`),
    business: resolveBusiness(row, resolver),
    customer: asString(first(row, map['customer']), 'Unknown customer'),
    amount,
    balance,
    issuedAt: asIsoDate(first(row, map['issuedAt'])) ?? new Date().toISOString(),
    dueAt: asIsoDate(first(row, map['dueAt'])),
    status: normalizeInvoiceStatus(first(row, map['status']), amount, balance),
  };
};

export const mapWorkOrder: Mapper<WorkOrder> = (row, map, resolver, index) => ({
  id: asString(first(row, map['id']), `WO-${index + 1}`),
  business: resolveBusiness(row, resolver),
  orderId: asString(first(row, map['orderId'])) || null,
  description: asString(first(row, map['description']), 'Work order'),
  stage: asString(first(row, map['stage']), 'Unassigned'),
  qty: Math.max(0, Math.round(asNumber(first(row, map['qty']), 1))),
  dueAt: asIsoDate(first(row, map['dueAt'])),
  assignee: asString(first(row, map['assignee'])) || null,
});
