const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });
const int = new Intl.NumberFormat('en-US');

export function money(value: number, cents = false): string {
  return cents ? usd2.format(value) : usd0.format(value);
}

/** Compact form for KPI tiles: $1.2M / $84.5k / $920. */
export function moneyCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${value < 0 ? '-' : ''}$${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${value < 0 ? '-' : ''}$${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  return usd0.format(value);
}

export function count(value: number): string {
  return int.format(value);
}

export function percent(value: number | null, digits = 1): string {
  return value === null ? '—' : `${value.toFixed(digits)}%`;
}

export function shortDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function clockTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function daysPast(iso: string | null): number {
  if (!iso) return 0;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

/** Signed delta vs. a prior period, e.g. "+18.4%" / "−6.0%" / "new". */
export function delta(current: number, prior: number): { text: string; direction: 'up' | 'down' | 'flat' } {
  if (prior === 0) return { text: current > 0 ? 'new' : 'flat', direction: current > 0 ? 'up' : 'flat' };
  const change = ((current - prior) / Math.abs(prior)) * 100;
  if (Math.abs(change) < 0.5) return { text: 'flat', direction: 'flat' };
  return {
    text: `${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(1)}%`,
    direction: change > 0 ? 'up' : 'down',
  };
}

export const STATUS_LABELS: Record<string, string> = {
  quote: 'Quote',
  open: 'Open',
  in_production: 'In production',
  ready: 'Ready',
  shipped: 'Shipped',
  closed: 'Closed',
  on_hold: 'On hold',
  cancelled: 'Cancelled',
};

export const STATUS_STYLES: Record<string, string> = {
  quote: 'border-slate-600/60 bg-slate-700/25 text-slate-300',
  open: 'border-sky-600/50 bg-sky-500/10 text-sky-300',
  in_production: 'border-violet-600/50 bg-violet-500/10 text-violet-300',
  ready: 'border-emerald-600/50 bg-emerald-500/10 text-emerald-300',
  shipped: 'border-emerald-700/40 bg-emerald-600/10 text-emerald-400',
  closed: 'border-slate-600/50 bg-slate-700/20 text-slate-400',
  on_hold: 'border-amber-600/50 bg-amber-500/10 text-amber-300',
  cancelled: 'border-rose-700/40 bg-rose-600/10 text-rose-400',
};
