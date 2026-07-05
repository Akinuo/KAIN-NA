import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { createRoot, type Root } from 'react-dom/client'
import {
  Home, Plus, Bookmark, User, X, LocateFixed,
  Flame, Egg, Fish, CupSoda, IceCreamBowl, Soup, CakeSlice, UtensilsCrossed,
} from 'lucide-react'
import mapboxgl from 'mapbox-gl'
import { RatingPill, Dot, Wordmark } from '../components/ui'
import { subscribeToSpots } from '../lib/firestore'
import { SEED_SPOTS, CATEGORIES } from '../lib/data'
import { MAPBOX_TOKEN, MAPBOX_STYLE, DEFAULT_CENTER, DEFAULT_ZOOM } from '../lib/mapbox'
import type { Spot, Category } from '../types'

mapboxgl.accessToken = MAPBOX_TOKEN

// Each food category gets its own glyph inside the pin — a spot's category is
// real, meaningful information, so the map communicates it at a glance instead
// of every pin being an identical dot.
const CATEGORY_ICON: Record<Category, typeof Flame> = {
  'bbq-isaw': Flame,
  'kwek-kwek': Egg,
  fishball: Fish,
  taho: CupSoda,
  'halo-halo': IceCreamBowl,
  carinderia: Soup,
  dessert: CakeSlice,
  other: UtensilsCrossed,
}

interface MarkerEntry {
  marker: mapboxgl.Marker
  spot: Spot
  root: Root
}

// ── Marker factory ────────────────────────────────────────────────────────────
// Returns a DOM element styled as our custom pin, with a small React root
// mounted inside it rendering the category glyph.
// `isNew` = true triggers a brief pulse animation for freshly added spots.

function createMarkerEl(category: Category, isNew: boolean): { el: HTMLDivElement; root: Root } {
  const el = document.createElement('div')
  el.style.cssText = `
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: #17191D;
    border: 1.5px solid rgba(232,98,42,0.55);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: transform 0.18s cubic-bezier(.34,1.56,.64,1), border-color 0.15s;
    box-shadow: 0 2px 14px rgba(0,0,0,0.55);
    position: relative;
  `

  const iconHost = document.createElement('div')
  iconHost.style.cssText = 'display:flex;align-items:center;justify-content:center;color:#E8622A;line-height:0;'
  el.appendChild(iconHost)

  const root = createRoot(iconHost)
  const Icon = CATEGORY_ICON[category] ?? UtensilsCrossed
  root.render(<Icon size={15} strokeWidth={2} />)

  // Pulse ring for new spots
  if (isNew) {
    const ring = document.createElement('div')
    ring.style.cssText = `
      position: absolute;
      inset: -6px;
      border-radius: 50%;
      border: 2px solid rgba(232,98,42,0.6);
      animation: kn-pulse 1.2s ease-out 3;
      pointer-events: none;
    `
    el.appendChild(ring)

    // Inject keyframe once
    if (!document.getElementById('kn-pulse-style')) {
      const style = document.createElement('style')
      style.id = 'kn-pulse-style'
      style.textContent = `
        @keyframes kn-pulse {
          0%   { transform: scale(0.8); opacity: 0.9; }
          100% { transform: scale(1.8); opacity: 0; }
        }
      `
      document.head.appendChild(style)
    }
  }

  return { el, root }
}

function setMarkerActive(el: HTMLElement, active: boolean) {
  el.style.transform = active ? 'scale(1.35)' : 'scale(1)'
  el.style.borderColor = active ? '#E8622A' : 'rgba(232,98,42,0.55)'
}

// ── MapPage ───────────────────────────────────────────────────────────────────

