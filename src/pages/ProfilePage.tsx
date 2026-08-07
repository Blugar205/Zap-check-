import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import {
  categoryAverages,
  overallRating,
  recommendRate,
  reviewsAbout,
  reviewsBy,
} from '../lib/ratings'
import { BUSINESS_CATEGORIES, EMPLOYEE_CATEGORIES } from '../lib/types'
import { Avatar } from '../components/Avatar'
import { Stars } from '../components/Stars'
import { VerifiedTick } from '../components/StatusBadge'
import { RatingBar } from '../components/RatingBar'
import { ReviewCard } from '../components/ReviewCard'
import { WriteReviewModal } from '../components/WriteReviewModal'

export default function ProfilePage() {
  const { id = '' } = useParams()
  const { getProfile, currentUser, reviews } = useStore()
  const [writeOpen, setWriteOpen] = useState(false)
  const [tab, setTab] = useState<'received' | 'written'>('received')

  const profile = getProfile(id)
  if (!profile) {
    return (
      <div className="container-app py-24 text-center">
        <p className="text-2xl font-bold text-ink">Profile not found</p>
        <Link to="/discover" className="link mt-3 inline-block">
          Back to Discover
        </Link>
      </div>
    )
  }

  const rating = overallRating(reviews, profile.id)
  const received = reviewsAbout(reviews, profile.id)
  const written = reviewsBy(reviews, profile.id)
  const rec = recommendRate(reviews, profile.id)
  const cats = categoryAverages(reviews, profile.id)
  const catSet = profile.type === 'employee' ? EMPLOYEE_CATEGORIES : BUSINESS_CATEGORIES

  const isSelf = currentUser?.id === profile.id
  const canReview =
    currentUser &&
    !isSelf &&
    ((currentUser.type === 'business' && profile.type === 'employee') ||
      (currentUser.type === 'employee' && profile.type === 'business'))

  return (
    <div className="container-app py-6">
      {/* Header card */}
      <div className="card overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-brand-500 via-brand-600 to-brand-700 sm:h-36" />
        <div className="px-5 pb-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="-mt-12 sm:-mt-16">
                <Avatar profile={profile} size={112} ring />
              </div>
              <div className="pb-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-extrabold text-ink">{profile.name}</h1>
                  {profile.verified && <VerifiedTick className="h-5 w-5" />}
                </div>
                <p className="text-ink-soft">{profile.headline}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 21s-7-5.2-7-11a7 7 0 1114 0c0 5.8-7 11-7 11z" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="12" cy="10" r="2.5" />
                  </svg>
                  {profile.location} · Member since {profile.memberSince}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {canReview && (
                <button onClick={() => setWriteOpen(true)} className="btn-primary btn-sm">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                  </svg>
                  Write a review
                </button>
              )}
              <button className="btn-secondary btn-sm">Message</button>
              {isSelf && <span className="chip">This is you</span>}
            </div>
          </div>

          {/* Availability chips */}
          <div className="mt-4 flex flex-wrap gap-2">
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
                <span className="chip">{profile.size}</span>
                {profile.hiring && (
                  <span className="chip border-brand-200 bg-brand-50 text-brand-700">Hiring now</span>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Left: rating + about + details */}
        <div className="space-y-6">
          {/* Rating summary */}
          <div className="card p-5">
            <p className="text-sm font-bold text-ink-soft">Reputation score</p>
            {received.length > 0 ? (
              <>
                <div className="mt-2 flex items-end gap-3">
                  <span className="text-5xl font-extrabold leading-none text-ink">
                    {rating.toFixed(1)}
                  </span>
                  <div className="pb-1">
                    <Stars value={rating} size={18} />
                    <p className="mt-1 text-xs text-ink-muted">
                      {received.length} review{received.length === 1 ? '' : 's'} · {rec}% recommend
                    </p>
                  </div>
                </div>
                <div className="mt-4 border-t border-slate-100 pt-2">
                  {catSet.map((c) => (
                    <RatingBar key={c.key} label={c.label} hint={c.hint} value={cats[c.key] ?? 0} />
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">No reviews yet. Be the first to add one.</p>
            )}
          </div>

          {/* About */}
          <div className="card p-5">
            <p className="text-sm font-bold text-ink-soft">About</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{profile.about}</p>
          </div>

          {/* Employee: skills */}
          {profile.type === 'employee' && (
            <div className="card p-5">
              <p className="text-sm font-bold text-ink-soft">Skills &amp; endorsements</p>
              <div className="mt-3 space-y-2">
                {profile.skills.map((s) => (
                  <div key={s.name} className="flex items-center justify-between gap-2 rounded-lg bg-surface-muted px-3 py-2">
                    <span className="min-w-0 truncate text-sm font-semibold text-ink">{s.name}</span>
                    <span className="chip shrink-0 whitespace-nowrap">{s.endorsements} endorsements</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Business: open roles */}
          {profile.type === 'business' && profile.openRoles.length > 0 && (
            <div className="card p-5">
              <p className="text-sm font-bold text-ink-soft">Open roles</p>
              <div className="mt-3 space-y-2">
                {profile.openRoles.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                    <div>
                      <p className="text-sm font-bold text-ink">{r.title}</p>
                      <p className="text-xs text-ink-muted">{r.type}</p>
                    </div>
                    <span className="text-sm font-bold text-brand-700">{r.pay}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: history + reviews */}
        <div className="space-y-6">
          {/* Employee work history */}
          {profile.type === 'employee' && profile.history.length > 0 && (
            <div className="card p-5">
              <p className="text-sm font-bold text-ink-soft">Work history</p>
              <ol className="mt-3 space-y-4">
                {profile.history.map((h) => (
                  <li key={h.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className="mt-1 h-2.5 w-2.5 rounded-full bg-brand-500" />
                      <span className="w-px flex-1 bg-slate-200" />
                    </div>
                    <div className="pb-1">
                      <p className="font-bold text-ink">{h.title}</p>
                      {h.orgId ? (
                        <Link to={`/profile/${h.orgId}`} className="text-sm font-semibold text-brand-700 hover:underline">
                          {h.org}
                        </Link>
                      ) : (
                        <p className="text-sm font-semibold text-ink-soft">{h.org}</p>
                      )}
                      <p className="text-xs text-ink-muted">
                        {h.start} – {h.end}
                      </p>
                      <p className="mt-1 text-sm text-ink-soft">{h.summary}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Review tabs */}
          <div>
            <div className="mb-3 flex items-center gap-1 border-b border-slate-200">
              <TabButton active={tab === 'received'} onClick={() => setTab('received')}>
                Reviews received ({received.length})
              </TabButton>
              <TabButton active={tab === 'written'} onClick={() => setTab('written')}>
                Reviews written ({written.length})
              </TabButton>
            </div>

            <div className="space-y-5">
              {(tab === 'received' ? received : written).map((r) => (
                <ReviewCard key={r.id} review={r} showSubject={tab === 'written'} />
              ))}
              {(tab === 'received' ? received : written).length === 0 && (
                <div className="card p-8 text-center text-sm text-ink-muted">
                  {tab === 'received'
                    ? 'No reviews received yet.'
                    : `${profile.name} hasn’t written any reviews yet.`}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <WriteReviewModal open={writeOpen} onClose={() => setWriteOpen(false)} presetSubjectId={profile.id} />
    </div>
  )
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
        active
          ? 'border-brand-600 text-brand-700'
          : 'border-transparent text-ink-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}
