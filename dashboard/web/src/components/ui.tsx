import type { ReactNode } from 'react';

export function Panel({
  title,
  subtitle,
  actions,
  children,
  className = '',
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel flex flex-col ${className}`}>
      <header className="panel-head">
        <div className="min-w-0">
          <h2 className="panel-title">{title}</h2>
          {subtitle ? <p className="mt-0.5 truncate text-2xs text-slate-500">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

export function SourceBadge({ source, title }: { source: 'live' | 'demo'; title?: string }) {
  const live = source === 'live';
  return (
    <span
      title={title}
      className={`chip ${live ? 'border-emerald-600/50 bg-emerald-500/10 text-emerald-300' : 'border-amber-600/50 bg-amber-500/10 text-amber-300'}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-emerald-400 live-dot' : 'bg-amber-400'}`} />
      {live ? 'LIVE' : 'DEMO'}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-[120px] items-center justify-center px-6 py-10 text-center text-[0.8125rem] text-slate-500">
      {children}
    </div>
  );
}

export function Bar({ value, max, tone = 'sky' }: { value: number; max: number; tone?: 'sky' | 'rose' | 'amber' | 'violet' | 'emerald' }) {
  const pct = max <= 0 ? 0 : Math.max(1.5, Math.min(100, (value / max) * 100));
  const tones: Record<string, string> = {
    sky: 'bg-sky-500/70',
    rose: 'bg-rose-500/70',
    amber: 'bg-amber-500/70',
    violet: 'bg-violet-500/70',
    emerald: 'bg-emerald-500/70',
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-700/70">
      <div className={`h-full rounded-full ${tones[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Inline SVG trend line. No chart library for a 30-point series. */
export function Sparkline({ points, className = '' }: { points: number[]; className?: string }) {
  if (points.length < 2) return null;
  const max = Math.max(...points, 1);
  const width = 240;
  const height = 44;
  const step = width / (points.length - 1);
  const coords = points.map((value, index) => [index * step, height - (value / max) * (height - 4) - 2] as const);
  const line = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${width},${height} L0,${height} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={`w-full ${className}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#spark-fill)" />
      <path d={line} fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