export function MapPage() {
  const nav = useNavigate()
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef       = useRef<mapboxgl.Map | null>(null)
  // Map of spotId → { marker, spot, root }
  const markerMapRef = useRef<Record<string, MarkerEntry>>({})
  const activeIdRef  = useRef<string | null>(null)
  // IDs we've already placed on the map at some point this session. Populated
  // the moment Firestore data arrives (see subscription effect below) so that
  // "is this spot new" is answered by the data layer, not by whatever order
  // the map's own 'load' event happens to fire in relative to Firestore.
  const seenIdsRef   = useRef<Set<string>>(new Set())

  const [spots, setSpots]       = useState<Spot[]>([])
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [selected, setSelected] = useState<Spot | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [locating, setLocating] = useState(false)

  // ── Real-time Firestore subscription ───────────────────────────────────────
  // Subscribed exactly once for the life of the component, independent of
  // map-readiness. Whatever arrives in the FIRST snapshot is "already there";
  // only spots that show up in a later snapshot are treated as genuinely new.
  useEffect(() => {
    let isFirstSnapshot = true

    const unsub = subscribeToSpots(
      (incoming) => {
        const list = incoming.length > 0 ? incoming : (SEED_SPOTS as unknown as Spot[])
        if (isFirstSnapshot) {
          list.forEach(s => seenIdsRef.current.add(s.id))
          isFirstSnapshot = false
        }
        setSpots(list)
      },
      () => setSpots(SEED_SPOTS as unknown as Spot[])
    )

    return () => unsub()
  }, [])

  // ── Init map ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: MAPBOX_STYLE,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: false,
    })

    map.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      'bottom-right'
    )

    map.on('load', () => setMapReady(true))
    map.on('click', () => {
      clearSelection()
    })

    mapRef.current = map
    return () => {
      Object.values(markerMapRef.current).forEach(({ marker, root }) => {
        marker.remove()
        queueMicrotask(() => root.unmount())
      })
      markerMapRef.current = {}
      map.remove()
      mapRef.current = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Sync markers whenever the spot list OR map-readiness changes ──────────
  // Both conditions are re-checked together every time either one changes, so
  // there's no window where fresh Firestore data arrives before the map is
  // ready (or vice versa) and silently gets dropped on the floor.
  useEffect(() => {
    if (!mapReady || !mapRef.current) return
    syncMarkers(spots)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots, mapReady])

  // ── Category filter: show/hide markers ────────────────────────────────────
  useEffect(() => {
    Object.values(markerMapRef.current).forEach(({ marker, spot }) => {
      const el = marker.getElement()
      const visible = category === 'all' || spot.category === category
      el.style.display = visible ? 'flex' : 'none'
    })

    // Deselect if selected spot is filtered out
    if (selected && category !== 'all' && selected.category !== category) {
      clearSelection()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category])

  // ── Sync markers ────────────────────────────────────────────────────────────
  const syncMarkers = useCallback((allSpots: Spot[]) => {
    const map = mapRef.current
    if (!map) return

    const incomingIds = new Set(allSpots.map(s => s.id))

    allSpots.forEach(spot => {
      const lat = spot.coords?.lat
      const lng = spot.coords?.lng
      // Guard against malformed/missing coordinates instead of letting a bad
      // doc silently break marker placement (or crash mapbox-gl).
      if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        console.warn(`Spot "${spot.name}" (${spot.id}) has no valid coordinates — skipping pin.`)
        return
      }

      if (spot.id in markerMapRef.current) {
        // Update existing marker's stored spot data (e.g. rating changed) and
        // re-anchor it in case its coordinates were edited.
        const entry = markerMapRef.current[spot.id]
        entry.spot = spot
        entry.marker.setLngLat([lng, lat])
        return
      }

      // New spot — create marker. Only spots that weren't part of the very
      // first snapshot get the "just added" celebration treatment.
      const isNew = !seenIdsRef.current.has(spot.id)
      seenIdsRef.current.add(spot.id)

      const { el, root } = createMarkerEl(spot.category, isNew)
      const visible = category === 'all' || spot.category === category
      el.style.display = visible ? 'flex' : 'none'

      el.addEventListener('mouseenter', () => {
        if (activeIdRef.current !== spot.id) {
          el.style.transform = 'scale(1.15)'
          el.style.borderColor = 'rgba(232,98,42,0.85)'
        }
      })
      el.addEventListener('mouseleave', () => {
        if (activeIdRef.current !== spot.id) {
          setMarkerActive(el, false)
        }
      })
      el.addEventListener('click', (e) => {
        e.stopPropagation()
        selectSpot(spot, el)
      })

      const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
        .setLngLat([lng, lat])
        .addTo(map)

      markerMapRef.current[spot.id] = { marker, spot, root }

      // If this is a freshly added spot, fly to it
      if (isNew) {
        map.flyTo({
          center: [lng, lat],
          zoom: 15,
          speed: 1.4,
          curve: 1.2,
        })
        // Auto-select the new spot after the fly animation
        setTimeout(() => selectSpot(spot, el), 900)
      }
    })

    // Remove markers for spots no longer in Firestore
    Object.keys(markerMapRef.current).forEach(id => {
      if (!incomingIds.has(id)) {
        const entry = markerMapRef.current[id]
        entry.marker.remove()
        queueMicrotask(() => entry.root.unmount())
        delete markerMapRef.current[id]
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category])

  // ── Select / deselect helpers ──────────────────────────────────────────────
  const selectSpot = (spot: Spot, el: HTMLElement) => {
    // Deactivate previous
    if (activeIdRef.current && activeIdRef.current !== spot.id) {
      const prev = activeIdRef.current ? markerMapRef.current[activeIdRef.current] : undefined
      if (prev) setMarkerActive(prev.marker.getElement(), false)
    }

    activeIdRef.current = spot.id
    setMarkerActive(el, true)
    setSelected(spot)

    mapRef.current?.flyTo({
      center: [spot.coords.lng, spot.coords.lat],
      zoom: 15,
      speed: 1.2,
    })
  }

  const clearSelection = () => {
    if (activeIdRef.current) {
      const entry = activeIdRef.current ? markerMapRef.current[activeIdRef.current] : undefined
      if (entry) setMarkerActive(entry.marker.getElement(), false)
      activeIdRef.current = null
    }
    setSelected(null)
  }

  // ── User location ──────────────────────────────────────────────────────────
  const handleLocate = () => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      pos => {
        mapRef.current?.flyTo({
          center: [pos.coords.longitude, pos.coords.latitude],
          zoom: 15,
          speed: 1.4,
        })
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 8000 }
    )
  }

  const filtered = category === 'all'
    ? spots
    : spots.filter(s => s.category === category)

  return (
    <div
      className="flex flex-col mx-auto"
      style={{ maxWidth: 430, height: '100dvh', background: '#0C0D0F', overflow: 'hidden', position: 'relative' }}
    >
      {/* ── Map canvas ── */}
      <div ref={mapContainer} style={{ position: 'absolute', inset: 0 }} />

      {/* ── Top overlay ── */}
      <div
        className="absolute top-0 left-0 right-0 z-10"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-[18px] py-3"
          style={{
            background: 'rgba(12,13,15,0.88)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderBottom: '0.5px solid rgba(255,255,255,0.06)',
          }}
        >
          <Wordmark size={15} />
          <div className="flex items-center gap-2">
            <span className="text-[12px]" style={{ color: '#6B6C70' }}>
              {filtered.length} spot{filtered.length !== 1 ? 's' : ''}
            </span>
            {/* Live indicator */}
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md" style={{ background: 'rgba(255,255,255,0.05)' }}>
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: '#4ADE80', boxShadow: '0 0 4px #4ADE80', animation: 'kn-blink 2s ease-in-out infinite' }}
              />
              <span className="text-[10px] font-semibold" style={{ color: '#4ADE80', letterSpacing: '0.04em' }}>LIVE</span>
            </div>
          </div>
        </div>

        {/* Category chips */}
        <div
          className="flex gap-1.5 px-[18px] py-2.5 overflow-x-auto"
          style={{
            scrollbarWidth: 'none',
            background: 'rgba(12,13,15,0.82)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          }}
        >
          {CATEGORIES.map(c => (
            <button
              key={c.id}
              className={`chip ${category === c.id ? 'active' : ''}`}
              onClick={() => setCategory(c.id as Category | 'all')}
              style={{
                background: category === c.id
                  ? 'rgba(232,98,42,0.15)'
                  : 'rgba(12,13,15,0.7)',
                backdropFilter: 'blur(8px)',
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Locate me button ── */}
      <button
        onClick={handleLocate}
        className="absolute z-10 flex items-center justify-center rounded-xl border-0 cursor-pointer"
        style={{
          right: 12,
          bottom: selected ? 210 : 130,
          width: 38,
          height: 38,
          background: 'rgba(23,25,29,0.92)',
          border: '0.5px solid rgba(255,255,255,0.12)',
          backdropFilter: 'blur(12px)',
          color: locating ? '#E8622A' : '#6B6C70',
          transition: 'bottom 0.3s ease, color 0.15s',
        }}
        aria-label="Locate me"
      >
        <LocateFixed size={16} strokeWidth={1.8} style={{ animation: locating ? 'kn-spin 1s linear infinite' : 'none' }} />
      </button>

      {/* ── Bottom overlay ── */}
      <div
        className="absolute bottom-0 left-0 right-0 z-10"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Selected spot card */}
        {selected && (
          <div
            className="mx-3 mb-2 rounded-xl"
            style={{
              background: 'rgba(18,20,24,0.97)',
              border: '0.5px solid rgba(255,255,255,0.12)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              animation: 'kn-slide-up 0.22s cubic-bezier(.34,1.56,.64,1)',
            }}
          >
            {/* Handle */}
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="w-8 h-[3px] rounded-full" style={{ background: 'rgba(255,255,255,0.12)' }} />
            </div>

            <div className="px-4 pb-4">
              {/* Name + close */}
              <div className="flex items-start gap-2 mb-1">
                <span
                  className="flex-1 text-[15px] font-semibold font-display"
                  style={{ color: '#EFEFED', letterSpacing: '-0.01em', lineHeight: 1.3 }}
                >
                  {selected.name}
                </span>
                <button
                  onClick={clearSelection}
                  className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center border-0 cursor-pointer mt-0.5"
                  style={{ background: 'rgba(255,255,255,0.07)' }}
                  aria-label="Close"
                >
                  <X size={12} style={{ color: '#6B6C70' }} />
                </button>
              </div>

              {/* Location */}
              <div className="text-[12px] mb-2.5" style={{ color: '#6B6C70' }}>
                {selected.barangay}, {selected.city}
              </div>

              {/* Meta row */}
              <div className="flex items-center gap-2 mb-3.5 flex-wrap">
                <RatingPill rating={selected.avgRating} count={selected.reviewCount} />
                <Dot />
                <span className="text-[12px]" style={{ color: '#6B6C70' }}>
                  ₱{selected.priceMin}–{selected.priceMax}
                </span>
                <Dot />
                <span
                  className="text-[11px] font-medium px-2 py-0.5 rounded"
                  style={{ background: 'rgba(255,255,255,0.05)', color: '#6B6C70' }}
                >
                  {selected.category.replace('-', ' / ')}
                </span>
                {selected.isVerified && (
                  <>
                    <Dot />
                    <span className="text-[11px] font-semibold" style={{ color: '#E8622A' }}>Verified</span>
                  </>
                )}
              </div>

              {/* CTA */}
              <button
                className="btn-primary w-full"
                onClick={() => nav(`/spot/${selected.id}`)}
              >
                View details
              </button>
            </div>
          </div>
        )}

        {/* Bottom nav */}
        <div
          style={{
            background: 'rgba(12,13,15,0.92)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderTop: '0.5px solid rgba(255,255,255,0.06)',
          }}
        >
          <MapBottomNav />
        </div>
      </div>

      {/* Global animation styles */}
      <style>{`
        @keyframes kn-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        @keyframes kn-spin {
          to { transform: rotate(360deg); }
        }
        @keyframes kn-slide-up {
          from { transform: translateY(12px); opacity: 0; }
          to   { transform: translateY(0);   opacity: 1; }
        }
      `}</style>
    </div>
  )
}

// ── Inline bottom nav (map page is fullscreen, can't use Shell) ───────────────

function MapBottomNav() {
  const nav = useNavigate()

  const items = [
    { label: 'Discover', path: '/',        Icon: Home },
    { label: 'Map',      path: '/map',     Icon: MapIcon, isMap: true },
    { label: 'Post',     path: '/post',    Icon: Plus,    isFab: true },
    { label: 'Saved',    path: '/saved',   Icon: Bookmark },
    { label: 'Profile',  path: '/profile', Icon: User },
  ]

  return (
    <nav className="flex items-stretch">
      {items.map(({ label, path, Icon, isFab, isMap }) => (
        <button
          key={path}
          onClick={() => nav(path)}
          className="flex-1 flex flex-col items-center justify-center gap-[3px] py-2.5 border-0 bg-transparent cursor-pointer"
          style={{ color: isMap ? '#E8622A' : '#3E4047' }}
          aria-label={label}
        >
          {isFab ? (
            <div
              className="w-9 h-9 rounded-[9px] flex items-center justify-center"
              style={{ background: '#E8622A', marginTop: -8 }}
            >
              <Icon size={18} color="#fff" strokeWidth={2.5} />
            </div>
          ) : (
            <Icon size={20} strokeWidth={isMap ? 2.2 : 1.8} />
          )}
          <span
            className="text-[10px] font-medium"
            style={{ marginTop: isFab ? 4 : 0, letterSpacing: '0.01em' }}
          >
            {label}
          </span>
        </button>
      ))}
    </nav>
  )
}

// Custom Map icon that matches our nav style
function MapIcon(props: React.SVGProps<SVGSVGElement> & { size?: number; strokeWidth?: number }) {
  const { size = 20, strokeWidth = 1.8, ...rest } = props
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
      <line x1="9" y1="3" x2="9" y2="18" />
      <line x1="15" y1="6" x2="15" y2="21" />
    </svg>
  )
}
