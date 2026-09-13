import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ResourceConfig } from '../config.js';
import { extractList, mapInventory, mapInvoice, mapOrder, normalizeOrderStatus, pick, type BusinessResolver } from './mapping.js';

const resolver: BusinessResolver = {
  field: ['subsidiary', 'company'],
  map: { SCT: 'steel-city-tap', CPS: 'classic-printing', 'Presto Embroidery': 'presto-embroidery' },
  fallback: 'steel-city-tap',
};

const orderMap: ResourceConfig['map'] = {
  id: ['tranId', 'orderNumber'],
  customer: ['entity.name', 'customerName'],
  status: ['status'],
  total: ['total', 'amount'],
  orderedAt: ['tranDate'],
  promisedAt: ['shipDate'],
  shippedAt: ['actualShipDate'],
  stage: ['productionStage'],
  itemCount: ['lineCount'],
  rush: ['isRush'],
};

describe('pick', () => {
  it('walks dotted paths and array indexes', () => {
    const source = { a: { b: [{ c: 'found' }] } };
    assert.equal(pick(source, 'a.b[0].c'), 'found');
    assert.equal(pick(source, 'a.b.0.c'), 'found');
  });

  it('returns undefined instead of throwing on a missing branch', () => {
    assert.equal(pick({ a: null }, 'a.b.c'), undefined);
    assert.equal(pick(undefined, 'a'), undefined);
  });
});

describe('extractList', () => {
  it('unwraps the common envelopes', () => {
    assert.equal(extractList({ records: [1, 2] }, ['items', 'records']).length, 2);
    assert.equal(extractList({ data: [1] }, undefined).length, 1);
    assert.equal(extractList([1, 2, 3], undefined).length, 3);
  });

  it('returns an empty array when there is no list to find', () => {
    assert.deepEqual(extractList({ message: 'no results' }, ['items']), []);
  });
});

describe('normalizeOrderStatus', () => {
  // The composite statuses are where naive keyword matching goes wrong.
  const cases: [string, string][] = [
    ['Pending Fulfillment', 'open'],
    ['Pending Approval', 'open'],
    ['Awaiting Fulfillment', 'open'],
    ['Pending Billing', 'shipped'],
    ['Billed and Shipped', 'shipped'],
    ['Partially Fulfilled', 'in_production'],
    ['In Production', 'in_production'],
    ['On Press', 'in_production'],
    ['Ready for Pickup', 'ready'],
    ['Credit Hold', 'on_hold'],
    ['Estimate', 'quote'],
    ['Billed', 'closed'],
    ['Closed', 'closed'],
    ['Cancelled', 'cancelled'],
    ['Open', 'open'],
  ];

  for (const [input, expected] of cases) {
    it(`maps "${input}" to ${expected}`, () => {
      assert.equal(normalizeOrderStatus(input, null), expected);
    });
  }

  it('falls back to the shipped date when the status text is unrecognizable', () => {
    assert.equal(normalizeOrderStatus('Zeta-7', '2026-01-01T00:00:00.000Z'), 'shipped');
    assert.equal(normalizeOrderStatus('Zeta-7', null), 'open');
  });
});

describe('mapOrder', () => {
  it('parses vendor-formatted money, nested names and truthy strings', () => {
    const order = mapOrder(
      {
        tranId: 'VND-9001',
        entity: { name: 'Lawrenceville Alehouse' },
        status: 'Pending Fulfillment',
        total: '$4,820.50',
        tranDate: '2026-09-01',
        shipDate: '2026-09-10',
        productionStage: 'Pressure test',
        lineCount: 6,
        isRush: 'Yes',
        subsidiary: 'SCT',
      },
      orderMap,
      resolver,
      0,
    );

    assert.equal(order.id, 'VND-9001');
    assert.equal(order.business, 'steel-city-tap');
    assert.equal(order.customer, 'Lawrenceville Alehouse');
    assert.equal(order.status, 'open');
    assert.equal(order.total, 4820.5);
    assert.equal(order.rush, true);
    assert.equal(order.shippedAt, null);
    assert.equal(order.stage, 'Pressure test');
  });

  it('reads credits in parentheses as negative', () => {
    const order = mapOrder({ total: '(250.00)' }, orderMap, resolver, 0);
    assert.equal(order.total, -250);
  });

  it('falls back to the default business when the subsidiary is unmapped', () => {
    const order = mapOrder({ subsidiary: 'Unknown Division' }, orderMap, resolver, 0);
    // An unmapped value that is not one of our ids passes through verbatim so
    // the mismatch is visible rather than silently folded into another business.
    assert.equal(order.business, 'Unknown Division');
    assert.equal(mapOrder({}, orderMap, resolver, 0).business, 'steel-city-tap');
  });
});

describe('mapInvoice', () => {
  const invoiceMap: ResourceConfig['map'] = {
    id: ['tranId'],
    customer: ['entity.name'],
    amount: ['total'],
    balance: ['amountRemaining'],
    issuedAt: ['tranDate'],
    dueAt: ['dueDate'],
    status: ['status'],
  };

  it('derives paid from a zero balance even when the status text lies', () => {
    const invoice = mapInvoice(
      { tranId: 'I-1', total: '980.00', amountRemaining: '0.00', tranDate: '2026-08-01', dueDate: '2026-08-31', status: 'Open' },
      invoiceMap,
      resolver,
      0,
    );
    assert.equal(invoice.status, 'paid');
    assert.equal(invoice.balance, 0);
  });

  it('detects a partial payment', () => {
    const invoice = mapInvoice({ total: '1000', amountRemaining: '400' }, invoiceMap, resolver, 0);
    assert.equal(invoice.status, 'partial');
  });

  it('treats a missing balance as fully open', () => {
    const invoice = mapInvoice({ total: '1000' }, invoiceMap, resolver, 0);
    assert.equal(invoice.balance, 1000);
    assert.equal(invoice.status, 'open');
  });
});

describe('mapInventory', () => {
  it('coerces quantities and keeps a null lead time null', () => {
    const item = mapInventory(
      { itemId: 'TAP-SS-3', displayName: 'Faucet', quantityOnHand: '4', quantityCommitted: 3, reorderPoint: 12, averageCost: '38.00' },
      {
        sku: ['itemId'],
        name: ['displayName'],
        onHand: ['quantityOnHand'],
        committed: ['quantityCommitted'],
        reorderPoint: ['reorderPoint'],
        unitCost: ['averageCost'],
        location: ['location.name'],
        leadTimeDays: ['leadTime'],
      },
      resolver,
      0,
    );
    assert.equal(item.onHand, 4);
    assert.equal(item.unitCost, 38);
    assert.equal(item.location, null);
    assert.equal(item.leadTimeDays, null);
  });
});
