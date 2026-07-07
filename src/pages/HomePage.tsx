import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, SlidersHorizontal, Bell, LocateFixed } from 'lucide-react'
import { Shell } from '../components/layout/Shell'
import { SpotCard, MiniCard, SkeletonCard, SkeletonMini, SectionRow, Wordmark } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { getNearbySpots, searchSpots, getSavedSpotIds, saveSpot, unsaveSpot } from '../lib/firestore'
import { distanceKm, formatDistance } from '../lib/geo'
import { CATEGORIES, SEED_SPOTS } from '../lib/data'
import type { Spot, Category, GeoPoint } from '../types'

export function HomePage() {
  const nav = useNavigate()
  const { user } = useAuth()
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [query, setQuery] = useState('')
  const [spots, setSpots] = useState<Spot[]>([])
  const [loading, setLoading] = useState(true)
  const [searchResults, setSearchResults] = useState<Spot[] | null>(null)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null)
  const [locationStatus, setLocationStatus] = useState<'pending' | 'granted' | 'unavailable'>('pending')

  const requestLocation = () => {
    if (!navigator.geolocation) { setLocationStatus('unavailable'); return }
    setLocationStatus('pending')
    navigator.geolocation.getCurrentPosition(
      pos => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLocationStatus('granted')
      },
      () => setLocationStatus('unavailable'),
      { timeout: 8000 }
    )
  }

  // Try once, quietly, when Discover first opens — if location was already
  // granted earlier (e.g. from posting a spot), this resolves instantly with
  // no prompt. If it's denied or times out, the feed still works fine sorted
  // by rating; a small "Enable location" link lets people retry any time.
  useEffect(() => {
    requestLocation()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!user) { setSavedIds(new Set()); return }
    getSavedSpotIds(user.uid)
      .then(ids => setSavedIds(new Set(ids)))
      .catch(err => console.error(err))
  }, [user])

  const handleToggleSave = (e: React.MouseEvent, spotId: string) => {
    e.stopPropagation() // don't also open the spot
    if (!user) { nav('/profile'); return }
    const isSaved = savedIds.has(spotId)
    setSavedIds(prev => { // optimistic
      const next = new Set(prev)
      if (isSaved) next.delete(spotId)
      else next.add(spotId)
      return next
    })
    const revert = () => setSavedIds(prev => {
      const next = new Set(prev)
      if (isSaved) next.add(spotId)
      else next.delete(spotId)
      return next
    })
    const op = isSaved ? unsaveSpot(user.uid, spotId) : saveSpot(user.uid, spotId)
    op.catch(err => { console.error(err); revert() })
  }

  useEffect(() => {
    setLoading(true)
    getNearbySpots(category, 20, userLocation ?? undefined)
      .then(d => setSpots(d.length > 0 ? d : (SEED_SPOTS as unknown as Spot[])))
      .catch(() => setSpots(SEED_SPOTS as unknown as Spot[]))
      .finally(() => setLoading(false))
  }, [category, userLocation])

  useEffect(() => {
    if (!query.trim()) { setSearchResults(null); return }
    const t = setTimeout(async () => {
      const res = await searchSpots(query).catch(() =>
        (SEED_SPOTS as unknown as Spot[]).filter(s =>
          s.name.toLowerCase().includes(query.toLowerCase()) ||
          s.barangay.toLowerCase().includes(query.toLowerCase())
        )
      )
      setSearchResults(res)
    }, 320)
    return () => clearTimeout(t)
  }, [query])

  const displayed = searchResults ?? spots
  const featured = displayed[0]
  const rest = displayed.slice(1)
  const distanceFor = (spot: Spot) =>
    userLocation ? formatDistance(distanceKm(userLocation, spot.coords)) : undefined

  return (
    <Shell>
      {/* Top bar */}
      <div
        className="flex items-center justify-between px-[18px] pt-4 pb-3.5"
        style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}
      >
        <Wordmark size={15} />
        <div className="flex items-center gap-2">
          <button className="btn-icon" aria-label="Notifications">
            <Bell size={15} strokeWidth={1.8} />
          </button>
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt="avatar"
              className="w-[30px] h-[30px] rounded-full object-cover cursor-pointer"
              style={{ border: '0.5px solid rgba(255,255,255,0.1)' }}
              onClick={() => nav('/profile')}
            />
          ) : (
            <button
              onClick={() => nav('/profile')}
              className="w-[30px] h-[30px] rounded-full flex items-center justify-center text-[11px] font-semibold cursor-pointer border-0"
              style={{ background: 'rgba(232,98,42,0.12)', color: '#E8622A' }}
              aria-label="Profile"
            >
              {user?.displayName?.[0] ?? 'G'}
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      <div
        className="flex gap-2 px-[18px] py-2.5"
        style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}
      >
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute left-[11px] top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: '#3E4047' }}
          />
          <input
            className="field-input pl-[34px]"
            type="text"
            placeholder="Search spots, barangay, dish…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        <button className="btn-icon" aria-label="Filters">
          <SlidersHorizontal size={15} strokeWidth={1.8} />
        </button>
      </div>

      {/* Category chips */}
      <div
        className="flex gap-1.5 px-[18px] py-2.5 overflow-x-auto"
        style={{ scrollbarWidth: 'none', borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}
      >
        {CATEGORIES.map(c => (
          <button
            key={c.id}
            className={`chip ${category === c.id ? 'active' : ''}`}
            onClick={() => { setCategory(c.id as Category | 'all'); setSearchResults(null); setQuery('') }}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Feed */}
      <div className="px-[18px] pt-4">
        {searchResults !== null ? (
          <>
            <SectionRow
              title={`${searchResults.length} result${searchResults.length !== 1 ? 's' : ''}`}
              action="Clear"
              onAction={() => { setQuery(''); setSearchResults(null) }}
            />
            {searchResults.map(s => (
              <SpotCard
                key={s.id}
                spot={s}
                onClick={() => nav(`/spot/${s.id}`)}
                saved={savedIds.has(s.id)}
                onToggleSave={(e) => handleToggleSave(e, s.id)}
                distance={distanceFor(s)}
              />
            ))}
            {searchResults.length === 0 && (
              <EmptyState message="No spots match your search." cta="Post a find" onCta={() => nav('/post')} />
            )}
          </>
        ) : loading ? (
          <>
            <SkeletonCard />
            <div className="grid grid-cols-2 gap-2">
              <SkeletonMini /><SkeletonMini />
              <SkeletonMini /><SkeletonMini />
            </div>
          </>
        ) : (
          <>
            {featured && (
              <>
                <SectionRow title={userLocation ? 'Near you' : 'Top rated'} action="See map" onAction={() => nav('/map')} />
                {locationStatus === 'unavailable' && (
                  <button
                    onClick={requestLocation}
                    className="flex items-center gap-1.5 mb-2.5 border-0 bg-transparent cursor-pointer p-0"
                    style={{ color: '#6B6C70' }}
                  >
                    <LocateFixed size={11} strokeWidth={2} />
                    <span className="text-[11px]">Enable location to sort by distance</span>
                  </button>
                )}
                <SpotCard
                  spot={featured}
                  onClick={() => nav(`/spot/${featured.id}`)}
                  saved={savedIds.has(featured.id)}
                  onToggleSave={(e) => handleToggleSave(e, featured.id)}
                  distance={distanceFor(featured)}
                />
              </>
            )}
            {rest.length > 0 && (
              <>
                <SectionRow title="More nearby" action="View all" />
                <div className="grid grid-cols-2 gap-2 pb-4">
                  {rest.map(s => (
                    <MiniCard key={s.id} spot={s} onClick={() => nav(`/spot/${s.id}`)} distance={distanceFor(s)} />
                  ))}
                </div>
              </>
            )}
            {displayed.length === 0 && (
              <EmptyState
                message="No spots in this category yet."
                cta="Be the first to post one"
                onCta={() => nav('/post')}
              />
            )}
          </>
        )}
      </div>
    </Shell>
  )
}

function EmptyState({ message, cta, onCta }: { message: string; cta: string; onCta: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
      <div
        className="w-12 h-12 rounded-xl flex items-center justify-center mb-1"
        style={{ background: 'rgba(255,255,255,0.04)', border: '0.5px solid rgba(255,255,255,0.08)' }}
      >
        <Search size={20} style={{ color: '#3E4047' }} />
      </div>
      <p className="text-[14px] font-medium" style={{ color: '#EFEFED' }}>{message}</p>
      <button
        onClick={onCta}
        className="btn-primary"
        style={{ paddingLeft: 20, paddingRight: 20 }}
      >
        {cta}
      </button>
    </div>
  )
}
