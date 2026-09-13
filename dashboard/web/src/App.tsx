import { useCallback, useEffect, useMemo, useState } from 'react';

import { AskPanel } from './components/AskPanel';
import { ArPanel, LateOrdersPanel, StagePanel, StockPanel } from './components/ErpPanels';
import { KpiRow } from './components/KpiRow';
import { SystemsStrip } from './components/SystemsStrip';
import { SourceBadge } from './components/ui';
import { api } from './lib/api';
import { clockTime } from './lib/format';
import type { Business, Overview, SystemsResponse } from './lib/types';

const REFRESH_MS = 60_000;

export default function App() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [business, setBusiness] = useState<string>('all');
  const [systems, setSystems] = useState<SystemsResponse | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Boot: businesses + system inventory. Everything selected for queries by default.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [b, s] = await Promise.all([api.businesses(), api.systems()]);
        if (cancelled) return;
        setBusinesses(b.businesses);
        setSystems(s);
        setSelected(new Set(s.systems.filter((sys) => sys.configured).map((sys) => sys.id)));
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadOverview = useCallback(
    async (scope: string) => {
      try {
        const data = await api.overview(scope);
        setOverview(data);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [],
  );

  useEffect(() => {
    void loadOverview(business);
    const timer = setInterval(() => void loadOverview(business), REFRESH_MS);
    return () => clearInterval(timer);
  }, [business, loadOverview]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await api.refresh();
      await Promise.all([loadOverview(business), api.systems().then(setSystems)]);
    } finally {
      setRefreshing(false);
    }
  }, [business, loadOverview]);

  const nameOf = useCallback(
    (id: string) => businesses.find((b) => b.id === id)?.name ?? id,
    [businesses],
  );

  const businessLabel = business === 'all' ? 'all businesses' : nameOf(business);

  const toggleSystem = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const tabs = useMemo(
    () => [{ id: 'all', name: 'All businesses' }, ...businesses.map((b) => ({ id: b.id, name: b.name }))],
    [businesses],
  );

  return (
    <div className="mx-auto flex min-h-full max-w-[110rem] flex-col gap-4 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-50">Operations</h1>
          <p className="mt-0.5 text-2xs text-slate-500">
            ERP over REST · every other system over MCP · one console
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overview ? (
            <SourceBadge
              source={overview.diagnostics.source}
              title={
                overview.diagnostics.errors.length > 0
                  ? overview.diagnostics.errors.map((e) => `${e.resource}: ${e.message}`).join('\n')
                  : `ERP responded in ${overview.diagnostics.latencyMs} ms`
              }
            />
          ) : null}
          {overview ? (
            <span className="tnum text-2xs text-slate-500">
              updated {clockTime(overview.diagnostics.fetchedAt)}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            className="rounded-md border border-ink-600 bg-ink-850 px-2.5 py-1 text-2xs font-medium text-slate-300 transition-colors hover:border-ink-500 hover:text-slate-100 disabled:opacity-50"
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>

      <nav className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setBusiness(tab.id)}
            className={`rounded-lg border px-3 py-1.5 text-[0.8125rem] font-medium transition-colors ${
              business === tab.id
                ? 'border-sky-600/70 bg-sky-500/15 text-sky-200'
                : 'border-ink-700/70 bg-ink-900/50 text-slate-400 hover:border-ink-600 hover:text-slate-200'
            }`}
          >
            {tab.name}
          </button>
        ))}
      </nav>

      {systems ? (
        <SystemsStrip systems={systems.systems} selected={selected} onToggle={toggleSystem} />
      ) : null}

      {error ? (
        <p className="rounded-lg border border-rose-800/50 bg-rose-950/40 px-3 py-2 text-[0.8125rem] text-rose-300">
          {error}
        </p>
      ) : null}

      {overview && systems ? (
        <>
          <KpiRow kpis={overview.kpis} revenueByDay={overview.revenueByDay} />

          <div className="grid items-start gap-4 xl:grid-cols-3">
            <div className="space-y-4 xl:col-span-2">
              <LateOrdersPanel orders={overview.lateOrders} nameOf={nameOf} showBusiness={business === 'all'} />
              <StockPanel items={overview.atRiskStock} nameOf={nameOf} showBusiness={business === 'all'} />
              <div className="grid gap-4 lg:grid-cols-2">
                <ArPanel
                  aging={overview.arAging}
                  invoices={overview.topOverdueInvoices}
                  nameOf={nameOf}
                  showBusiness={business === 'all'}
                />
                <StagePanel stages={overview.stageLoad} />
              </div>
            </div>

            {/* The ask bar stays put while the boards scroll underneath it. */}
            <div className="xl:sticky xl:top-5 xl:col-span-1">
              <AskPanel
                business={business}
                businessLabel={businessLabel}
                systems={systems.systems}
                selected={selected}
                enabled={systems.ask.enabled}
                model={systems.ask.model}
              />
            </div>
          </div>
        </>
      ) : (
        <div className="panel flex h-64 items-center justify-center text-[0.8125rem] text-slate-500">
          Loading systems…
        </div>
      )}

      <footer className="pt-1 text-2xs text-slate-600">
        Read-only console. Panels refresh every {REFRESH_MS / 1000}s; the ERP response is cached server-side so polling
        does not hammer the API.
      </footer>
    </div>
  );
}
