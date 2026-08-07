import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  businesses as seedBusinesses,
  employees as seedEmployees,
  notifications as seedNotifications,
  reviews as seedReviews,
} from '../data/seed'
import type { Notification, Profile, Review, ReviewStatus } from './types'

const STORAGE_KEY = 'reputable.state.v1'

interface PersistedState {
  reviews: Review[]
  notifications: Notification[]
  currentUserId: string | null
}

interface StoreValue {
  profiles: Profile[]
  reviews: Review[]
  notifications: Notification[]
  currentUser: Profile | null
  getProfile: (id: string) => Profile | undefined
  signIn: (id: string) => void
  signOut: () => void
  addReview: (r: Omit<Review, 'id' | 'date' | 'status' | 'helpful'>) => void
  respondToReview: (reviewId: string, body: string) => void
  disputeReview: (reviewId: string, reason: string, detail: string) => void
  resolveDispute: (reviewId: string, resolution: string) => void
  markHelpful: (reviewId: string) => void
  markAllNotificationsRead: () => void
  resetDemo: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

function loadPersisted(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as PersistedState
  } catch {
    return null
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const profiles = useMemo<Profile[]>(
    () => [...seedBusinesses, ...seedEmployees],
    [],
  )

  const persisted = loadPersisted()
  const [reviews, setReviews] = useState<Review[]>(persisted?.reviews ?? seedReviews)
  const [notifications, setNotifications] = useState<Notification[]>(
    persisted?.notifications ?? seedNotifications,
  )
  // Default demo persona: Steel City Tap Company (brad's business).
  const [currentUserId, setCurrentUserId] = useState<string | null>(
    persisted?.currentUserId ?? 'biz_steelcity',
  )

  useEffect(() => {
    const state: PersistedState = { reviews, notifications, currentUserId }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* ignore quota errors in demo */
    }
  }, [reviews, notifications, currentUserId])

  const getProfile = useCallback(
    (id: string) => profiles.find((p) => p.id === id),
    [profiles],
  )

  const pushNotification = useCallback((n: Omit<Notification, 'id' | 'date' | 'unread'>) => {
    setNotifications((prev) => [
      { ...n, id: 'n_' + Math.random().toString(36).slice(2, 9), date: todayISO(), unread: true },
      ...prev,
    ])
  }, [])

  const signIn = useCallback((id: string) => setCurrentUserId(id), [])
  const signOut = useCallback(() => setCurrentUserId(null), [])

  const addReview = useCallback<StoreValue['addReview']>(
    (r) => {
      const status: ReviewStatus =
        r.direction === 'business_to_employee' ? 'awaiting_response' : 'published'
      const review: Review = {
        ...r,
        id: 'rev_' + Math.random().toString(36).slice(2, 9),
        date: todayISO(),
        status,
        helpful: 0,
      }
      setReviews((prev) => [review, ...prev])
      pushNotification({
        icon: 'review',
        text:
          r.direction === 'business_to_employee'
            ? 'You published a review. The employee can now respond or challenge it.'
            : 'You published a review of an employer.',
      })
    },
    [pushNotification],
  )

  const respondToReview = useCallback<StoreValue['respondToReview']>(
    (reviewId, body) => {
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                status: r.status === 'awaiting_response' ? 'published' : r.status,
                response: { authorId: r.subjectId, body, date: todayISO() },
              }
            : r,
        ),
      )
    },
    [],
  )

  const disputeReview = useCallback<StoreValue['disputeReview']>(
    (reviewId, reason, detail) => {
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                status: 'disputed',
                dispute: { reason, detail, date: todayISO() },
              }
            : r,
        ),
      )
      pushNotification({
        icon: 'dispute',
        text: 'A review was challenged. It is now marked Disputed until reviewed.',
      })
    },
    [pushNotification],
  )

  const resolveDispute = useCallback<StoreValue['resolveDispute']>(
    (reviewId, resolution) => {
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId && r.dispute
            ? {
                ...r,
                status: 'resolved',
                dispute: { ...r.dispute, resolution, resolvedDate: todayISO() },
              }
            : r,
        ),
      )
      pushNotification({ icon: 'resolve', text: 'A dispute was marked resolved.' })
    },
    [pushNotification],
  )

  const markHelpful = useCallback((reviewId: string) => {
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, helpful: r.helpful + 1 } : r)),
    )
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
  }, [])

  const resetDemo = useCallback(() => {
    setReviews(seedReviews)
    setNotifications(seedNotifications)
    setCurrentUserId('biz_steelcity')
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
  }, [])

  const value: StoreValue = {
    profiles,
    reviews,
    notifications,
    currentUser: currentUserId ? getProfile(currentUserId) ?? null : null,
    getProfile,
    signIn,
    signOut,
    addReview,
    respondToReview,
    disputeReview,
    resolveDispute,
    markHelpful,
    markAllNotificationsRead,
    resetDemo,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
