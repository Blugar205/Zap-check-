import { useState } from 'react'
import { useStore } from '../lib/store'
import { reviewsAbout, reviewsBy } from '../lib/ratings'
import { ReviewCard } from '../components/ReviewCard'
import { WriteReviewModal } from '../components/WriteReviewModal'

export default function Reviews() {
  const { currentUser, reviews } = useStore()
  const [tab, setTab] = useState<'received' | 'written'>('received')
  const [writeOpen, setWriteOpen] = useState(false)
  if (!currentUser) return null

  const received = reviewsAbout(reviews, currentUser.id)
  const written = reviewsBy(reviews, currentUser.id)

  const needsAction = received.filter(
    (r) => r.status === 'awaiting_response' || (r.status === 'disputed' && false),
  )
  const disputesToResolve = written.filter((r) => r.status === 'disputed')

  const list = tab === 'received' ? received : written

  return (
    <div className="container-app py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Your reviews</h1>
          <p className="text-ink-muted">
            Everything about {currentUser.name} — and everything they’ve written.
          </p>
        </div>
        <button onClick={() => setWriteOpen(true)} className="btn-primary btn-sm">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
          Write a review
        </button>
      </div>

      {/* Action banners */}
      {(needsAction.length > 0 || disputesToResolve.length > 0) && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {needsAction.length > 0 && (
            <div className="card border-amber-200 bg-amber-50/60 p-4">
              <p className="text-sm font-bold text-amber-800">
                {needsAction.length} review{needsAction.length === 1 ? '' : 's'} awaiting your response
              </p>
              <p className="mt-1 text-xs text-amber-700">
                You can reply publicly or challenge anything inaccurate. Silence is an option too —
                but responding builds trust.
              </p>
            </div>
          )}
          {disputesToResolve.length > 0 && (
            <div className="card border-rose-200 bg-rose-50/60 p-4">
              <p className="text-sm font-bold text-rose-800">
                {disputesToResolve.length} of your reviews {disputesToResolve.length === 1 ? 'was' : 'were'} challenged
              </p>
              <p className="mt-1 text-xs text-rose-700">
                The subject disputed your review. Respond to resolve it on the record.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex items-center gap-1 border-b border-slate-200">
        <button
          onClick={() => setTab('received')}
          className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'received' ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          About you ({received.length})
        </button>
        <button
          onClick={() => setTab('written')}
          className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'written' ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          Written by you ({written.length})
        </button>
      </div>

      <div className="mx-auto mt-5 max-w-3xl space-y-5">
        {list.map((r) => (
          <ReviewCard key={r.id} review={r} showSubject={tab === 'written'} />
        ))}
        {list.length === 0 && (
          <div className="card p-10 text-center text-sm text-ink-muted">
            {tab === 'received'
              ? 'No one has reviewed you yet.'
              : 'You haven’t written any reviews yet. Share your experience with someone you’ve worked with.'}
          </div>
        )}
      </div>

      <WriteReviewModal open={writeOpen} onClose={() => setWriteOpen(false)} />
    </div>
  )
}
