import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'
import { overallRating, recommendRate, reviewsAbout } from '../lib/ratings'
import type { Profile } from '../lib/types'
import { Avatar } from './Avatar'
import { Stars } from './Stars'
import { VerifiedTick } from './StatusBadge'

export function ProfileResultCard({ profile }: { profile: Profile }) {
  const { reviews } = useStore()
  const rating = overallRating(reviews, profile.id)
  const count = reviewsAbout(reviews, profile.id).length
  const rec = recommendRate(reviews, profile.id)

  return (
    <Link
      to={`/profile/${profile.id}`}
      className="card block min-w-0 p-4 transition hover:-translate-y-0.5 hover:shadow-cardhover"
    >
      <div className="flex items-start gap-3">
        <Avatar profile={profile} size={52} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="min-w-0 truncate font-bold text-ink">{profile.name}</p>
            {profile.verified && <VerifiedTick className="shrink-0" />}
          </div>
          <p className="truncate text-sm text-ink-muted">{profile.headline}</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-faint">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 21s-7-5.2-7-11a7 7 0 1114 0c0 5.8-7 11-7 11z" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            {profile.location}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2">
        {count > 0 ? (
          <>
            <div className="flex items-center gap-2">
              <Stars value={rating} size={15} />
              <span className="text-sm font-bold text-ink">{rating.toFixed(1)}</span>
              <span className="text-xs text-ink-muted">({count})</span>
            </div>
            <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-brand-700">{rec}% recommend</span>
          </>
        ) : (
          <span className="text-xs text-ink-muted">No reviews yet</span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {profile.type === 'employee' ? (
          <>
            <span className="chip">{profile.trade}</span>
            {profile.openToWork && (
              <span className="chip border-brand-200 bg-brand-50 text-brand-700">Open to work</span>
            )}
          </>
        ) : (
          <>
            <span className="chip">{profile.industry}</span>
            {profile.hiring && (
              <span className="chip border-brand-200 bg-brand-50 text-brand-700">Hiring</span>
            )}
          </>
        )}
      </div>
    </Link>
  )
}
