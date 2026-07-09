/**
 * Rolls a new rating into an existing average, rounded to one decimal place.
 * Pulled out of lib/firestore.ts as a pure function so the actual math can
 * be unit tested without touching Firestore.
 */
export function rollingAverage(currentAvg: number, currentCount: number, newRating: number): number {
  const newAvg = (currentAvg * currentCount + newRating) / (currentCount + 1)
  return Math.round(newAvg * 10) / 10
}
