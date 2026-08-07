import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'
import { reviewAverage, formatDate } from '../lib/ratings'
import {
  BUSINESS_CATEGORIES,
  EMPLOYEE_CATEGORIES,
  type Review,
} from '../lib/types'
import { Avatar } from './Avatar'
import { Stars } from './Stars'
import { StatusBadge } from './StatusBadge'
import { Modal } from './Modal'

const DISPUTE_REASONS = [
  'Factually inaccurate',
  'Incomplete context',
  'Retaliatory / unfair',
  'Not the person / wrong record',
  'Violates guidelines',
]

function catLabel(direction: Review['direction'], key: string): string {
  const set = direction === 'business_to_employee' ? EMPLOYEE_CATEGORIES : BUSINESS_CATEGORIES
  return set.find((c) => c.key === key)?.label ?? key
}

export function ReviewCard({ review, showSubject = false }: { review: Review; showSubject?: boolean }) {
  const { getProfile, currentUser, respondToReview, disputeReview, resolveDispute, markHelpful } =
    useStore()
  const author = getProfile(review.authorId)
  const subject = getProfile(review.subjectId)
  const [respondOpen, setRespondOpen] = useState(false)
  const [disputeOpen, setDisputeOpen] = useState(false)
  const [resolveOpen, setResolveOpen] = useState(false)
  const [helpful, setHelpful] = useState(false)

  const [responseText, setResponseText] = useState('')
  const [disputeReason, setDisputeReason] = useState(DISPUTE_REASONS[0])
  const [disputeDetail, setDisputeDetail] = useState('')
  const [resolution, setResolution] = useState('')

  if (!author || !subject) return null

  const avg = reviewAverage(review)
  const isSubject = currentUser?.id === review.subjectId
  const isAuthor = currentUser?.id === review.authorId
  const canRespond = isSubject && !review.response
  const canDispute = isSubject && review.status !== 'disputed' && review.status !== 'resolved'
  const canResolve = isAuthor && review.status === 'disputed'

  const headerProfile = showSubject ? subject : author

  return (
    <article className="card overflow-hidden animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div className="flex items-start gap-3">
          <Link to={`/profile/${headerProfile.id}`}>
            <Avatar profile={headerProfile} size={46} />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Link to={`/profile/${author.id}`} className="font-bold text-ink hover:underline">
                {author.name}
              </Link>
              <span className="text-sm text-ink-muted">reviewed</span>
              <Link to={`/profile/${subject.id}`} className="font-semibold text-ink-soft hover:underline">
                {subject.name}
              </Link>
            </div>
            <p className="text-xs text-ink-muted">
              {review.relationship} · {formatDate(review.date)}
            </p>
          </div>
        </div>
        <StatusBadge status={review.status} />
      </div>

      {/* Rating summary */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 pt-3">
        <div className="flex items-center gap-2">
          <Stars value={avg} size={17} />
          <span className="text-sm font-bold text-ink">{avg.toFixed(1)}</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-xs font-semibold ${
            review.wouldRecommend ? 'text-brand-700' : 'text-rose-600'
          }`}
        >
          {review.wouldRecommend ? '✓ Would recommend' : '✕ Would not recommend'}
        </span>
      </div>

      {/* Body */}
      <div className="px-5 py-3">
        <h3 className="font-bold text-ink">{review.title}</h3>
        <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{review.body}</p>
      </div>

      {/* Category breakdown */}
      <div className="mx-5 mb-4 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl bg-surface-muted p-3 sm:grid-cols-3">
        {Object.entries(review.ratings).map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-2">
            <span className="truncate text-xs text-ink-muted">{catLabel(review.direction, k)}</span>
            <span className="text-xs font-bold text-ink">{v.toFixed(1)}</span>
          </div>
        ))}
      </div>

      {/* Public response */}
      {review.response && (
        <ResponseBlock
          name={getProfile(review.response.authorId)?.name ?? 'Subject'}
          date={review.response.date}
          body={review.response.body}
        />
      )}

      {/* Dispute thread */}
      {review.dispute && (
        <div className="mx-5 mb-4 rounded-xl border border-rose-100 bg-rose-50/60 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-rose-700">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 9v4m0 4h.01M10.3 3.9l-8 13.9A2 2 0 004 21h16a2 2 0 001.7-3.2l-8-13.9a2 2 0 00-3.4 0z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Challenged by {subject.name}: {review.dispute.reason}
          </div>
          <p className="mt-1.5 text-sm text-ink-soft">{review.dispute.detail}</p>
          <p className="mt-1 text-xs text-ink-faint">{formatDate(review.dispute.date)}</p>

          {review.dispute.authorResponse && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-xs font-bold text-ink-soft">
                {getProfile(review.dispute.authorResponse.authorId)?.name} replied
              </p>
              <p className="mt-0.5 text-sm text-ink-soft">{review.dispute.authorResponse.body}</p>
            </div>
          )}

          {review.dispute.resolution && (
            <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3">
              <p className="text-xs font-bold text-sky-700">
                Resolution · {review.dispute.resolvedDate && formatDate(review.dispute.resolvedDate)}
              </p>
              <p className="mt-0.5 text-sm text-ink-soft">{review.dispute.resolution}</p>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3">
        <button
          onClick={() => {
            if (!helpful) {
              markHelpful(review.id)
              setHelpful(true)
            }
          }}
          className={`btn-ghost btn-sm ${helpful ? 'text-brand-700' : ''}`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill={helpful ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
            <path d="M7 11v9M4 20h13.3a2 2 0 002-1.7l1.4-9A2 2 0 0018.7 7H14V4a2 2 0 00-2-2l-3 7v11" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Helpful · {review.helpful}
        </button>

        {canRespond && (
          <button onClick={() => setRespondOpen(true)} className="btn-ghost btn-sm">
            Respond
          </button>
        )}
        {canDispute && (
          <button onClick={() => setDisputeOpen(true)} className="btn-ghost btn-sm text-rose-600 hover:bg-rose-50">
            Challenge this review
          </button>
        )}
        {canResolve && (
          <button onClick={() => setResolveOpen(true)} className="btn-ghost btn-sm text-sky-700 hover:bg-sky-50">
            Respond &amp; resolve dispute
          </button>
        )}
      </div>

      {/* Respond modal */}
      <Modal
        open={respondOpen}
        onClose={() => setRespondOpen(false)}
        title="Add a public response"
        subtitle="Your reply appears beneath the review for everyone to see."
      >
        <textarea
          className="input min-h-[120px]"
          placeholder="Share your side. Keep it professional — this is part of your public record too."
          value={responseText}
          onChange={(e) => setResponseText(e.target.value)}
        />
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-secondary btn-sm" onClick={() => setRespondOpen(false)}>
            Cancel
          </button>
          <button
            className="btn-primary btn-sm"
            disabled={!responseText.trim()}
            onClick={() => {
              respondToReview(review.id, responseText.trim())
              setResponseText('')
              setRespondOpen(false)
            }}
          >
            Post response
          </button>
        </div>
      </Modal>

      {/* Dispute modal */}
      <Modal
        open={disputeOpen}
        onClose={() => setDisputeOpen(false)}
        title="Challenge this review"
        subtitle="Challenged reviews are flagged and held for mutual review. Abuse of disputes affects your standing."
      >
        <label className="label">Reason</label>
        <div className="grid gap-2 sm:grid-cols-2">
          {DISPUTE_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setDisputeReason(r)}
              className={`rounded-xl border px-3 py-2 text-left text-sm font-medium transition ${
                disputeReason === r
                  ? 'border-brand-400 bg-brand-50 text-brand-700'
                  : 'border-slate-200 text-ink-soft hover:border-slate-300'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        <label className="label mt-4">What should be corrected?</label>
        <textarea
          className="input min-h-[110px]"
          placeholder="Explain what is inaccurate or missing. Reference dates, records, or facts where you can."
          value={disputeDetail}
          onChange={(e) => setDisputeDetail(e.target.value)}
        />
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-secondary btn-sm" onClick={() => setDisputeOpen(false)}>
            Cancel
          </button>
          <button
            className="btn-primary btn-sm bg-rose-600 hover:bg-rose-700"
            disabled={!disputeDetail.trim()}
            onClick={() => {
              disputeReview(review.id, disputeReason, disputeDetail.trim())
              setDisputeDetail('')
              setDisputeOpen(false)
            }}
          >
            Submit challenge
          </button>
        </div>
      </Modal>

      {/* Resolve modal */}
      <Modal
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        title="Respond to the dispute"
        subtitle="Acknowledge, correct, or stand by your review. This closes the dispute on the record."
      >
        <textarea
          className="input min-h-[120px]"
          placeholder="Summarize the outcome — what was corrected, what stands, and why."
          value={resolution}
          onChange={(e) => setResolution(e.target.value)}
        />
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-secondary btn-sm" onClick={() => setResolveOpen(false)}>
            Cancel
          </button>
          <button
            className="btn-primary btn-sm"
            disabled={!resolution.trim()}
            onClick={() => {
              resolveDispute(review.id, resolution.trim())
              setResolution('')
              setResolveOpen(false)
            }}
          >
            Mark resolved
          </button>
        </div>
      </Modal>
    </article>
  )
}

function ResponseBlock({ name, date, body }: { name: string; date: string; body: string }) {
  return (
    <div className="mx-5 mb-4 rounded-xl border border-slate-200 bg-surface-muted p-4">
      <div className="flex items-center gap-2">
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 17l-5 4V6a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H9z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-sm font-bold text-ink-soft">{name} responded</span>
        <span className="text-xs text-ink-faint">· {formatDate(date)}</span>
      </div>
      <p className="mt-1.5 text-sm text-ink-soft">{body}</p>
    </div>
  )
}
