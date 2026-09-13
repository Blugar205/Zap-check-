import { TtlCache } from '../cache.js';
import { config, erpIsLive, type ErpSystemConfig, type ResourceConfig } from '../config.js';
import { demoSnapshot } from '../demo/fixtures.js';
import { getJson } from '../http.js';
import type { ErpSnapshot, FetchDiagnostics } from '../types.js';
import {
  extractList,
  mapInventory,
  mapInvoice,
  mapOrder,
  mapWorkOrder,
  type BusinessResolver,
} from './mapping.js';

export interface ErpResult {
  snapshot: ErpSnapshot;
  diagnostics: FetchDiagnostics;
}

const ttlSeconds = config.erp?.cacheTtlSeconds ?? 45;
const cache = new TtlCache<ErpResult>(ttlSeconds * 1000);

async function fetchResource<T>(
  erp: ErpSystemConfig,
  resource: ResourceConfig,
  resolver: BusinessResolver,
  map: (row: unknown, m: ResourceConfig['map'], r: BusinessResolver, i: number) => T,
): Promise<T[]> {
  const payload = await getJson({
    baseUrl: erp.baseUrl,
    path: resource.path,
    query: resource.query,
    auth: erp.auth,
    timeoutMs: erp.timeoutMs ?? 12000,
  });
  return extractList(payload, resource.listPath).map((row, index) => map(row, resource.map, resolver, index));
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

async function loadLive(erp: ErpSystemConfig): Promise<ErpResult> {
  const started = Date.now();
  const errors: FetchDiagnostics['errors'] = [];
  const fallback = demoSnapshot();
  const resolver: BusinessResolver = {
    field: erp.businessField,
    map: erp.businessMap,
    fallback: config.businesses[0]?.id ?? 'default',
  };

  // One slow resource must not blank the whole board, so each is settled
  // independently and falls back to demo rows with the failure surfaced.
  const [orders, inventory, invoices, workOrders] = await Promise.all([
    erp.resources['orders']
      ? fetchResource(erp, erp.resources['orders'], resolver, mapOrder).catch((err) => {
          errors.push({ resource: 'orders', message: errorMessage(err) });
          return fallback.orders;
        })
      : Promise.resolve(fallback.orders),
    erp.resources['inventory']
      ? fetchResource(erp, erp.resources['inventory'], resolver, mapInventory).catch((err) => {
          errors.push({ resource: 'inventory', message: errorMessage(err) });
          return fallback.inventory;
        })
      : Promise.resolve(fallback.inventory),
    erp.resources['invoices']
      ? fetchResource(erp, erp.resources['invoices'], resolver, mapInvoice).catch((err) => {
          errors.push({ resource: 'invoices', message: errorMessage(err) });
          return fallback.invoices;
        })
      : Promise.resolve(fallback.invoices),
    erp.resources['workOrders']
      ? fetchResource(erp, erp.resources['workOrders'], resolver, mapWorkOrder).catch((err) => {
          errors.push({ resource: 'workOrders', message: errorMessage(err) });
          return fallback.workOrders;
        })
      : Promise.resolve(fallback.workOrders),
  ]);

  return {
    snapshot: { orders, inventory, invoices, workOrders },
    diagnostics: {
      // If every resource failed we are looking at demo rows — say so.
      source: errors.length >= 4 ? 'demo' : 'live',
      latencyMs: Date.now() - started,
      fetchedAt: new Date().toISOString(),
      errors,
    },
  };
}

function loadDemo(): ErpResult {
  const started = Date.now();
  const snapshot = demoSnapshot();
  return {
    snapshot,
    diagnostics: {
      source: 'demo',
      latencyMs: Date.now() - started,
      fetchedAt: new Date().toISOString(),
      errors: [],
    },
  };
}

export async function getErpSnapshot(): Promise<ErpResult> {
  const erp = config.erp;
  if (!erpIsLive(erp)) return loadDemo();
  return cache.get('snapshot', () => loadLive(erp));
}

export function invalidateErpCache(): void {
  cache.clear();
}
