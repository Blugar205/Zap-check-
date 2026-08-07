import type { ReviewStatus } from '../lib/types'

const MAP: Record<ReviewStatus, { label: string; cls: string; dot: string }> = {
  published: {
    label: 'Published',
    cls: 'bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  },
  awaiting_response: {
    label: 'Awaiting response',
    cls: 'bg-amber-50 text-amber-700',
    dot: 'bg-amber-500',
  },
  disputed: {
    label: 'Disputed',
    cls: 'bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  resolved: {
    label: 'Resolved',
    cls: 'bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  verified: {
    label: 'Verified',
    cls: 'bg-brand-50 text-brand-700',
    dot: 'bg-brand-500',
  },
}

export function StatusBadge({ status }: { status: ReviewStatus }) {
  const s = MAP[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}

export function VerifiedTick({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-4 w-4 text-brand-600 ${className}`} aria-label="Verified">
      <path
        fill="currentColor"
        d="M12 2l2.4 1.8 3 .2 1 2.8 2.3 1.9-1 2.8 1 2.8-2.3 1.9-1 2.8-3 .2L12 22l-2.4-1.8-3-.2-1-2.8L3.3 15l1-2.8-1-2.8 2.3-1.9 1-2.8 3-.2L12 2z"
      />
      <path
        fill="#fff"
        d="M10.6 14.6l-2.2-2.2-1.1 1.1 3.3 3.3 5.9-5.9-1.1-1.1z"
      />
    </svg>
  )
}
