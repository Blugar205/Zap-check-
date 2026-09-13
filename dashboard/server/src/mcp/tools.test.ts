import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { localTools, localToolsByName, toolDefinitions } from './tools.js';

/**
 * The ask loop's local half. The Claude round trip needs a key, but every tool
 * Claude can call is exercised here against the seeded snapshot, so a broken
 * filter or shape shows up in CI rather than in an answer.
 */

describe('tool definitions', () => {
  it('exposes strict, closed schemas', () => {
    for (const tool of toolDefinitions()) {
      assert.ok(tool.name.length > 0, 'tool needs a name');
      assert.ok(tool.description.length > 40, `${tool.name} needs a usable description`);
      assert.equal(tool.input_schema.type, 'object');
      assert.equal(tool.input_schema.additionalProperties, false, `${tool.name} must reject unknown args`);
    }
  });

  it('has a unique name per tool', () => {
    const names = localTools.map((t) => t.name);
    assert.equal(new Set(names).size, names.length);
    assert.equal(localToolsByName.size, names.length);
  });
});

async function run(name: string, input: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const tool = localToolsByName.get(name);
  assert.ok(tool, `missing tool ${name}`);
  return (await tool.run(input)) as Record<string, unknown>;
}

describe('erp_kpis', () => {
  it('returns kpis, aging and stage load with the data source named', async () => {
    const result = await run('erp_kpis');
    assert.equal(result['business'], 'all');
    assert.ok(['live', 'demo'].includes(result['data_source'] as string));
    assert.ok(result['kpis']);
    assert.ok(Array.isArray(result['ar_aging']));
    assert.ok(Array.isArray(result['stage_load']));
  });

  it('scopes to a single business', async () => {
    const result = await run('erp_kpis', { business: 'presto-embroidery' });
    assert.equal(result['business'], 'presto-embroidery');
  });

  it('falls back to "all" for an unknown business instead of returning nothing', async () => {
    assert.equal((await run('erp_kpis', { business: 'not-a-business' }))['business'], 'all');
  });
});

describe('erp_list_orders', () => {
  it('defaults to live work only', async () => {
    const result = await run('erp_list_orders', { limit: 60 });
    const orders = result['orders'] as { status: string }[];
    assert.ok(orders.length > 0);
    for (const order of orders) {
      assert.ok(['open', 'in_production', 'ready', 'on_hold'].includes(order.status), `unexpected status ${order.status}`);
    }
  });

  it('late_only returns only orders with days_late above zero', async () => {
    const result = await run('erp_list_orders', { late_only: true, limit: 60 });
    for (const order of result['orders'] as { days_late: number }[]) {
      assert.ok(order.days_late > 0);
    }
  });

  it('honours an explicit status filter over the live default', async () => {
    const result = await run('erp_list_orders', { status: ['closed'], limit: 10 });
    for (const order of result['orders'] as { status: string }[]) {
      assert.equal(order.status, 'closed');
    }
  });

  it('caps the row count', async () => {
    const result = await run('erp_list_orders', { limit: 5000 });
    assert.ok((result['orders'] as unknown[]).length <= 60);
  });

  it('filters by customer substring, case-insensitively', async () => {
    const all = (await run('erp_list_orders', { status: ['closed', 'shipped'], limit: 60 })) as {
      orders: { customer: string }[];
    };
    const target = all.orders[0]?.customer;
    assert.ok(target);
    const needle = target.slice(0, 6).toUpperCase();
    const filtered = await run('erp_list_orders', {
      status: ['closed', 'shipped'],
      customer_contains: needle,
      limit: 60,
    });
    const rows = filtered['orders'] as { customer: string }[];
    assert.ok(rows.length > 0);
    for (const row of rows) {
      assert.ok(row.customer.toLowerCase().includes(needle.toLowerCase()));
    }
  });
});

describe('erp_list_inventory', () => {
  it('below_reorder_only returns only shortfalls, with the gap computed', async () => {
    const result = await run('erp_list_inventory', { below_reorder_only: true, limit: 60 });
    const items = result['items'] as { available: number; reorder_point: number; short_by: number }[];
    for (const item of items) {
      assert.ok(item.available <= item.reorder_point);
      assert.equal(item.short_by, Math.max(0, item.reorder_point - item.available));
    }
  });
});

describe('erp_list_invoices', () => {
  it('returns only open balances and totals them', async () => {
    const result = await run('erp_list_invoices', { limit: 60 });
    const invoices = result['invoices'] as { open_balance: number }[];
    for (const invoice of invoices) {
      assert.ok(invoice.open_balance > 0);
    }
    assert.ok((result['total_open_balance'] as number) > 0);
  });

  it('overdue_only excludes anything not yet past due', async () => {
    const result = await run('erp_list_invoices', { overdue_only: true, limit: 60 });
    for (const invoice of result['invoices'] as { days_overdue: number }[]) {
      assert.ok(invoice.days_overdue > 0);
    }
  });

  it('respects min_balance', async () => {
    const result = await run('erp_list_invoices', { min_balance: 5000, limit: 60 });
    for (const invoice of result['invoices'] as { open_balance: number }[]) {
      assert.ok(invoice.open_balance >= 5000);
    }
  });
});

describe('erp_list_work_orders', () => {
  it('returns work orders with stage load alongside', async () => {
    const result = await run('erp_list_work_orders', { limit: 20 });
    assert.ok(Array.isArray(result['work_orders']));
    assert.ok(Array.isArray(result['stage_load']));
  });

  it('filters by stage substring', async () => {
    const all = (await run('erp_list_work_orders', { limit: 60 })) as { work_orders: { stage: string }[] };
    const stage = all.work_orders[0]?.stage;
    assert.ok(stage);
    const filtered = await run('erp_list_work_orders', { stage_contains: stage.toLowerCase(), limit: 60 });
    for (const wo of filtered['work_orders'] as { stage: string }[]) {
      assert.ok(wo.stage.toLowerCase().includes(stage.toLowerCase()));
    }
  });
});

describe('erp_stock_shortfall_report', () => {
  it('prices out the replenishment', async () => {
    const result = await run('erp_stock_shortfall_report');
    const items = result['items'] as { short_by: number; extended_cost: number }[];
    assert.ok(items.length > 0);
    assert.ok((result['total_to_replenish'] as number) >= 0);
    for (const item of items) {
      assert.ok(item.extended_cost >= 0);
    }
  });
});

describe('list_businesses', () => {
  it('names each business and the systems attached to it', async () => {
    const result = await run('list_businesses');
    const businesses = result['businesses'] as { id: string; domain: string; systems: string[] }[];
    assert.ok(businesses.length >= 1);
    for (const business of businesses) {
      assert.ok(business.domain.includes('.'));
      assert.ok(business.systems.includes('erp'));
    }
  });
});
