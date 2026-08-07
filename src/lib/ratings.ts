import type { Review } from './types'

/** Average of a single review's category ratings. */
export function reviewAverage(review: Review): number {
  const vals = Object.values(review.ratings)
  if (!vals.length) return 0
  return vals.reduce((a, b) => a + b, 0) / vals.length
}

/** Reviews written ABOUT a given profile. */
export function reviewsAbout(reviews: Review[], subjectId: string): Review[] {
  return reviews
    .filter((r) => r.subjectId === subjectId)
    .sort((a, b) => b.date.localeCompare(a.date))
}

/** Reviews written BY a given profile. */
export function reviewsBy(reviews: Review[], authorId: string): Review[] {
  return reviews
    .filter((r) => r.authorId === authorId)
    .sort((a, b) => b.date.localeCompare(a.date))
}

/** Overall star average across all reviews about a profile. */
export function overallRating(reviews: Review[], subjectId: string): number {
  const list = reviewsAbout(reviews, subjectId)
  if (!list.length) return 0
  const sum = list.reduce((acc, r) => acc + reviewAverage(r), 0)
  return sum / list.length
}

/** Per-category averages across all reviews about a profile. */
export function categoryAverages(
  reviews: Review[],
  subjectId: string,
): Record<string, number> {
  const list = reviewsAbout(reviews, subjectId)
  const totals: Record<string, { sum: number; n: number }> = {}
  for (const r of list) {
    for (const [k, v] of Object.entries(r.ratings)) {
      totals[k] = totals[k] || { sum: 0, n: 0 }
      totals[k].sum += v
      totals[k].n += 1
    }
  }
  const out: Record<string, number> = {}
  for (const [k, { sum, n }] of Object.entries(totals)) out[k] = n ? sum / n : 0
  return out
}

/** Percentage of reviews about a profile that recommend them. */
export function recommendRate(reviews: Review[], subjectId: string): number {
  const list = reviewsAbout(reviews, subjectId)
  if (!list.length) return 0
  return Math.round((list.filter((r) => r.wouldRecommend).length / list.length) * 100)
}

export function formatDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
