import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { overallRating, reviewsAbout } from '../lib/ratings'
import type { AccountType, Profile } from '../lib/types'
import { ProfileResultCard } from '../components/ProfileResultCard'

type SortKey = 'rating' | 'reviews' | 'name'

export default function Discover() {
  const { profiles, reviews } = useStore()
  const [params, setParams] = useSearchParams()
  const initialQ = params.get('q') ?? ''

  const [query, setQuery] = useState(initialQ)
  const [tab, setTab] = useState<AccountType>('employee')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [minRating, setMinRating] = useState(0)
  const [sort, setSort] = useState<SortKey>('rating')

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = profiles.filter((p) => p.type === tab)

    if (q) {
      list = list.filter((p) => {
        const hay = [
          p.name,
          p.headline,
          p.location,
          p.type === 'employee' ? p.trade + ' ' + p.skills.map((s) => s.name).join(' ') : p.industry,
        ]
          .join(' ')
          .toLowerCase()
        return hay.includes(q)
      })
    }

    if (availableOnly) {
      list = list.filter((p) => (p.type === 'employee' ? p.openToWork : p.hiring))
    }

    if (minRating > 0) {
      list = list.filter((p) => overallRating(reviews, p.id) >= minRating)
    }

    return [...list].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'reviews') return reviewsAbout(reviews, b.id).length - reviewsAbout(reviews, a.id).length
      return overallRating(reviews, b.id) - overallRating(reviews, a.id)
    })
  }, [profiles, reviews, tab, query, availableOnly, minRating, sort])

  function onSearchChange(v: string) {
    setQuery(v)
    setParams(v.trim() ? { q: v.trim() } : {}, { replace: true })
  }

  return (
    <div className="container-app py-8">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-extrabold text-ink">Discover</h1>
        <p className="mt-2 text-ink-muted">
          Search accountable professionals and businesses. Try “sander”, “printer”, or a city.
        </p>
      </div>

      {/* Search */}
      <div className="mx-auto mt-6 max-w-2xl">
        <div className="relative">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4-4" strokeLinecap="round" />
          </svg>
          <input
            autoFocus
            value={query}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={tab === 'employee' ? 'Search by trade, skill, name, or city' : 'Search by industry, name, or city'}
            className="w-full rounded-full border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-[15px] shadow-card focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="mx-auto mt-6 flex max-w-2xl justify-center">
        <div className="inline-flex rounded-full border border-slate-200 bg-white p-1">
          {(['employee', 'business'] as AccountType[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-full px-5 py-1.5 text-sm font-semibold transition ${
                tab === t ? 'bg-brand-600 text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t === 'employee' ? 'Professionals' : 'Businesses'}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <button
          onClick={() => setAvailableOnly((v) => !v)}
          className={`chip cursor-pointer ${availableOnly ? 'border-brand-300 bg-brand-50 text-brand-700' : ''}`}
        >
          {tab === 'employee' ? 'Open to work' : 'Currently hiring'}
        </button>
        {[4.5, 4, 3].map((r) => (
          <button
            key={r}
            onClick={() => setMinRating((cur) => (cur === r ? 0 : r))}
            className={`chip cursor-pointer ${minRating === r ? 'border-brand-300 bg-brand-50 text-brand-700' : ''}`}
          >
            {r}★ & up
          </button>
        ))}
        <div className="mx-1 h-5 w-px bg-slate-200" />
        <label className="flex items-center gap-2 text-xs text-ink-muted">
          Sort
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-ink-soft focus:outline-none"
          >
            <option value="rating">Highest rated</option>
            <option value="reviews">Most reviewed</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </label>
      </div>

      {/* Results */}
      <p className="mx-auto mt-6 max-w-5xl px-1 text-sm text-ink-muted">
        {results.length} {tab === 'employee' ? 'professional' : 'business'}
        {results.length === 1 ? '' : 's'}
      </p>
      <div className="mx-auto mt-2 grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((p: Profile) => (
          <ProfileResultCard key={p.id} profile={p} />
        ))}
      </div>

      {results.length === 0 && (
        <div className="mx-auto mt-10 max-w-md text-center">
          <p className="text-lg font-bold text-ink">No matches</p>
          <p className="mt-1 text-sm text-ink-muted">
            Try a different term or clear your filters.
          </p>
        </div>
      )}
    </div>
  )
}
