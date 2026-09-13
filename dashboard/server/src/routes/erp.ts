import { Router } from 'express';

import { isKnownBusiness } from '../config.js';
import { getErpSnapshot } from '../erp/client.js';
import {
  activeWorkOrders,
  atRiskStock,
  computeArAging,
  computeKpis,
  computeRevenueByDay,
  computeStageLoad,
  lateOrders,
  LIVE_ORDER_STATUSES,
  scopeSnapshot,
  topOverdueInvoices,
} from '../erp/metrics.js';
import type { BusinessId, Overview } from '../types.js';

export const erpRouter = Router();

function businessParam(raw: unknown): BusinessId | 'all' {
  if (typeof raw !== 'string' || raw === 'all' || raw === '') return 'all';
  return isKnownBusiness(raw) ? raw : 'all';
}

erpRouter.get('/overview', async (req, res, next) => {
  try {
    const business = businessParam(req.query['business']);
    const { snapshot, diagnostics } = await getErpSnapshot();
    const scoped = scopeSnapshot(snapshot, business);

    const overview: Overview = {
      business,
      kpis: computeKpis(scoped),
      arAging: computeArAging(scoped),
      stageLoad: computeStageLoad(scoped),
      revenueByDay: computeRevenueByDay(scoped),
      lateOrders: lateOrders(scoped),
      atRiskStock: atRiskStock(scoped),
      topOverdueInvoices: topOverdueInvoices(scoped),
      diagnostics,
    };
    res.json(overview);
  } catch (err) {
    next(err);
  }
});

erpRouter.get('/orders', async (req, res, next) => {
  try {
    const business = businessParam(req.query['business']);
    const { snapshot, diagnostics } = await getErpSnapshot();
    const scoped = scopeSnapshot(snapshot, business);
    const onlyLive = req.query['live'] !== 'false';
    const orders = scoped.orders
      .filter((o) => (onlyLive ? LIVE_ORDER_STATUSES.includes(o.status) : true))
      .sort((a, b) => {
        const at = a.promisedAt ? new Date(a.promisedAt).getTime() : Infinity;
        const bt = b.promisedAt ? new Date(b.promisedAt).getTime() : Infinity;
        return at - bt;
      });
    res.json({ business, orders, diagnostics });
  } catch (err) {
    next(err);
  }
});

erpRouter.get('/work-orders', async (req, res, next) => {
  try {
    const business = businessParam(req.query['business']);
    const { snapshot, diagnostics } = await getErpSnapshot();
    const scoped = scopeSnapshot(snapshot, business);
    res.json({ business, workOrders: activeWorkOrders(scoped), stageLoad: computeStageLoad(scoped), diagnostics });
  } catch (err) {
    next(err);
  }
});
