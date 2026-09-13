import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ErpSnapshot, Invoice, SalesOrder } from '../types.js';
import { computeArAging, computeKpis, isBelowReorder, isLate, scopeSnapshot } from './metrics.js';

const NOW = Date.parse('2026-09-13T12:00:00.000Z');
const day = (offset: number): string => new Date(NOW + offset * 86_400_000).toISOString();

function order(overrides: Partial<SalesOrder>): SalesOrder {
  return {
    id: 'SO-1',
    business: 'steel-city-tap',
    customer: 'Test Co.',
    status: 'open',
    total: 1000,
    currency: 'USD',
    orderedAt: day(-10),
    promisedAt: day(5),
    shippedAt: null,
    stage: null,
    itemCount: 1,
    rush: false,
    ...overrides,
  };
}

function invoice(overrides: Partial<Invoice>): Invoice {
  return {
    id: 'INV-1',
    business: 'steel-city-tap',
    customer: 'Test Co.',
    amount: 1000,
    balance: 1000,
    issuedAt: day(-40),
    dueAt: day(-10),
    status: 'open',
    ...overrides,
  };
}

function snapshot(partial: Partial<ErpSnapshot>): ErpSnapshot {
  return { orders: [], inventory: [], invoices: [], workOrders: [], ...partial };
}

describe('isLate', () => {
  it('is late only while the order is still live', () => {
    assert.equal(isLate(order({ promisedAt: day(-2) }), NOW), true);
    assert.equal(isLate(order({ promisedAt: day(2) }), NOW), false);
    // Shipped and closed orders are history, never "late" on the board.
    assert.equal(isLate(order({ promisedAt: day(-2), status: 'shipped', shippedAt: day(-1) }), NOW), false);
    assert.equal(isLate(order({ promisedAt: day(-2), status: 'closed' }), NOW), false);
  });

  it('is not late without a promise date', () => {
    assert.equal(isLate(order({ promisedAt: null }), NOW), false);
  });
});

describe('computeKpis', () => {
  it('recognizes revenue on the ship date, not the order date', () => {
    const kpis = computeKpis(
      snapshot({
        orders: [
          // Ordered in August, shipped in September — September revenue.
          order({ status: 'closed', orderedAt: day(-40), shippedAt: day(-3), total: 500 }),
          // Shipped 40 days ago: inside the prior-month comparison window.
          order({ id: 'SO-2', status: 'closed', orderedAt: day(-50), shippedAt: day(-40), total: 300 }),
          // Never shipped: pipeline, not revenue.
          order({ id: 'SO-3', status: 'in_production', total: 9000 }),
        ],
      }),
      NOW,
    );

    assert.equal(kpis.revenueMtd, 500);
    assert.equal(kpis.revenuePriorPeriod, 300);
    assert.equal(kpis.openOrderCount, 1);
    assert.equal(kpis.openOrderValue, 9000);
  });

  it('computes the on-time rate from shipped orders only', () => {
    const kpis = computeKpis(
      snapshot({
        orders: [
          order({ status: 'closed', promisedAt: day(-10), shippedAt: day(-11) }),
          order({ id: 'SO-2', status: 'closed', promisedAt: day(-10), shippedAt: day(-8) }),
          order({ id: 'SO-3', status: 'in_production' }),
        ],
      }),
      NOW,
    );
    assert.equal(kpis.onTimeRate, 50);
  });

  it('reports a null on-time rate rather than a fake 0% with no shipments', () => {
    assert.equal(computeKpis(snapshot({ orders: [order({})] }), NOW).onTimeRate, null);
  });

  it('excludes paid and void invoices from AR', () => {
    const kpis = computeKpis(
      snapshot({
        invoices: [
          invoice({ balance: 400 }),
          invoice({ id: 'INV-2', status: 'paid', balance: 0 }),
          invoice({ id: 'INV-3', status: 'void', balance: 900 }),
          invoice({ id: 'INV-4', balance: 100, dueAt: day(-75) }),
        ],
      }),
      NOW,
    );
    assert.equal(kpis.arOutstanding, 500);
    assert.equal(kpis.arOverdue, 500);
    assert.equal(kpis.arOver60, 100);
  });
});

describe('computeArAging', () => {
  it('buckets by days past due and skips settled invoices', () => {
    const buckets = computeArAging(
      snapshot({
        invoices: [
          invoice({ dueAt: day(10), balance: 100 }),
          invoice({ id: 'INV-2', dueAt: day(-15), balance: 200 }),
          invoice({ id: 'INV-3', dueAt: day(-45), balance: 300 }),
          invoice({ id: 'INV-4', dueAt: day(-120), balance: 400 }),
          invoice({ id: 'INV-5', dueAt: day(-120), balance: 0, status: 'paid' }),
        ],
      }),
      NOW,
    );
    const byLabel = Object.fromEntries(buckets.map((b) => [b.label, b.amount]));
    assert.equal(byLabel['Current'], 100);
    assert.equal(byLabel['1–30'], 200);
    assert.equal(byLabel['31–60'], 300);
    assert.equal(byLabel['90+'], 400);
    assert.equal(buckets.reduce((t, b) => t + b.count, 0), 4);
  });
});

describe('isBelowReorder', () => {
  it('measures availability, not raw on-hand', () => {
    // 20 on hand looks fine until you subtract 15 already committed to jobs.
    assert.equal(isBelowReorder({ onHand: 20, committed: 15, reorderPoint: 10 } as never), true);
    assert.equal(isBelowReorder({ onHand: 20, committed: 2, reorderPoint: 10 } as never), false);
  });
});

describe('scopeSnapshot', () => {
  it('filters every collection to one business and passes "all" through', () => {
    const data = snapshot({
      orders: [order({ business: 'steel-city-tap' }), order({ id: 'SO-2', business: 'classic-printing' })],
      invoices: [invoice({ business: 'classic-printing' })],
    });
    assert.equal(scopeSnapshot(data, 'classic-printing').orders.length, 1);
    assert.equal(scopeSnapshot(data, 'classic-printing').invoices.length, 1);
    assert.equal(scopeSnapshot(data, 'steel-city-tap').invoices.length, 0);
    assert.equal(scopeSnapshot(data, 'all').orders.length, 2);
  });
});
