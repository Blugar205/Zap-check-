# Multi-system operations dashboard

One console across Steel City Tap, Presto Embroidery, and Classic Printing & Signs.

Two ways in, deliberately:

| Layer | How it connects | What it's for |
|---|---|---|
| **ERP** | Direct, typed **REST API calls** | The numbers on the board. Orders, inventory, AR, production WIP. Deterministic, cached, fast. |
| **Everything else** | **MCP** through the Claude MCP connector | Plain-language questions against systems we don't hand-model — Shopify, QuickBooks, HubSpot, monday.com, shipping. |

That split is the whole design. Numbers you stare at every morning should come from
code you can read and test. Questions you ask once shouldn't require anyone to build a
panel first.

**It boots with zero credentials.** Every system falls back to seeded demo data and is
labelled `DEMO` until you configure it. Nothing silently pretends to be live.

---

## Run it

```bash
cd dashboard
npm install
npm run dev
```

Open the URL Vite prints (default http://localhost:5174). The API runs on `:8787` and
the dev server proxies `/api` to it.

Single-process mode:

```bash
npm run build && npm start     # server serves the built UI on :8787
```

Other scripts:

```bash
npm test         # 54 tests across the mapping, metrics and tool layers
npm run typecheck
```

---

## Wiring up the ERP

`systems.config.json` is the only file you edit. Point it at your ERP's REST root and
map field names — there is no per-vendor SDK, because there doesn't need to be.

```jsonc
{
  "id": "erp",
  "kind": "erp-rest",
  "baseUrl": "${ERP_BASE_URL}",
  "auth": { "type": "bearer", "token": "${ERP_TOKEN}" },
  "businessField": ["subsidiary", "company"],
  "businessMap": { "SCT": "steel-city-tap", "CPS": "classic-printing" },
  "resources": {
    "orders": {
      "path": "/salesOrders",
      "listPath": ["items", "data", "records"],
      "map": {
        "customer": ["entity.name", "customer.name", "customerName"],
        "total":    ["total", "amount", "grandTotal"]
      }
    }
  }
}
```

Each target field takes a **list of candidate source paths** and the first one that
resolves wins. That is what lets a single config survive NetSuite, Acumatica, Fishbowl,
or whatever you migrate to next. Dotted paths and array indexes both work
(`entity.name`, `lines[0].item.sku`).

The mapping layer also handles the things real ERPs actually send:

- Money as `"$4,820.50"`, `"1 234,56"`, or `"(250.00)"` for a credit.
- Status vocabularies. `Pending Fulfillment` is **not** shipped; `Pending Billing` is.
  Those composite statuses are the ones naive keyword matching gets wrong, and they're
  covered by tests.
- Dates in any parseable format, normalized to ISO.
- Missing fields — every record has a fallback, so one bad row doesn't blank a panel.

Auth types: `bearer`, `basic`, `header` (custom API-key header), `query`, `none`.

**Failure behaviour is per-resource.** If `/invoices` times out but `/salesOrders`
answers, you get live orders, demo AR, and the failure named in the header tooltip.
One slow endpoint degrades one table, not the page.

### Env

Copy `.env.example` to `.env`. Every value is optional.

```bash
ERP_BASE_URL=https://erp.example.com/api/v1
ERP_TOKEN=...
ANTHROPIC_API_KEY=...        # enables the Ask bar
SHOPIFY_MCP_URL=...          # each MCP server you want reachable
```

---

## Wiring up MCP

Add a server to `systems.config.json`:

```jsonc
{
  "id": "quickbooks",
  "kind": "mcp",
  "url": "${QUICKBOOKS_MCP_URL}",
  "authorizationToken": "${QUICKBOOKS_MCP_TOKEN}",
  "businesses": ["steel-city-tap", "presto-embroidery", "classic-printing"],
  "goodFor": "profit and loss, cash flow, AP aging, vendor bills"
}
```

That's it — no adapter code. The server's own tools are passed to Claude through the
MCP connector and executed on Anthropic's side. `goodFor` goes into the system prompt so
Claude knows which system to reach for.

Click a tile in the systems strip to include or exclude it from queries.

---

## How "Ask anything" works

One tool-use loop, two tool surfaces:

1. **Local `erp_*` tools** (`server/src/mcp/tools.ts`) — typed REST calls we execute
   here. The ERP has no MCP server, and we want deterministic shapes for the numbers
   anyway. Seven read-only tools: KPIs, orders, inventory, invoices, work orders, a
   purchasing shortfall report, and the business roster.
2. **MCP toolsets** — one entry per configured server, executed server-side.

Claude decides which systems a question needs and can hit several in parallel. Every
call it makes is rendered as a chip under the answer with the system it hit and whether
it succeeded, so an answer is never a black box. Answers stream token by token over SSE.

The loop is capped at 12 rounds, tool results are capped at 60 rows, and **nothing in
the tool surface can write to a system.** It is read-only by construction, not by
prompt instruction.

Model: `claude-opus-5` with adaptive thinking (override with `ANTHROPIC_MODEL` /
`ANTHROPIC_EFFORT`). The system prompt and tool list are byte-identical every round, so
prompt caching covers the growing prefix across iterations of a single question.

---

## Layout

```
dashboard/
  systems.config.json     every system, its connection kind, and its field mapping
  .env.example
  server/
    src/
      config.ts           loads the config, resolves ${ENV} placeholders
      http.ts             auth, timeouts, bounded retry for ERP calls
      cache.ts            TTL cache with single-flight
      erp/
        mapping.ts        vendor payload -> normalized model  (tested)
        client.ts         per-resource fetch with demo fallback
        metrics.ts        KPIs, AR aging, stage load, revenue trend  (tested)
      mcp/
        tools.ts          the ERP tool surface Claude can call  (tested)
        ask.ts            streaming tool-use loop + MCP connector
      demo/fixtures.ts    seeded data so it runs with no credentials
      routes/             /api/overview, /api/orders, /api/systems, /api/ask
  web/
    src/
      App.tsx             business tabs, systems strip, panel layout
      components/         KpiRow, ErpPanels, AskPanel, SystemsStrip
      lib/api.ts          fetch + SSE client
```

---

## Known gaps

- **The Claude round trip is untested in CI.** The local tool surface it calls is
  covered by tests, and the SSE plumbing is verified, but nothing here has run a real
  MCP query — that needs an `ANTHROPIC_API_KEY` and at least one live MCP endpoint.
- **Read-only by design.** No writes, no approvals, no actions. That's the right first
  cut; adding a write tool means adding a confirmation step in front of it.
- **No auth on the dashboard itself.** It's meant to run on your network or behind a
  proxy. Don't expose it to the internet as-is.
- The revenue trend recognizes revenue on ship date. If your books recognize on invoice
  date, change `recognizedAt` in `metrics.ts` — it's one function.
