import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import { Logo } from './Logo'
import { Avatar } from './Avatar'
import { WriteReviewModal } from './WriteReviewModal'

const DEMO_PERSONAS = [
  { id: 'biz_steelcity', label: 'Steel City Tap Company', role: 'Business account' },
  { id: 'emp_marcus', label: 'Marcus Reyes', role: 'Employee account' },
]

function NavItem({ to, label, icon }: { to: string; label: string; icon: JSX.Element }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center gap-0.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:text-sm ${
          isActive ? 'text-brand-700' : 'text-ink-muted hover:text-ink'
        }`
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  )
}

export function Navbar() {
  const { currentUser, notifications, signIn, signOut } = useStore()
  const [menuOpen, setMenuOpen] = useState(false)
  const [writeOpen, setWriteOpen] = useState(false)
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const unread = notifications.filter((n) => n.unread).length

  function submitSearch(e: React.FormEvent) {
    e.preventDefault()
    navigate(`/discover${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="container-app flex h-16 items-center gap-3 sm:gap-5">
        <Logo to="/home" />

        <form onSubmit={submitSearch} className="relative hidden max-w-xs flex-1 md:block">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4-4" strokeLinecap="round" />
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people & businesses"
            className="w-full rounded-full border border-slate-200 bg-surface-muted py-2 pl-9 pr-4 text-sm focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </form>

        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          {/* Desktop primary nav — on mobile these live in the bottom tab bar */}
          <div className="hidden items-center gap-1 lg:flex">
            <NavItem
              to="/home"
              label="Home"
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
            />
            <NavItem
              to="/discover"
              label="Discover"
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M21 21l-4-4" strokeLinecap="round" />
                </svg>
              }
            />
            <NavItem
              to="/reviews"
              label="Reviews"
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5L12 3z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
            />
            <NavItem
              to="/notifications"
              label="Alerts"
              icon={
                <span className="relative">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M6 8a6 6 0 1112 0c0 7 3 7 3 9H3c0-2 3-2 3-9M10 21a2 2 0 004 0" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {unread > 0 && (
                    <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unread}
                    </span>
                  )}
                </span>
              }
            />
          </div>

          {/* Mobile search shortcut */}
          <button
            onClick={() => navigate('/discover')}
            aria-label="Search"
            className="grid h-10 w-10 place-items-center rounded-full text-ink-muted hover:bg-surface-sunken md:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4-4" strokeLinecap="round" />
            </svg>
          </button>

          <button onClick={() => setWriteOpen(true)} className="btn-primary btn-sm ml-1 hidden lg:inline-flex">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Review
          </button>

          {/* Account menu */}
          <div className="relative ml-1">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-1 rounded-full p-0.5 hover:ring-2 hover:ring-brand-200"
            >
              {currentUser && <Avatar profile={currentUser} size={34} />}
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-12 z-20 w-64 animate-scale-in rounded-2xl border border-slate-200 bg-white p-2 shadow-pop">
                  {currentUser && (
                    <Link
                      to={`/profile/${currentUser.id}`}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-muted"
                    >
                      <Avatar profile={currentUser} size={40} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">{currentUser.name}</p>
                        <p className="text-xs text-brand-700">View your profile</p>
                      </div>
                    </Link>
                  )}
                  <div className="my-2 border-t border-slate-100" />
                  <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-ink-faint">
                    Switch demo account
                  </p>
                  {DEMO_PERSONAS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        signIn(p.id)
                        setMenuOpen(false)
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-sm hover:bg-surface-muted ${
                        currentUser?.id === p.id ? 'text-brand-700' : 'text-ink-soft'
                      }`}
                    >
                      <span>
                        <span className="block font-semibold">{p.label}</span>
                        <span className="block text-xs text-ink-faint">{p.role}</span>
                      </span>
                      {currentUser?.id === p.id && (
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  ))}
                  <div className="my-2 border-t border-slate-100" />
                  <button
                    onClick={() => {
                      signOut()
                      setMenuOpen(false)
                      navigate('/')
                    }}
                    className="w-full rounded-xl px-2 py-2 text-left text-sm font-semibold text-ink-soft hover:bg-surface-muted"
                  >
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </nav>
      </div>

      <WriteReviewModal open={writeOpen} onClose={() => setWriteOpen(false)} />
    </header>
  )
}
