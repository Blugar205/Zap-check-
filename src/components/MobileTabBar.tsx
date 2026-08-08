import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useStore } from '../lib/store'
import { WriteReviewModal } from './WriteReviewModal'

function Tab({
  to,
  label,
  icon,
  badge,
}: {
  to: string
  label: string
  icon: (active: boolean) => JSX.Element
  badge?: number
}) {
  return (
    <NavLink
      to={to}
      className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2"
    >
      {({ isActive }) => (
        <>
          <span className={isActive ? 'text-brand-600' : 'text-ink-faint'}>{icon(isActive)}</span>
          <span
            className={`text-[10px] font-semibold ${isActive ? 'text-brand-700' : 'text-ink-muted'}`}
          >
            {label}
          </span>
          {badge ? (
            <span className="absolute right-[22%] top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
              {badge}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  )
}

export function MobileTabBar() {
  const { currentUser, notifications } = useStore()
  const [writeOpen, setWriteOpen] = useState(false)
  const location = useLocation()
  const unread = notifications.filter((n) => n.unread).length
  if (!currentUser) return null

  const profileActive = location.pathname === `/profile/${currentUser.id}`

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md items-stretch px-2">
          <Tab
            to="/home"
            label="Home"
            icon={(a) => (
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                <path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          />
          <Tab
            to="/discover"
            label="Discover"
            icon={() => (
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-4-4" strokeLinecap="round" />
              </svg>
            )}
          />

          {/* Center raised FAB */}
          <div className="flex w-16 shrink-0 justify-center">
            <button
              onClick={() => setWriteOpen(true)}
              aria-label="Write a review"
              className="-mt-5 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-600/30 ring-4 ring-white active:scale-95"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <Tab
            to="/notifications"
            label="Alerts"
            badge={unread}
            icon={(a) => (
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                <path d="M6 8a6 6 0 1112 0c0 7 3 7 3 9H3c0-2 3-2 3-9M10 21a2 2 0 004 0" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          />
          {/* "You" — links to own profile */}
          <NavLink
            to={`/profile/${currentUser.id}`}
            className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2"
          >
            <span
              className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold text-white ${
                profileActive ? 'ring-2 ring-brand-500 ring-offset-1' : ''
              }`}
              style={{ backgroundColor: currentUser.avatarColor }}
            >
              {currentUser.initials}
            </span>
            <span className={`text-[10px] font-semibold ${profileActive ? 'text-brand-700' : 'text-ink-muted'}`}>
              You
            </span>
          </NavLink>
        </div>
      </nav>

      <WriteReviewModal open={writeOpen} onClose={() => setWriteOpen(false)} />
    </>
  )
}
