import { useEffect } from 'react'
import { useStore } from '../lib/store'
import { formatDate } from '../lib/ratings'
import type { Notification } from '../lib/types'

const ICON: Record<Notification['icon'], JSX.Element> = {
  review: (
    <path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5L12 3z" strokeLinecap="round" strokeLinejoin="round" />
  ),
  dispute: (
    <path d="M12 9v4m0 4h.01M10.3 3.9l-8 13.9A2 2 0 004 21h16a2 2 0 001.7-3.2l-8-13.9a2 2 0 00-3.4 0z" strokeLinecap="round" strokeLinejoin="round" />
  ),
  endorse: <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />,
  view: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  resolve: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12l3 3 5-5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
}

const ICON_BG: Record<Notification['icon'], string> = {
  review: 'bg-amber-50 text-amber-600',
  dispute: 'bg-rose-50 text-rose-600',
  endorse: 'bg-brand-50 text-brand-600',
  view: 'bg-sky-50 text-sky-600',
  resolve: 'bg-sky-50 text-sky-600',
}

export default function Notifications() {
  const { notifications, markAllNotificationsRead } = useStore()

  useEffect(() => {
    const t = setTimeout(markAllNotificationsRead, 1200)
    return () => clearTimeout(t)
  }, [markAllNotificationsRead])

  return (
    <div className="container-app py-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-extrabold text-ink">Notifications</h1>
        <p className="text-ink-muted">Activity on your reviews, profile, and disputes.</p>

        <div className="mt-6 space-y-2">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`card flex items-start gap-3 p-4 ${n.unread ? 'ring-1 ring-brand-100' : ''}`}
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${ICON_BG[n.icon]}`}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                  {ICON[n.icon]}
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink-soft">{n.text}</p>
                <p className="mt-0.5 text-xs text-ink-faint">{formatDate(n.date)}</p>
              </div>
              {n.unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
