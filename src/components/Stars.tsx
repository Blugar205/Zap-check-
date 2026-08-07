import { useState } from 'react'

function Star({ fill, size }: { fill: number; size: number }) {
  // fill: 0..1 fraction filled
  const id = 'star_' + Math.random().toString(36).slice(2, 8)
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
      <defs>
        <linearGradient id={id}>
          <stop offset={`${fill * 100}%`} stopColor="#f59e0b" />
          <stop offset={`${fill * 100}%`} stopColor="#e2e8f0" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9L12 2.5z"
        fill={`url(#${id})`}
        stroke="#f59e0b"
        strokeWidth="0.6"
      />
    </svg>
  )
}

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${value.toFixed(1)} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i))
        return <Star key={i} fill={fill} size={size} />
      })}
    </div>
  )
}

/** Interactive star input for review forms. */
export function StarInput({
  value,
  onChange,
  size = 26,
}: {
  value: number
  onChange: (v: number) => void
  size?: number
}) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <div className="inline-flex items-center gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          onMouseEnter={() => setHover(i)}
          onClick={() => onChange(i)}
          className="rounded transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
          aria-label={`${i} star${i > 1 ? 's' : ''}`}
        >
          <svg width={size} height={size} viewBox="0 0 24 24">
            <path
              d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9L12 2.5z"
              fill={i <= shown ? '#f59e0b' : '#e2e8f0'}
              stroke={i <= shown ? '#f59e0b' : '#cbd5e1'}
              strokeWidth="0.6"
            />
          </svg>
        </button>
      ))}
    </div>
  )
}
