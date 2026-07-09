import { describe, it, expect } from 'vitest'
import { rollingAverage } from './rating'

describe('rollingAverage', () => {
  it('a spot\'s first-ever review becomes the average as-is', () => {
    expect(rollingAverage(0, 0, 4)).toBe(4)
  })

  it('averages a new rating into an existing average', () => {
    // Two 5-star reviews already in, a 4-star comes in: (5*2 + 4) / 3 = 4.666...
    expect(rollingAverage(5, 2, 4)).toBeCloseTo(4.7, 5)
  })

  it('rounds to one decimal place', () => {
    // (4.5*3 + 5) / 4 = 4.625 -> rounds to 4.6
    expect(rollingAverage(4.5, 3, 5)).toBe(4.6)
  })

  it('a low rating pulls a high average down proportionally to review count', () => {
    const withFewReviews = rollingAverage(5, 1, 1)   // (5*1+1)/2 = 3
    const withManyReviews = rollingAverage(5, 99, 1) // (5*99+1)/100 = 4.96 -> 5.0
    expect(withFewReviews).toBe(3)
    expect(withManyReviews).toBeCloseTo(5.0, 1)
    expect(withManyReviews).toBeGreaterThan(withFewReviews)
  })
})
