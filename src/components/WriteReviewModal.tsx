import { useMemo, useState } from 'react'
import { useStore } from '../lib/store'
import {
  BUSINESS_CATEGORIES,
  EMPLOYEE_CATEGORIES,
  type Profile,
} from '../lib/types'
import { Avatar } from './Avatar'
import { Modal } from './Modal'
import { StarInput } from './Stars'

export function WriteReviewModal({
  open,
  onClose,
  presetSubjectId,
}: {
  open: boolean
  onClose: () => void
  presetSubjectId?: string
}) {
  const { currentUser, profiles, addReview } = useStore()
  const reviewingType = currentUser?.type === 'business' ? 'employee' : 'business'
  const categories = reviewingType === 'employee' ? EMPLOYEE_CATEGORIES : BUSINESS_CATEGORIES

  const candidates = useMemo(
    () => profiles.filter((p) => p.type === reviewingType && p.id !== currentUser?.id),
    [profiles, reviewingType, currentUser?.id],
  )

  const [subjectId, setSubjectId] = useState(presetSubjectId ?? '')
  const [relationship, setRelationship] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [recommend, setRecommend] = useState(true)
  const [ratings, setRatings] = useState<Record<string, number>>({})

  // keep preset in sync when opened from a profile
  const effectiveSubject = presetSubjectId ?? subjectId

  function reset() {
    setSubjectId('')
    setRelationship('')
    setTitle('')
    setBody('')
    setRecommend(true)
    setRatings({})
  }

  const allRated = categories.every((c) => ratings[c.key])
  const canSubmit = effectiveSubject && title.trim() && body.trim() && allRated

  if (!currentUser) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Write a review"
      subtitle={
        reviewingType === 'employee'
          ? 'Review a worker you have employed or contracted.'
          : 'Review a company you have worked for.'
      }
      maxWidth="max-w-2xl"
    >
      {/* Subject picker */}
      {!presetSubjectId && (
        <div className="mb-4">
          <label className="label">Who are you reviewing?</label>
          <div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto pr-1">
            {candidates.map((p: Profile) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSubjectId(p.id)}
                className={`flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                  subjectId === p.id
                    ? 'border-brand-400 bg-brand-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <Avatar profile={p} size={36} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{p.name}</p>
                  <p className="truncate text-xs text-ink-muted">{p.headline}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Relationship */}
      <div className="mb-4">
        <label className="label">Working relationship</label>
        <input
          className="input"
          placeholder="e.g. Screen Printer · Mar 2025 – Present"
          value={relationship}
          onChange={(e) => setRelationship(e.target.value)}
        />
      </div>

      {/* Category ratings */}
      <div className="mb-4 rounded-xl border border-slate-200 p-4">
        <p className="mb-2 text-sm font-bold text-ink-soft">Rate each area</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {categories.map((c) => (
            <div key={c.key} className="flex items-center justify-between gap-2 rounded-lg px-1 py-1.5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{c.label}</p>
                <p className="truncate text-xs text-ink-faint">{c.hint}</p>
              </div>
              <div className="shrink-0">
                <StarInput
                  value={ratings[c.key] ?? 0}
                  onChange={(v) => setRatings((r) => ({ ...r, [c.key]: v }))}
                  size={20}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Title + body */}
      <div className="mb-4">
        <label className="label">Headline</label>
        <input
          className="input"
          placeholder="Sum it up in one line"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="mb-4">
        <label className="label">Your review</label>
        <textarea
          className="input min-h-[120px]"
          placeholder="Be specific and fair. Facts and examples make a review credible — and harder to dispute."
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>

      {/* Recommend toggle */}
      <div className="mb-5 flex items-center gap-2">
        <span className="text-sm font-semibold text-ink-soft">Would you recommend?</span>
        <div className="inline-flex rounded-full border border-slate-200 p-0.5">
          <button
            type="button"
            onClick={() => setRecommend(true)}
            className={`rounded-full px-4 py-1 text-sm font-semibold ${
              recommend ? 'bg-brand-600 text-white' : 'text-ink-muted'
            }`}
          >
            Yes
          </button>
          <button
            type="button"
            onClick={() => setRecommend(false)}
            className={`rounded-full px-4 py-1 text-sm font-semibold ${
              !recommend ? 'bg-rose-600 text-white' : 'text-ink-muted'
            }`}
          >
            No
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-ink-faint">
          {reviewingType === 'employee'
            ? 'The worker will be able to respond or challenge this.'
            : 'The company will be able to respond to this.'}
        </p>
        <div className="flex gap-2">
          <button className="btn-secondary btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary btn-sm"
            disabled={!canSubmit}
            onClick={() => {
              addReview({
                authorId: currentUser.id,
                subjectId: effectiveSubject,
                direction:
                  reviewingType === 'employee' ? 'business_to_employee' : 'employee_to_business',
                relationship: relationship.trim() || 'Working relationship',
                ratings,
                title: title.trim(),
                body: body.trim(),
                wouldRecommend: recommend,
              })
              reset()
              onClose()
            }}
          >
            Publish review
          </button>
        </div>
      </div>
    </Modal>
  )
}
