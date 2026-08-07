import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'
import { overallRating, reviewsAbout, reviewsBy } from '../lib/ratings'
import { Avatar } from '../components/Avatar'
import { Stars } from '../components/Stars'
import { ReviewCard } from '../components/ReviewCard'
import { WriteReviewModal } from '../components/WriteReviewModal'
import { ProfileResultCard } from '../components/ProfileResultCard'

export default function Home() {
  const { currentUser, reviews, profiles } = useStore()
  const [writeOpen, setWriteOpen] = useState(false)
  if (!currentUser) return null

  const feed = [...reviews].sort((a, b) => b.date.localeCompare(a.date))
  const myRating = overallRating(reviews, currentUser.id)
  const myReviewsAbout = reviewsAbout(reviews, currentUser.id).length
  const myReviewsBy = reviewsBy(reviews, currentUser.id).length

  const suggestions = profiles
    .filter((p) => p.type === (currentUser.type === 'business' ? 'employee' : 'business'))
    .slice(0, 3)

  return (
    <div className="container-app grid gap-6 py-6 lg:grid-cols-[280px_1fr_300px]">
      {/* Left rail */}
      <aside className="hidden lg:block">
        <div className="sticky top-24 space-y-4">
          <div className="card overflow-hidden">
            <div className="h-16 bg-gradient-to-r from-brand-400 to-brand-600" />
            <div className="px-4 pb-4">
              <div className="-mt-8">
                <Avatar profile={currentUser} size={64} ring />
              </div>
              <Link to={`/profile/${currentUser.id}`} className="mt-2 block font-bold text-ink hover:underline">
                {currentUser.name}
              </Link>
              <p className="text-xs text-ink-muted">{currentUser.headline}</p>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-surface-muted px-3 py-2">
                <Stars value={myRating} size={14} />
                <span className="text-sm font-bold text-ink">{myRating ? myRating.toFixed(1) : '—'}</span>
                <span className="text-xs text-ink-muted">overall</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg bg-surface-muted py-2">
                  <dt className="text-[11px] text-ink-muted">Reviews of you</dt>
                  <dd className="text-lg font-extrabold text-ink">{myReviewsAbout}</dd>
                </div>
                <div className="rounded-lg bg-surface-muted py-2">
                  <dt className="text-[11px] text-ink-muted">You wrote</dt>
                  <dd className="text-lg font-extrabold text-ink">{myReviewsBy}</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="card p-4">
            <p className="text-sm font-bold text-ink">Quick actions</p>
            <div className="mt-3 space-y-2">
              <button onClick={() => setWriteOpen(true)} className="btn-secondary btn-sm w-full justify-start">
                ✍️ Write a review
              </button>
              <Link to="/discover" className="btn-secondary btn-sm w-full justify-start">
                🔎 Discover {currentUser.type === 'business' ? 'talent' : 'employers'}
              </Link>
              <Link to="/reviews" className="btn-secondary btn-sm w-full justify-start">
                📋 Manage your reviews
              </Link>
            </div>
          </div>
        </div>
      </aside>

      {/* Center feed */}
      <main className="min-w-0">
        {/* Composer */}
        <div className="card mb-5 flex items-center gap-3 p-4">
          <Avatar profile={currentUser} size={44} />
          <button
            onClick={() => setWriteOpen(true)}
            className="flex-1 rounded-full border border-slate-200 bg-surface-muted px-4 py-2.5 text-left text-sm text-ink-muted hover:border-brand-300 hover:bg-brand-50"
          >
            {currentUser.type === 'business'
              ? 'Review a worker you’ve employed…'
              : 'Review a company you’ve worked for…'}
          </button>
          <button onClick={() => setWriteOpen(true)} className="btn-primary btn-sm">
            Review
          </button>
        </div>

        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-ink-soft">
          <span className="h-px flex-1 bg-slate-200" />
          Recent activity across Reputable
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        <div className="space-y-5">
          {feed.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
        </div>
      </main>

      {/* Right rail */}
      <aside className="hidden lg:block">
        <div className="sticky top-24 space-y-4">
          <div>
            <p className="mb-2 px-1 text-sm font-bold text-ink-soft">
              {currentUser.type === 'business' ? 'Talent to review' : 'Employers to review'}
            </p>
            <div className="space-y-3">
              {suggestions.map((p) => (
                <ProfileResultCard key={p.id} profile={p} />
              ))}
            </div>
          </div>
          <TrustNote />
        </div>
      </aside>

      <WriteReviewModal open={writeOpen} onClose={() => setWriteOpen(false)} />
    </div>
  )
}

function TrustNote() {
  return (
    <div className="card bg-brand-50/60 p-4">
      <div className="flex items-center gap-2 text-sm font-bold text-brand-800">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Fair by design
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
        Every review can be responded to and challenged. Ratings you give are attached to your name
        too — accountability runs both ways.
      </p>
    </div>
  )
}
