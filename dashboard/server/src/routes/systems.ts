import { Router } from 'express';

import { config, erpIsLive, mcpIsLive } from '../config.js';
import { getErpSnapshot, invalidateErpCache } from '../erp/client.js';
import type { SystemStatus } from '../types.js';

export const systemsRouter = Router();

systemsRouter.get('/businesses', (_req, res) => {
  res.json({ businesses: config.businesses });
});

systemsRouter.get('/systems', async (_req, res) => {
  const erp = config.erp;
  const statuses: SystemStatus[] = [];

  if (erp) {
    const live = erpIsLive(erp);
    const { diagnostics } = await getErpSnapshot();
    statuses.push({
      id: erp.id,
      label: erp.label,
      kind: 'erp-rest',
      description: erp.description,
      configured: live,
      source: diagnostics.source,
      businesses: null,
      latencyMs: diagnostics.latencyMs,
      detail: live
        ? diagnostics.errors.length > 0
          ? `${diagnostics.errors.length} resource(s) failed: ${diagnostics.errors.map((e) => e.resource).join(', ')}`
          : `${Object.keys(erp.resources).length} resources over REST`
        : 'ERP_BASE_URL not set — serving seeded demo data',
    });
  }

  for (const server of config.mcpServers) {
    const live = mcpIsLive(server);
    statuses.push({
      id: server.id,
      label: server.label,
      kind: 'mcp',
      description: server.description,
      configured: live,
      source: live ? 'live' : 'demo',
      businesses: server.businesses ?? null,
      latencyMs: null,
      detail: live ? 'MCP connector — queried on demand' : `${server.id.toUpperCase()}_MCP_URL not set`,
      goodFor: server.goodFor,
    });
  }

  res.json({
    systems: statuses,
    ask: {
      enabled: Boolean(config.anthropic.apiKey),
      model: config.anthropic.model,
      liveMcpServers: config.mcpServers.filter(mcpIsLive).map((s) => s.id),
    },
  });
});

systemsRouter.post('/refresh', (_req, res) => {
  invalidateErpCache();
  res.json({ ok: true });
});
