import { businessIds, config } from '../config.js';
import { getErpSnapshot } from '../erp/client.js';
import {
  atRiskStock,
  computeArAging,
  computeKpis,
  computeStageLoad,
  daysLate,
  daysOverdue,
  isBelowReorder,
  isLate,
  LIVE_ORDER_STATUSES,
  openBalance,
  scopeSnapshot,
} from '../erp/metrics.js';
import type { BusinessId } from '../types.js';

/**
 * The ERP has no MCP server, so the ask loop reaches it the same way the
 * dashboard does: typed REST calls behind hand-written tools. Everything else
 * (Shopify, QuickBooks, HubSpot, monday, shipping) arrives through the MCP
 * connector, where the server owns its own tool surface.
 *
 * These tools are deliberately read-only. Nothing here can write to the ERP.
 */

export interface LocalTool {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
    additionalProperties: false;
  };
  run: (input: Record<string, unknown>) => Promise<unknown>;
}

const MAX_ROWS = 60;

function asBusiness(input: Record<string, unknown>): BusinessId | 'all' {
  const raw = typeof input['business'] === 'string' ? input['business'] : 'all';
  if (raw === 'all') return 'all';
  return businessIds().includes(raw) ? raw : 'all';
}

function asLimit(input: Record<string, unknown>, fallback = 25): number {
  const raw = Number(input['limit']);
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(MAX_ROWS, Math.max(1, Math.floor(raw)));
}

function asFlag(input: Record<string, unknown>, key: string): boolean {
  return input[key] === true || input[key] === 'true';
}

function asText(input: Record<string, unknown>, key: string): string | null {
  const raw = input[key];
  return typeof raw === 'string' && raw.trim() ? raw.trim().toLowerCase() : null;
}

function day(iso: string | null): string | null {
  return iso ? iso.slice(0, 10) : null;
}

const businessEnum = {
  type: 'string',
  enum: ['all', ...businessIds()],
  description: 'Which business to scope to. "all" combines every business.',
};

const limitProp = { type: 'integer', minimum: 1, maximum: MAX_ROWS, description: `Max rows to return (default 25, cap ${MAX_ROWS}).` };

