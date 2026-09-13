/**
 * The normalized domain model.
 *
 * Every ERP speaks a different dialect. Everything crossing into the dashboard
 * is coerced into these shapes first, so the UI and the metrics never know or
 * care which vendor is behind the API.
 */

export type BusinessId = string;

export interface Business {
  id: BusinessId;
  name: string;
  domain: string;
  accent: string;
}

export type OrderStatus =
  | 'quote'
  | 'open'
  | 'in_production'
  | 'ready'
  | 'shipped'
  | 'closed'
  | 'on_hold'
  | 'cancelled';

export interface SalesOrder {
  id: string;
  business: BusinessId;
  customer: string;
  status: OrderStatus;
  total: number;
  currency: string;
  orderedAt: string;
  promisedAt: string | null;
  shippedAt: string | null;
  stage: string | null;
  itemCount: number;
  rush: boolean;
}

export interface InventoryItem {
  sku: string;
  business: BusinessId;
  name: string;
  onHand: number;
  committed: number;
  reorderPoint: number;
  unitCost: number;
  location: string | null;
  leadTimeDays: number | null;
}

export type InvoiceStatus = 'open' | 'partial' | 'paid' | 'void';

export interface Invoice {
  id: string;
  business: BusinessId;
  customer: string;
  amount: number;
  balance: number;
  issuedAt: string;
  dueAt: string | null;
  status: InvoiceStatus;
}

export interface WorkOrder {
  id: string;
  business: BusinessId;
  orderId: string | null;
  description: string;
  stage: string;
  qty: number;
  dueAt: string | null;
  assignee: string | null;
}

export interface ErpSnapshot {
  orders: SalesOrder[];
  inventory: InventoryItem[];
  invoices: Invoice[];
  workOrders: WorkOrder[];
}

export type ErpResourceName = keyof ErpSnapshot;

/** Where a number came from. Surfaced in the UI on every panel. */
export type DataSource = 'live' | 'demo';

export interface FetchDiagnostics {
  source: DataSource;
  latencyMs: number;
  fetchedAt: string;
  /** Per-resource failures. A partial outage degrades one table, not the page. */
  errors: { resource: string; message: string }[];
}

export interface Kpis {
  revenueMtd: number;
  revenuePriorPeriod: number;
  openOrderCount: number;
  openOrderValue: number;
  lateOrderCount: number;
  onTimeRate: number | null;
  avgOrderValue: number;
  arOutstanding: number;
  arOverdue: number;
  arOver60: number;
  lowStockCount: number;
  stockAtRiskValue: number;
  wipUnits: number;
  wipJobs: number;
}

export interface ArAgingBucket {
  label: string;
  amount: number;
  count: number;
}

export interface StageLoad {
  stage: string;
  jobs: number;
  units: number;
}

export interface Overview {
  business: BusinessId | 'all';
  kpis: Kpis;
  arAging: ArAgingBucket[];
  stageLoad: StageLoad[];
  revenueByDay: { date: string; amount: number }[];
  lateOrders: SalesOrder[];
  atRiskStock: InventoryItem[];
  topOverdueInvoices: Invoice[];
  diagnostics: FetchDiagnostics;
}

export interface SystemStatus {
  id: string;
  label: string;
  kind: 'erp-rest' | 'mcp';
  description: string;
  configured: boolean;
  source: DataSource;
  businesses: BusinessId[] | null;
  /** Populated for the ERP after a real call; null for MCP (measured per query). */
  latencyMs: number | null;
  detail: string;
  goodFor?: string;
}
