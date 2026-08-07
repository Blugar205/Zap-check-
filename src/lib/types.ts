// ---------------------------------------------------------------------------
// Reputable — core domain types
// ---------------------------------------------------------------------------

export type AccountType = 'employee' | 'business'

/** The five things employers rate a worker on. */
export type EmployeeRatingCategory =
  | 'reliability'
  | 'workQuality'
  | 'attitude'
  | 'communication'
  | 'teamwork'

/** The five things workers rate an employer on. */
export type BusinessRatingCategory =
  | 'management'
  | 'workEnvironment'
  | 'compensation'
  | 'culture'
  | 'growth'

export type RatingCategory = EmployeeRatingCategory | BusinessRatingCategory

export const EMPLOYEE_CATEGORIES: { key: EmployeeRatingCategory; label: string; hint: string }[] = [
  { key: 'reliability', label: 'Reliability', hint: 'Attendance, punctuality, follow-through' },
  { key: 'workQuality', label: 'Work Quality', hint: 'Craftsmanship and accuracy of output' },
  { key: 'attitude', label: 'Attitude', hint: 'Professionalism and demeanor on the job' },
  { key: 'communication', label: 'Communication', hint: 'Clarity, responsiveness, updates' },
  { key: 'teamwork', label: 'Teamwork', hint: 'Collaboration and reliability for the crew' },
]

export const BUSINESS_CATEGORIES: { key: BusinessRatingCategory; label: string; hint: string }[] = [
  { key: 'management', label: 'Management', hint: 'Leadership, fairness, and support' },
  { key: 'workEnvironment', label: 'Work Environment', hint: 'Safety, facilities, and conditions' },
  { key: 'compensation', label: 'Compensation', hint: 'Pay, benefits, and timeliness' },
  { key: 'culture', label: 'Culture', hint: 'Respect, values, and day-to-day feel' },
  { key: 'growth', label: 'Growth', hint: 'Training and advancement opportunity' },
]

export interface Skill {
  name: string
  /** Endorsement count — social proof for a skill. */
  endorsements: number
}

export interface WorkHistoryItem {
  id: string
  title: string
  org: string
  orgId?: string
  start: string
  end: string // "Present" allowed
  summary: string
}

export interface EmployeeProfile {
  id: string
  type: 'employee'
  name: string
  headline: string
  location: string
  avatarColor: string
  initials: string
  trade: string
  openToWork: boolean
  verified: boolean
  about: string
  skills: Skill[]
  history: WorkHistoryItem[]
  memberSince: string
}

export interface BusinessProfile {
  id: string
  type: 'business'
  name: string
  headline: string
  location: string
  avatarColor: string
  initials: string
  industry: string
  size: string
  hiring: boolean
  verified: boolean
  about: string
  openRoles: { id: string; title: string; type: string; pay: string }[]
  memberSince: string
}

export type Profile = EmployeeProfile | BusinessProfile

export type ReviewStatus =
  | 'published' // live and uncontested
  | 'awaiting_response' // subject has been notified, may respond
  | 'disputed' // subject formally challenged the review
  | 'resolved' // dispute reviewed and resolved
  | 'verified' // corroborated / backed by records

export interface ReviewResponse {
  authorId: string
  body: string
  date: string
}

export interface Dispute {
  reason: string
  detail: string
  date: string
  authorResponse?: ReviewResponse // the reviewer's rebuttal
  resolution?: string // outcome once resolved
  resolvedDate?: string
}

export interface Review {
  id: string
  /** Who wrote it. */
  authorId: string
  /** Who it is about. */
  subjectId: string
  /** 'business_to_employee' or 'employee_to_business'. */
  direction: 'business_to_employee' | 'employee_to_business'
  /** Job/relationship context. */
  relationship: string
  ratings: Record<string, number> // category -> 1..5
  title: string
  body: string
  wouldRecommend: boolean
  date: string
  status: ReviewStatus
  helpful: number
  response?: ReviewResponse // subject's public reply (non-dispute)
  dispute?: Dispute
}

export interface Notification {
  id: string
  icon: 'review' | 'dispute' | 'endorse' | 'view' | 'resolve'
  text: string
  date: string
  unread: boolean
}
