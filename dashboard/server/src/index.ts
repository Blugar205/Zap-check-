import { existsSync } from 'node:fs';
import { join } from 'node:path';

import express, { type NextFunction, type Request, type Response } from 'express';

import { APP_ROOT, config, erpIsLive, mcpIsLive } from './config.js';
import { askRouter } from './routes/ask.js';
import { erpRouter } from './routes/erp.js';
import { systemsRouter } from './routes/systems.js';

const app = express();
app.use(express.json({ limit: '256kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, uptimeSeconds: Math.round(process.uptime()) });
});

app.use('/api', systemsRouter);
app.use('/api', erpRouter);
app.use('/api', askRouter);

// Serve the built front end when it exists, so `npm run build && npm start`
// gives a single process on one port.
const webDist = join(APP_ROOT, 'web', 'dist');
if (existsSync(webDist)) {
  app.use(express.static(webDist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(join(webDist, 'index.html'));
  });
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error('[api] unhandled error:', message);
  if (res.headersSent) return;
  res.status(500).json({ error: message });
});

app.listen(config.port, () => {
  const erpMode = erpIsLive(config.erp) ? `live @ ${config.erp.baseUrl}` : 'demo data (ERP_BASE_URL unset)';
  const liveMcp = config.mcpServers.filter(mcpIsLive).map((s) => s.id);
  const idleMcp = config.mcpServers.filter((s) => !mcpIsLive(s)).map((s) => s.id);

  console.log(`\n  Multi-system dashboard API  →  http://localhost:${config.port}`);
  console.log(`  ERP (REST)        ${erpMode}`);
  console.log(`  MCP connected     ${liveMcp.length ? liveMcp.join(', ') : 'none'}`);
  if (idleMcp.length) console.log(`  MCP awaiting URL  ${idleMcp.join(', ')}`);
  console.log(`  Ask (${config.anthropic.model})  ${config.anthropic.apiKey ? 'ready' : 'disabled — set ANTHROPIC_API_KEY'}\n`);
});
