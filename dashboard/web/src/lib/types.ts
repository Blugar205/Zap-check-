export interface Business {
  id: string;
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
  business: string;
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
  business: string;
  name: string;
  onHand: number;
  committed: number;
  reorderPoint: number;
  unitCost: number;
  location: string | null;
  leadTimeDays: number | null;
}

export interface Invoice {
  id: string;
  business: string;
  customer: string;
  amount: number;
  balance: number;
  issuedAt: string;
  dueAt: string | null;
  status: 'open' | 'partial' | 'paid' | 'void';
}

export interface WorkOrder {
  id: string;
  business: string;
  orderId: string | null;
  description: string;
  stage: string;
  qty: number;
  dueAt: string | null;
  assignee: string | null;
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

export interface Diagnostics {
  source: 'live' | 'demo';
  latencyMs: number;
  fetchedAt: string;
  errors: { resource: string; message: string }[];
}

export interface Overview {
  business: string;
  kpis: Kpis;
  arAging: { label: string; amount: number; count: number }[];
  stageLoad: { stage: string; jobs: number; units: number }[];
  revenueByDay: { date: string; amount: number }[];
  lateOrders: SalesOrder[];
  atRiskStock: InventoryItem[];
  topOverdueInvoices: Invoice[];
  diagnostics: Diagnostics;
}

export interface SystemStatus {
  id: string;
  label: string;
  kind: 'erp-rest' | 'mcp';
  description: string;
  configured: boolean;
  source: 'live' | 'demo';
  businesses: string[] | null;
  latencyMs: number | null;
  detail: string;
  goodFor?: string;
}

export interface SystemsResponse {
  systems: SystemStatus[];
  ask: { enabled: boolean; model: string; liveMcpServers: string[] };
}

export interface WorkOrdersResponse {
  business: string;
  workOrders: WorkOrder[];
  stageLoad: { stage: string; jobs: number; units: number }[];
  diagnostics: Diagnostics;
}

export type AskEvent =
  | { type: 'meta'; model: string; systems: string[]; mcpServers: string[] }
  | { type: 'status'; message: string }
  | { type: 'text'; text: string }
  | { type: 'tool_call'; system: string; tool: string; input: unknown }
  | { type: 'tool_result'; system: string; tool: string; ok: boolean; preview: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number; iterations: number }
  | { type: 'done' }
  | { type: 'error'; message: string };
