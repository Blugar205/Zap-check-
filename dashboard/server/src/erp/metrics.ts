import type {
  ArAgingBucket,
  BusinessId,
  ErpSnapshot,
  InventoryItem,
  Invoice,
  Kpis,
  SalesOrder,
  StageLoad,
  WorkOrder,
} from '../types.js';

const DAY_MS = 86_400_000;

/** Orders still consuming capacity — what "open" means on the shop floor. */
export const LIVE_ORDER_STATUSES: SalesOrder['status'][] = ['open', 'in_production', 'ready', 'on_hold'];

export function scopeSnapshot(snapshot: ErpSnapshot, business: BusinessId | 'all'): ErpSnapshot {
  if (business === 'all') return snapshot;
  return {
    orders: snapshot.orders.filter((o) => o.business === business),
    inventory: snapshot.inventory.filter((i) => i.business === business),
    invoices: snapshot.invoices.filter((i) => i.business === business),
    workOrders: snapshot.workOrders.filter((w) => w.business === business),
  };
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isLate(order: SalesOrder, now = Date.now()): boolean {
  if (!order.promisedAt) return false;
  if (!LIVE_ORDER_STATUSES.includes(order.status)) return false;
  return new Date(order.promisedAt).getTime() < now;
}

function daysLate(order: SalesOrder, now = Date.now()): number {
  if (!order.promisedAt) return 0;
  return Math.floor((now - new Date(order.promisedAt).getTime()) / DAY_MS);
}

export function isBelowReorder(item: InventoryItem): boolean {
  return item.onHand - item.committed <= item.reorderPoint;
}

function openBalance(invoice: Invoice): number {
  return invoice.status === 'void' || invoice.status === 'paid' ? 0 : invoice.balance;
}

function daysOverdue(invoice: Invoice, now = Date.now()): number {
  if (!invoice.dueAt) return 0;
  return Math.floor((now - new Date(invoice.dueAt).getTime()) / DAY_MS);
}

/** Revenue is recognized on ship date; unshipped work is pipeline, not revenue. */
function recognizedAt(order: SalesOrder): number | null {
  if (!order.shippedAt) return null;
  return new Date(order.shippedAt).getTime();
}

export function computeKpis(snapshot: ErpSnapshot, now = Date.now()): Kpis {
  const monthStart = new Date(now);
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const monthStartMs = monthStart.getTime();
  const dayOfMonth = Math.max(1, Math.ceil((now - monthStartMs) / DAY_MS));

  const priorStart = new Date(monthStartMs);
  priorStart.setUTCMonth(priorStart.getUTCMonth() - 1);
  const priorStartMs = priorStart.getTime();
  // Compare like for like: same number of elapsed days last month.
  const priorCutoff = priorStartMs + dayOfMonth * DAY_MS;

  let revenueMtd = 0;
  let revenuePriorPeriod = 0;
  for (const order of snapshot.orders) {
    const ts = recognizedAt(order);
    if (ts === null) continue;
    if (ts >= monthStartMs) revenueMtd += order.total;
    else if (ts >= priorStartMs && ts < priorCutoff) revenuePriorPeriod += order.total;
  }

  const live = snapshot.orders.filter((o) => LIVE_ORDER_STATUSES.includes(o.status));
  const shipped = snapshot.orders.filter((o) => o.shippedAt && o.promisedAt);
  const onTime = shipped.filter((o) => new Date(o.shippedAt!).getTime() <= new Date(o.promisedAt!).getTime());

  const atRisk = snapshot.inventory.filter(isBelowReorder);

  return {
    revenueMtd: round2(revenueMtd),
    revenuePriorPeriod: round2(revenuePriorPeriod),
    openOrderCount: live.length,
    openOrderValue: round2(sum(live.map((o) => o.total))),
    lateOrderCount: live.filter((o) => isLate(o, now)).length,
    onTimeRate: shipped.length === 0 ? null : Math.round((onTime.length / shipped.length) * 1000) / 10,
    avgOrderValue: live.length === 0 ? 0 : round2(sum(live.map((o) => o.total)) / live.length),
    arOutstanding: round2(sum(snapshot.invoices.map(openBalance))),
    arOverdue: round2(sum(snapshot.invoices.filter((i) => daysOverdue(i, now) > 0).map(openBalance))),
    arOver60: round2(sum(snapshot.invoices.filter((i) => daysOverdue(i, now) > 60).map(openBalance))),
    lowStockCount: atRisk.length,
    stockAtRiskValue: round2(sum(atRisk.map((i) => Math.max(0, i.reorderPoint - (i.onHand - i.committed)) * i.unitCost))),
    wipUnits: sum(snapshot.workOrders.map((w) => w.qty)),
    wipJobs: snapshot.workOrders.length,
  };
}

const AGING_BUCKETS: { label: string; min: number; max: number }[] = [
  { label: 'Current', min: -Infinity, max: 0 },
  { label: '1–30', min: 1, max: 30 },
  { label: '31–60', min: 31, max: 60 },
  { label: '61–90', min: 61, max: 90 },
  { label: '90+', min: 91, max: Infinity },
];

export function computeArAging(snapshot: ErpSnapshot, now = Date.now()): ArAgingBucket[] {
  return AGING_BUCKETS.map((bucket) => {
    const matching = snapshot.invoices.filter((invoice) => {
      if (openBalance(invoice) <= 0) return false;
      const over = daysOverdue(invoice, now);
      return over >= bucket.min && over <= bucket.max;
    });
    return {
      label: bucket.label,
      amount: round2(sum(matching.map(openBalance))),
      count: matching.length,
    };
  });
}

export function computeStageLoad(snapshot: ErpSnapshot): StageLoad[] {
  const byStage = new Map<string, StageLoad>();
  for (const wo of snapshot.workOrders) {
    const entry = byStage.get(wo.stage) ?? { stage: wo.stage, jobs: 0, units: 0 };
    entry.jobs += 1;
    entry.units += wo.qty;
    byStage.set(wo.stage, entry);
  }
  return [...byStage.values()].sort((a, b) => b.units - a.units);
}

export function computeRevenueByDay(snapshot: ErpSnapshot, days = 30, now = Date.now()): { date: string; amount: number }[] {
  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now - i * DAY_MS);
    buckets.set(d.toISOString().slice(0, 10), 0);
  }
  for (const order of snapshot.orders) {
    const ts = recognizedAt(order);
    if (ts === null) continue;
    const key = new Date(ts).toISOString().slice(0, 10);
    if (buckets.has(key)) buckets.set(key, round2(buckets.get(key)! + order.total));
  }
  return [...buckets.entries()].map(([date, amount]) => ({ date, amount }));
}

export function lateOrders(snapshot: ErpSnapshot, limit = 12, now = Date.now()): SalesOrder[] {
  return snapshot.orders
    .filter((o) => isLate(o, now))
    .sort((a, b) => daysLate(b, now) - daysLate(a, now))
    .slice(0, limit);
}

export function atRiskStock(snapshot: ErpSnapshot, limit = 12): InventoryItem[] {
  return snapshot.inventory
    .filter(isBelowReorder)
    .sort((a, b) => a.onHand - a.committed - a.reorderPoint - (b.onHand - b.committed - b.reorderPoint))
    .slice(0, limit);
}

export function topOverdueInvoices(snapshot: ErpSnapshot, limit = 10, now = Date.now()): Invoice[] {
  return snapshot.invoices
    .filter((i) => openBalance(i) > 0 && daysOverdue(i, now) > 0)
    .sort((a, b) => openBalance(b) - openBalance(a))
    .slice(0, limit);
}

export function activeWorkOrders(snapshot: ErpSnapshot, limit = 40): WorkOrder[] {
  return snapshot.workOrders
    .slice()
    .sort((a, b) => {
      const at = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
      const bt = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
      return at - bt;
    })
    .slice(0, limit);
}

export { daysLate, daysOverdue, openBalance };
