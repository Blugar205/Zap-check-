export function RatingBar({ label, hint, value }: { label: string; hint?: string; value: number }) {
  const pct = (value / 5) * 100
  return (
    <div className="py-2">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <span className="text-sm font-semibold text-ink-soft">{label}</span>
          {hint && <span className="ml-2 hidden text-xs text-ink-faint sm:inline">{hint}</span>}
        </div>
        <span className="text-sm font-bold tabular-nums text-ink">{value.toFixed(1)}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
        <div
          className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
