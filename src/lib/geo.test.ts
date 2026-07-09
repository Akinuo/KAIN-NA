import { describe, it, expect } from 'vitest'
import { distanceKm, formatDistance } from './geo'

describe('distanceKm', () => {
  it('returns 0 for identical points', () => {
    const p = { lat: 14.5995, lng: 120.9842 }
    expect(distanceKm(p, p)).toBeCloseTo(0, 6)
  })

  it('matches a known real-world distance (Manila to Quezon City ~ 9-10km)', () => {
    const manila = { lat: 14.5995, lng: 120.9842 }
    const quezonCity = { lat: 14.6760, lng: 121.0437 }
    const km = distanceKm(manila, quezonCity)
    expect(km).toBeGreaterThan(8)
    expect(km).toBeLessThan(12)
  })

  it('is symmetric regardless of argument order', () => {
    const a = { lat: 14.5547, lng: 121.0244 }
    const b = { lat: 14.5176, lng: 121.0509 }
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 9)
  })

  it('handles the equator/prime-meridian origin without NaN', () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 0 })).toBe(0)
  })
})

describe('formatDistance', () => {
  it('formats sub-kilometer distances in meters', () => {
    expect(formatDistance(0.35)).toBe('350 m away')
  })

  it('formats distances under 10km with one decimal', () => {
    expect(formatDistance(2.4)).toBe('2.4 km away')
  })

  it('formats distances 10km and over as whole numbers', () => {
    expect(formatDistance(15.7)).toBe('16 km away')
  })

  it('treats exactly 1km as kilometers, not meters', () => {
    expect(formatDistance(1)).toBe('1.0 km away')
  })
})
