import { count, delta, money, moneyCompact, percent } from '../lib/format';
import type { Kpis } from '../lib/types';
import { Sparkline } from './ui';

type Tone = 'neutral' | 'good' | 'warn' | 'bad';

const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-slate-100',
  good: 'text-emerald-300',
  warn: 'text-amber-300',
  bad: 'text-rose-300',
};

function Tile({
  label,
  value,
  foot,
  tone = 'neutral',
  children,
}: {
  label: string;
  value: string;
  foot?: React.ReactNode;
  tone?: Tone;
  children?: React.ReactNode;
}) {
  return (
    <div className="panel px-4 py-3">
      <p className="label">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tnum tracking-tight ${TONE_TEXT[tone]}`}>{value}</p>
      {foot ? <p className="mt-1 text-2xs text-slate-500">{foot}</p> : null}
      {children}
    </div>
  );
}

export function KpiRow({ kpis, revenueByDay }: { kpis: Kpis; revenueByDay: { date: string; amount: number }[] }) {
  const revDelta = delta(kpis.revenueMtd, kpis.revenuePriorPeriod);
  const deltaColor =
    revDelta.direction === 'up' ? 'text-emerald-400' : revDelta.direction === 'down' ? 'text-rose-400' : 'text-slate-500';

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <Tile
        label="Revenue MTD"
        value={moneyCompact(kpis.revenueMtd)}
        foot={
          <>
            <span className={deltaColor}>{revDelta.text}</span> vs. same days last month
          </>
        }
      >
        <div className="-mx-1 mt-2">
          <Sparkline points={revenueByDay.map((d) => d.amount)} />
        </div>
      </Tile>

      <Tile
        label="Open orders"
        value={count(kpis.openOrderCount)}
        foot={`${moneyCompact(kpis.openOrderValue)} in flight · avg ${moneyCompact(kpis.avgOrderValue)}`}
      />

      <Tile
        label="Past promise date"
        value={count(kpis.lateOrderCount)}
        tone={kpis.lateOrderCount === 0 ? 'good' : kpis.lateOrderCount > 5 ? 'bad' : 'warn'}
        foot={`On-time ship rate ${percent(kpis.onTimeRate)}`}
      />

      <Tile
        label="AR outstanding"
        value={moneyCompact(kpis.arOutstanding)}
        tone={kpis.arOver60 > 0 ? 'warn' : 'neutral'}
        foot={`${money(kpis.arOverdue)} overdue · ${money(kpis.arOver60)} past 60 days`}
      />

      <Tile
        label="SKUs below reorder"
        value={count(kpis.lowStockCount)}
        tone={kpis.lowStockCount === 0 ? 'good' : kpis.lowStockCount > 8 ? 'bad' : 'warn'}
        foot={`${money(kpis.stockAtRiskValue)} to replenish`}
      />

      <Tile label="Production WIP" value={count(kpis.wipUnits)} foot={`units across ${count(kpis.wipJobs)} jobs`} />
    </div>
  );
}
