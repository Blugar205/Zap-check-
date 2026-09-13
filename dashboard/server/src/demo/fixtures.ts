import type { ErpSnapshot, InventoryItem, Invoice, SalesOrder, WorkOrder } from '../types.js';

/**
 * Seeded demo data so the dashboard is fully usable before a single credential
 * exists. Deterministic per day: the same numbers all day, fresh tomorrow.
 * Every panel has something worth looking at — late jobs, stockouts, aged AR.
 */

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function dayStamp(): number {
  const now = new Date();
  return now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
}

const rand = makeRng(dayStamp());

function pickOne<T>(list: readonly T[]): T {
  return list[Math.floor(rand() * list.length)]!;
}

function between(min: number, max: number): number {
  return min + rand() * (max - min);
}

function daysFromNow(days: number): string {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

const CUSTOMERS = {
  'steel-city-tap': [
    'Lawrenceville Alehouse',
    'Southside Growler Co.',
    'Mount Washington Tavern',
    'Strip District Beer Hall',
    'Bloomfield Social Club',
    'North Shore Stadium Concessions',
    'Deutschtown Biergarten',
    'Squirrel Hill Bottle Shop',
  ],
  'presto-embroidery': [
    'Allegheny Plumbing & Heating',
    'Keystone Landscaping',
    'St. Vincent Athletics',
    'Three Rivers Roofing',
    'Monongahela Youth Soccer',
    'Ironworks Fitness',
    'Carnegie Dental Group',
    'Steel Valley Electric',
  ],
  'classic-printing': [
    'Pittsburgh Auto Mall',
    'Fifth Avenue Realty',
    'Hilltop Brewing Festival',
    'Beaver County Fairgrounds',
    'Regional Urgent Care',
    'Westmoreland Storage',
    'Riverfront Dental',
    'Oakland Student Housing',
  ],
} as const;

const ITEMS = {
  'steel-city-tap': [
    ['TAP-SS-3', 'Stainless perlick faucet, 3 in.', 38],
    ['CPL-SANK-D', 'Sankey D coupler', 27],
    ['CO2-20LB', 'CO2 cylinder, 20 lb', 112],
    ['GLY-LINE-50', 'Glycol trunk line, 50 ft', 340],
    ['KEG-SIXTEL', 'Sixtel keg shell', 96],
    ['REG-DUAL', 'Dual-gauge primary regulator', 74],
    ['HANDLE-OAK', 'Oak tap handle blank', 9],
    ['LINE-CLEAN-KIT', 'Line cleaning kit', 48],
    ['DRIP-TRAY-24', 'Drip tray, 24 in. drain', 132],
    ['FOB-STOP', 'Foam-on-beer detector', 158],
  ],
  'presto-embroidery': [
    ['POLO-NVY-L', 'Performance polo, navy, L', 14],
    ['CAP-STRUCT-BK', 'Structured cap, black', 7],
    ['HOOD-HVY-XL', 'Heavyweight hoodie, XL', 22],
    ['THR-POLY-WHT', 'Poly thread cone, white', 4],
    ['BACK-CUT-25', 'Cutaway backing, 2.5 oz roll', 31],
    ['JKT-SOFT-M', 'Soft shell jacket, M', 46],
    ['TOTE-CANVAS', 'Canvas tote blank', 6],
    ['BEAN-KNIT', 'Cuffed knit beanie', 5],
    ['THR-METAL-GLD', 'Metallic thread, gold', 11],
    ['STAB-TEAR-3', 'Tearaway stabilizer, 3 oz', 26],
  ],
  'classic-printing': [
    ['BAN-13OZ-ROLL', '13 oz scrim banner roll', 245],
    ['COR-4MM-SHEET', '4mm coroplast sheet', 8],
    ['ACM-3MM-SHEET', '3mm aluminum composite sheet', 44],
    ['VIN-CAST-WHT', 'Cast vinyl, white, 54 in.', 310],
    ['LAM-GLOSS-54', 'Gloss overlaminate, 54 in.', 288],
    ['INK-LATEX-MAG', 'Latex ink cartridge, magenta', 168],
    ['STAKE-HWIRE', 'H-wire yard stake', 1],
    ['GROM-BRASS', 'Brass grommet, 500 ct', 34],
    ['LED-MOD-WHT', 'LED sign module, white', 19],
    ['SUB-MDO-34', '3/4 in. MDO substrate', 92],
  ],
} as const;

const STAGES = {
  'steel-city-tap': ['Pick', 'Assemble', 'Pressure test', 'Pack', 'Stage for delivery'],
  'presto-embroidery': ['Digitizing', 'Art approval', 'Hooping', 'Machine run', 'Trim & QC'],
  'classic-printing': ['Art & proof', 'Print', 'Laminate', 'Cut & finish', 'Install scheduled'],
} as const;

type Bid = keyof typeof CUSTOMERS;
const BUSINESSES: Bid[] = ['steel-city-tap', 'presto-embroidery', 'classic-printing'];

/**
 * `history` shipped orders over the last ~4 months feed revenue trend, the
 * month-over-month comparison and the on-time rate. `live` orders are current
 * work in the shop. Keeping them separate is what makes the numbers plausible:
 * deriving promise dates from a wide order window would mark nearly everything
 * late.
 */
const ORDER_SPREAD: Record<Bid, { history: number; live: number; min: number; max: number }> = {
  'steel-city-tap': { history: 96, live: 18, min: 280, max: 9400 },
  'presto-embroidery': { history: 112, live: 24, min: 190, max: 6200 },
  'classic-printing': { history: 74, live: 15, min: 340, max: 18500 },
};

const HISTORY_DAYS = 130;

function buildOrders(): SalesOrder[] {
  const orders: SalesOrder[] = [];
  let counter = 1043;

  for (const business of BUSINESSES) {
    const spread = ORDER_SPREAD[business];
    const value = (): number => Math.round(between(spread.min, spread.max) * 100) / 100;

    // --- Shipped history -------------------------------------------------
    for (let i = 0; i < spread.history; i += 1) {
      const orderedOffset = -Math.floor(between(6, HISTORY_DAYS));
      const promisedOffset = orderedOffset + Math.floor(between(5, 20));
      // ~78% ship on or before the promise date — a believable on-time rate.
      const slip = rand() < 0.78 ? -Math.floor(between(0, 4)) : Math.ceil(between(1, 9));
      const shippedOffset = Math.min(promisedOffset + slip, -1);
      counter += Math.ceil(between(1, 4));

      orders.push({
        id: `SO-${counter}`,
        business,
        customer: pickOne(CUSTOMERS[business]),
        status: rand() < 0.82 ? 'closed' : 'shipped',
        total: value(),
        currency: 'USD',
        orderedAt: daysFromNow(orderedOffset),
        promisedAt: daysFromNow(promisedOffset),
        shippedAt: daysFromNow(shippedOffset),
        stage: null,
        itemCount: Math.ceil(between(1, 14)),
        rush: rand() < 0.14,
      });
    }

    // --- Live work on the floor ------------------------------------------
    for (let i = 0; i < spread.live; i += 1) {
      const orderedOffset = -Math.floor(between(0, 26));
      // Most promise dates are still ahead; ~22% have slipped past.
      const promisedOffset = rand() < 0.22 ? -Math.ceil(between(1, 11)) : Math.ceil(between(0, 20));
      const roll = rand();
      const status: SalesOrder['status'] =
        roll < 0.5 ? 'in_production' : roll < 0.66 ? 'ready' : roll < 0.85 ? 'open' : roll < 0.95 ? 'quote' : 'on_hold';
      counter += Math.ceil(between(1, 4));

      orders.push({
        id: `SO-${counter}`,
        business,
        customer: pickOne(CUSTOMERS[business]),
        status,
        total: value(),
        currency: 'USD',
        orderedAt: daysFromNow(orderedOffset),
        promisedAt: daysFromNow(promisedOffset),
        shippedAt: null,
        stage: status === 'in_production' || status === 'ready' ? pickOne(STAGES[business]) : null,
        itemCount: Math.ceil(between(1, 14)),
        rush: rand() < 0.18,
      });
    }
  }
  return orders;
}

function buildInventory(): InventoryItem[] {
  const items: InventoryItem[] = [];
  for (const business of BUSINESSES) {
    for (const [sku, name, cost] of ITEMS[business]) {
      const reorderPoint = Math.ceil(between(6, 40));
      // ~30% of SKUs sit at or under the reorder point on purpose.
      const onHand = rand() < 0.3 ? Math.floor(between(0, reorderPoint)) : Math.ceil(between(reorderPoint, reorderPoint * 4));
      items.push({
        sku,
        business,
        name,
        onHand,
        committed: Math.floor(between(0, Math.max(2, onHand * 0.6))),
        reorderPoint,
        unitCost: cost,
        location: pickOne(['Main warehouse', 'Shop floor', 'Mezzanine']),
        leadTimeDays: Math.ceil(between(2, 21)),
      });
    }
  }
  return items;
}

function buildInvoices(orders: SalesOrder[]): Invoice[] {
  const invoices: Invoice[] = [];
  let counter = 7720;

  for (const order of orders) {
    if (!order.shippedAt) continue;
    counter += Math.ceil(between(1, 3));

    // Invoice follows the shipment, not a random date — that is what produces
    // a realistic aging curve instead of noise.
    const shippedOffset = Math.round((new Date(order.shippedAt).getTime() - Date.now()) / 86_400_000);
    const issuedOffset = Math.min(shippedOffset + Math.floor(between(0, 4)), 0);
    const terms = pickOne([15, 30, 30, 30, 45, 60]);
    const daysSinceDue = -(issuedOffset + terms);

    // The older the debt, the more likely it has been collected. A handful of
    // stragglers survive into 90+, which is exactly what you want to see.
    const paidChance =
      daysSinceDue < 0 ? 0.3 : daysSinceDue <= 30 ? 0.58 : daysSinceDue <= 60 ? 0.78 : daysSinceDue <= 90 ? 0.89 : 0.95;
    const roll = rand();
    const balance =
      roll < paidChance ? 0 : roll < paidChance + 0.12 ? Math.round(order.total * between(0.2, 0.7) * 100) / 100 : order.total;

    invoices.push({
      id: `INV-${counter}`,
      business: order.business,
      customer: order.customer,
      amount: order.total,
      balance,
      issuedAt: daysFromNow(issuedOffset),
      dueAt: daysFromNow(issuedOffset + terms),
      status: balance <= 0 ? 'paid' : balance < order.total ? 'partial' : 'open',
    });
  }
  return invoices;
}

function buildWorkOrders(orders: SalesOrder[]): WorkOrder[] {
  const crew = ['D. Kowalski', 'R. Nguyen', 'A. Ferrante', 'M. Boyd', 'T. Sandoval', 'J. Pyle'];
  return orders
    .filter((o) => o.status === 'in_production' || o.status === 'ready')
    .map((order, index) => ({
      id: `WO-${3100 + index}`,
      business: order.business,
      orderId: order.id,
      description: order.stage
        ? `${order.customer} — ${order.itemCount} line${order.itemCount === 1 ? '' : 's'}`
        : `${order.customer} — finishing`,
      stage: order.stage ?? 'Pack',
      qty: order.itemCount * Math.ceil(between(1, 24)),
      dueAt: order.promisedAt,
      assignee: pickOne(crew),
    }));
}

let cached: ErpSnapshot | null = null;

export function demoSnapshot(): ErpSnapshot {
  if (cached) return cached;
  const orders = buildOrders();
  cached = {
    orders,
    inventory: buildInventory(),
    invoices: buildInvoices(orders),
    workOrders: buildWorkOrders(orders),
  };
  return cached;
}