export const localTools: LocalTool[] = [
  {
    name: 'erp_kpis',
    description:
      'Headline ERP numbers for a business: month-to-date revenue vs. the same days last month, open order count and value, orders past their promise date, on-time ship rate, AR outstanding/overdue/60+, SKUs at or below reorder point, and production WIP. Start here for any "how are we doing" question.',
    input_schema: {
      type: 'object',
      properties: { business: businessEnum },
      additionalProperties: false,
    },
    run: async (input) => {
      const { snapshot, diagnostics } = await getErpSnapshot();
      const business = asBusiness(input);
      const scoped = scopeSnapshot(snapshot, business);
      return {
        business,
        data_source: diagnostics.source,
        kpis: computeKpis(scoped),
        ar_aging: computeArAging(scoped),
        stage_load: computeStageLoad(scoped),
      };
    },
  },
  {
    name: 'erp_list_orders',
    description:
      'Sales orders from the ERP. Filter by business, status, whether they are past the promise date, rush flag, or customer name. Use late_only:true for "what is behind schedule".',
    input_schema: {
      type: 'object',
      properties: {
        business: businessEnum,
        status: {
          type: 'array',
          items: { type: 'string', enum: ['quote', 'open', 'in_production', 'ready', 'shipped', 'closed', 'on_hold', 'cancelled'] },
          description: 'Normalized statuses to include. Omit for all live work (open, in production, ready, on hold).',
        },
        late_only: { type: 'boolean', description: 'Only orders still live and past their promise date.' },
        rush_only: { type: 'boolean', description: 'Only orders flagged rush.' },
        customer_contains: { type: 'string', description: 'Case-insensitive substring match on customer name.' },
        min_total: { type: 'number', description: 'Only orders at or above this dollar total.' },
        limit: limitProp,
      },
      additionalProperties: false,
    },
    run: async (input) => {
      const { snapshot, diagnostics } = await getErpSnapshot();
      const business = asBusiness(input);
      let rows = scopeSnapshot(snapshot, business).orders;

      const statuses = Array.isArray(input['status']) ? (input['status'] as string[]) : null;
      const lateOnly = asFlag(input, 'late_only');
      if (statuses && statuses.length > 0) rows = rows.filter((o) => statuses.includes(o.status));
      else if (!lateOnly) rows = rows.filter((o) => LIVE_ORDER_STATUSES.includes(o.status));
      // isLate() already implies a live status, so it stands alone.
      if (lateOnly) rows = rows.filter((o) => isLate(o));
      if (asFlag(input, 'rush_only')) rows = rows.filter((o) => o.rush);

      const needle = asText(input, 'customer_contains');
      if (needle) rows = rows.filter((o) => o.customer.toLowerCase().includes(needle));

      const minTotal = Number(input['min_total']);
      if (Number.isFinite(minTotal)) rows = rows.filter((o) => o.total >= minTotal);

      const limit = asLimit(input);
      const sorted = rows.sort((a, b) => daysLate(b) - daysLate(a) || b.total - a.total);

      return {
        business,
        data_source: diagnostics.source,
        matched: rows.length,
        returned: Math.min(limit, sorted.length),
        orders: sorted.slice(0, limit).map((o) => ({
          id: o.id,
          business: o.business,
          customer: o.customer,
          status: o.status,
          stage: o.stage,
          total: o.total,
          ordered: day(o.orderedAt),
          promised: day(o.promisedAt),
          shipped: day(o.shippedAt),
          days_late: isLate(o) ? daysLate(o) : 0,
          rush: o.rush,
        })),
      };
    },
  },
  {
    name: 'erp_list_inventory',
    description:
      'Inventory positions from the ERP with available-to-promise (on hand minus committed) and reorder point. Use below_reorder_only:true for "what do we need to order".',
    input_schema: {
      type: 'object',
      properties: {
        business: businessEnum,
        below_reorder_only: { type: 'boolean', description: 'Only SKUs whose available quantity is at or below the reorder point.' },
        search: { type: 'string', description: 'Case-insensitive substring match on SKU or item name.' },
        limit: limitProp,
      },
      additionalProperties: false,
    },
    run: async (input) => {
      const { snapshot, diagnostics } = await getErpSnapshot();
      const business = asBusiness(input);
      let rows = scopeSnapshot(snapshot, business).inventory;

      if (asFlag(input, 'below_reorder_only')) rows = rows.filter(isBelowReorder);
      const needle = asText(input, 'search');
      if (needle) rows = rows.filter((i) => i.sku.toLowerCase().includes(needle) || i.name.toLowerCase().includes(needle));

      const limit = asLimit(input);
      const sorted = rows.sort((a, b) => a.onHand - a.committed - a.reorderPoint - (b.onHand - b.committed - b.reorderPoint));

      return {
        business,
        data_source: diagnostics.source,
        matched: rows.length,
        items: sorted.slice(0, limit).map((i) => ({
          sku: i.sku,
          business: i.business,
          name: i.name,
          on_hand: i.onHand,
          committed: i.committed,
          available: i.onHand - i.committed,
          reorder_point: i.reorderPoint,
          short_by: Math.max(0, i.reorderPoint - (i.onHand - i.committed)),
          unit_cost: i.unitCost,
          lead_time_days: i.leadTimeDays,
          location: i.location,
        })),
      };
    },
  },
  {
    name: 'erp_list_invoices',
    description:
      'Accounts receivable from the ERP: open balances, due dates and days overdue. Use overdue_only:true for collections questions.',
    input_schema: {
      type: 'object',
      properties: {
        business: businessEnum,
        overdue_only: { type: 'boolean', description: 'Only invoices with an open balance past the due date.' },
        min_balance: { type: 'number', description: 'Only invoices with an open balance at or above this amount.' },
        customer_contains: { type: 'string', description: 'Case-insensitive substring match on customer name.' },
        limit: limitProp,
      },
      additionalProperties: false,
    },
    run: async (input) => {
      const { snapshot, diagnostics } = await getErpSnapshot();
      const business = asBusiness(input);
      let rows = scopeSnapshot(snapshot, business).invoices.filter((i) => openBalance(i) > 0);

      if (asFlag(input, 'overdue_only')) rows = rows.filter((i) => daysOverdue(i) > 0);
      const minBalance = Number(input['min_balance']);
      if (Number.isFinite(minBalance)) rows = rows.filter((i) => openBalance(i) >= minBalance);
      const needle = asText(input, 'customer_contains');
      if (needle) rows = rows.filter((i) => i.customer.toLowerCase().includes(needle));

      const limit = asLimit(input);
      const sorted = rows.sort((a, b) => openBalance(b) - openBalance(a));

      return {
        business,
        data_source: diagnostics.source,
        matched: rows.length,
        total_open_balance: Math.round(rows.reduce((t, i) => t + openBalance(i), 0) * 100) / 100,
        invoices: sorted.slice(0, limit).map((i) => ({
          id: i.id,
          business: i.business,
          customer: i.customer,
          amount: i.amount,
          open_balance: openBalance(i),
          issued: day(i.issuedAt),
          due: day(i.dueAt),
          days_overdue: Math.max(0, daysOverdue(i)),
          status: i.status,
        })),
      };
    },
  },
  {
    name: 'erp_list_work_orders',
    description:
      'Production work orders from the ERP with stage, quantity, due date and who owns it. Use this for shop-floor and capacity questions.',
    input_schema: {
      type: 'object',
      properties: {
        business: businessEnum,
        stage_contains: { type: 'string', description: 'Case-insensitive substring match on the production stage.' },
        due_within_days: { type: 'integer', description: 'Only work orders due within this many days (negative due dates always included).' },
        limit: limitProp,
      },
      additionalProperties: false,
    },
    run: async (input) => {
      const { snapshot, diagnostics } = await getErpSnapshot();
      const business = asBusiness(input);
      let rows = scopeSnapshot(snapshot, business).workOrders;

      const needle = asText(input, 'stage_contains');
      if (needle) rows = rows.filter((w) => w.stage.toLowerCase().includes(needle));

      const within = Number(input['due_within_days']);
      if (Number.isFinite(within)) {
        const cutoff = Date.now() + within * 86_400_000;
        rows = rows.filter((w) => w.dueAt !== null && new Date(w.dueAt).getTime() <= cutoff);
      }

      const limit = asLimit(input);
      const sorted = rows.sort((a, b) => {
        const at = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
        const bt = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
        return at - bt;
      });

      return {
        business,
        data_source: diagnostics.source,
        matched: rows.length,
        stage_load: computeStageLoad({ ...snapshot, workOrders: rows }),
        work_orders: sorted.slice(0, limit).map((w) => ({
          id: w.id,
          business: w.business,
          order_id: w.orderId,
          description: w.description,
          stage: w.stage,
          qty: w.qty,
          due: day(w.dueAt),
          assignee: w.assignee,
        })),
      };
    },
  },
  {
    name: 'erp_stock_shortfall_report',
    description:
      'Purchasing shortlist: every SKU at or below reorder point with the quantity short, extended cost to close the gap and supplier lead time, sorted by urgency.',
    input_schema: {
      type: 'object',
      properties: { business: businessEnum },
      additionalProperties: false,
    },
    run: async (input) => {
      const { snapshot, diagnostics } = await getErpSnapshot();
      const business = asBusiness(input);
      const scoped = scopeSnapshot(snapshot, business);
      const rows = atRiskStock(scoped, MAX_ROWS);
      return {
        business,
        data_source: diagnostics.source,
        total_to_replenish: Math.round(
          rows.reduce((t, i) => t + Math.max(0, i.reorderPoint - (i.onHand - i.committed)) * i.unitCost, 0) * 100,
        ) / 100,
        items: rows.map((i) => ({
          sku: i.sku,
          business: i.business,
          name: i.name,
          available: i.onHand - i.committed,
          reorder_point: i.reorderPoint,
          short_by: Math.max(0, i.reorderPoint - (i.onHand - i.committed)),
          extended_cost: Math.round(Math.max(0, i.reorderPoint - (i.onHand - i.committed)) * i.unitCost * 100) / 100,
          lead_time_days: i.leadTimeDays,
        })),
      };
    },
  },
  {
    name: 'list_businesses',
    description: 'The businesses this dashboard covers, with their domains and which systems each one is connected to.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
    run: async () => ({
      businesses: config.businesses.map((b) => ({
        id: b.id,
        name: b.name,
        domain: b.domain,
        systems: config.systems
          .filter((s) => s.kind === 'erp-rest' || !s.businesses || s.businesses.includes(b.id))
          .map((s) => s.id),
      })),
    }),
  },
];

export const localToolsByName = new Map(localTools.map((tool) => [tool.name, tool]));

export function toolDefinitions() {
  return localTools.map(({ name, description, input_schema }) => ({ name, description, input_schema }));
}
