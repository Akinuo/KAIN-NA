import { Home, Map, Plus, Bookmark, User, Star } from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import type { Spot } from '../../types'
import { getOptimizedUrl } from '../../lib/cloudinary'

// ── Wordmark ────────────────────────────────────────────────────────────────
// Shared across the top bar on Discover, Map, and Profile so the lockup
// (font, tracking, accent split) can't drift out of sync between screens.

export function Wordmark({ size = 15 }: { size?: number }) {
  return (
    <span
      className="font-display font-semibold"
      style={{ fontSize: size, letterSpacing: '-0.02em', color: '#EFEFED' }}
    >
      kain<span style={{ color: '#E8622A' }}>na</span>
    </span>
  )
}

// ── Bottom Navigation ──────────────────────────────────────────────────────

export function BottomNav() {
  const nav = useNavigate()
  const { pathname } = useLocation()

  const items = [
    { icon: Home,     label: 'Discover', path: '/' },
    { icon: Map,      label: 'Map',      path: '/map' },
    { icon: Plus,     label: 'Post',     path: '/post', isFab: true },
    { icon: Bookmark, label: 'Saved',    path: '/saved' },
    { icon: User,     label: 'Profile',  path: '/profile' },
  ]

  return (
    <nav
      className="flex items-stretch"
      style={{
        background: 'rgba(12,13,15,0.96)',
        borderTop: '0.5px solid rgba(255,255,255,0.06)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {items.map(({ icon: Icon, label, path, isFab }) => {
        const active = pathname === path
        return (
          <button
            key={path}
            onClick={() => nav(path)}
            className="flex-1 flex flex-col items-center justify-center gap-[3px] py-2.5 border-0 bg-transparent cursor-pointer"
            style={{ color: active && !isFab ? '#E8622A' : '#3E4047' }}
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
              <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
            )}
            <span
              className="text-[10px] font-medium"
              style={{ marginTop: isFab ? 4 : 0, letterSpacing: '0.01em' }}
            >
              {label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}

// ── Spot Card — Featured ──────────────────────────────────────────────────

interface SpotCardProps {
  spot: Spot
  onClick: () => void
  saved?: boolean
  onToggleSave?: (e: React.MouseEvent) => void
  distance?: string
}

export function SpotCard({ spot, onClick, saved, onToggleSave, distance }: SpotCardProps) {
  return (
    <div className="card mb-3" onClick={onClick}>
      {/* Image */}
      <div
        className="relative flex items-center justify-center"
        style={{ height: 156, background: '#13151A' }}
      >
        {spot.imageUrl ? (
          <img
            src={getOptimizedUrl(spot.imageUrl)}
            alt={spot.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 select-none" style={{ opacity: 0.12 }}>
            <div
              className="text-[11px] font-semibold tracking-[0.1em] uppercase"
              style={{ color: '#EFEFED' }}
            >
              No photo yet
            </div>
          </div>
        )}

        {/* Gradient overlay */}
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(to top, rgba(12,13,15,0.6) 0%, transparent 50%)' }}
        />

        {/* Quick save */}
        {onToggleSave && (
          <button
            onClick={onToggleSave}
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center border-0 cursor-pointer"
            style={{ background: 'rgba(12,13,15,0.75)', backdropFilter: 'blur(6px)' }}
            aria-label={saved ? 'Remove from saved' : 'Save'}
          >
            <Bookmark size={13} fill={saved ? '#E8622A' : 'none'} color={saved ? '#E8622A' : '#EFEFED'} />
          </button>
        )}

        {/* Bottom-left label */}
        <div className="absolute bottom-2.5 left-3 flex items-center gap-1.5">
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.06em] px-2 py-0.5 rounded"
            style={{ background: 'rgba(12,13,15,0.75)', color: '#9A9B9E', backdropFilter: 'blur(4px)' }}
          >
            {spot.category.replace('-', ' / ')}
          </span>
          {spot.isVerified && (
            <span
              className="text-[10px] font-semibold px-2 py-0.5 rounded"
              style={{ background: 'rgba(232,98,42,0.2)', color: '#E8622A', backdropFilter: 'blur(4px)' }}
            >
              Verified
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="px-4 py-3">
        <div
          className="text-[14px] font-semibold mb-1"
          style={{ color: '#EFEFED', letterSpacing: '-0.01em' }}
        >
          {spot.name}
        </div>
        <div className="flex items-center gap-1 text-[12px] mb-2.5" style={{ color: '#6B6C70' }}>
          <span>{spot.barangay}, {spot.city}</span>
          {distance && (
            <>
              <span>·</span>
              <span style={{ color: '#9A9B9E' }}>{distance}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <RatingPill rating={spot.avgRating} count={spot.reviewCount} />
          <Dot />
          <span className="text-[12px]" style={{ color: '#6B6C70' }}>₱{spot.priceMin}–{spot.priceMax}</span>
          {spot.reviewCount > 100 && (
            <>
              <Dot />
              <span className="tag-accent">Trending</span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Mini Card — Grid ──────────────────────────────────────────────────────

export function MiniCard({ spot, onClick, distance }: SpotCardProps) {
  return (
    <div className="card" onClick={onClick}>
      <div
        className="flex items-center justify-center"
        style={{ height: 82, background: '#13151A' }}
      >
        {spot.imageUrl ? (
          <img
            src={getOptimizedUrl(spot.imageUrl, 200)}
            alt={spot.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className="text-[10px] font-semibold tracking-widest uppercase"
            style={{ color: 'rgba(255,255,255,0.1)' }}
          >
            {spot.category.replace('-', '/')}
          </div>
        )}
      </div>
      <div className="px-3 py-2.5">
        <div
          className="text-[12px] font-semibold mb-0.5"
          style={{
            color: '#EFEFED',
            letterSpacing: '-0.01em',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {spot.name}
        </div>
        <div className="text-[11px] mb-1.5" style={{ color: '#3E4047' }}>
          {spot.barangay}{distance ? ` · ${distance}` : ''}
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-1 h-1 rounded-full" style={{ background: '#E8B34A' }} />
          <span className="text-[11px] font-semibold" style={{ color: '#EFEFED' }}>
            {spot.avgRating.toFixed(1)}
          </span>
          <span className="text-[11px]" style={{ color: '#3E4047' }}>
            ({spot.reviewCount})
          </span>
        </div>
      </div>
    </div>
  )
}

// ── Rating Pill ───────────────────────────────────────────────────────────

export function RatingPill({ rating, count }: { rating: number; count: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <Star size={11} strokeWidth={0} fill="#E8B34A" className="flex-shrink-0" />
      <span className="text-[12px] font-semibold" style={{ color: '#EFEFED' }}>
        {rating.toFixed(1)}
      </span>
      <span className="text-[12px]" style={{ color: '#3E4047' }}>({count})</span>
    </div>
  )
}

// ── Star Input ────────────────────────────────────────────────────────────

export function StarRating({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          onClick={() => onChange(n)}
          className="border-0 bg-transparent cursor-pointer p-0.5"
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
        >
          <Star
            size={18}
            strokeWidth={1.5}
            fill={n <= value ? '#E8B34A' : 'none'}
            color={n <= value ? '#E8B34A' : '#3E4047'}
          />
        </button>
      ))}
    </div>
  )
}

// ── Page Header ───────────────────────────────────────────────────────────

import { ArrowLeft } from 'lucide-react'

export function PageHeader({
  title,
  onBack,
  right,
}: {
  title: string
  onBack?: () => void
  right?: React.ReactNode
}) {
  return (
    <div
      className="flex items-center gap-3 px-[18px] py-3.5"
      style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}
    >
      {onBack && (
        <button onClick={onBack} className="btn-icon flex-shrink-0" aria-label="Back">
          <ArrowLeft size={16} />
        </button>
      )}
      <span
        className="flex-1 text-[14px] font-semibold"
        style={{ letterSpacing: '-0.01em', color: '#EFEFED' }}
      >
        {title}
      </span>
      {right}
    </div>
  )
}

// ── Avatar ────────────────────────────────────────────────────────────────

export function Avatar({ name, size = 28, photo }: { name: string; size?: number; photo?: string }) {
  const initials = name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
  if (photo) return (
    <img src={photo} alt={name} className="rounded-full object-cover flex-shrink-0" style={{ width: size, height: size }} />
  )
  return (
    <div
      className="rounded-full flex items-center justify-center flex-shrink-0 font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.38, background: 'rgba(232,98,42,0.12)', color: '#E8622A' }}
    >
      {initials}
    </div>
  )
}

// ── Skeleton ──────────────────────────────────────────────────────────────

export function SkeletonCard() {
  return (
    <div className="card mb-3 overflow-hidden">
      <div className="skeleton" style={{ height: 156 }} />
      <div className="px-4 py-3">
        <div className="skeleton mb-2" style={{ height: 14, width: '65%' }} />
        <div className="skeleton mb-3" style={{ height: 12, width: '40%' }} />
        <div className="skeleton" style={{ height: 12, width: '50%' }} />
      </div>
    </div>
  )
}

export function SkeletonMini() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton" style={{ height: 82 }} />
      <div className="px-3 py-2.5">
        <div className="skeleton mb-1.5" style={{ height: 12, width: '80%' }} />
        <div className="skeleton" style={{ height: 10, width: '50%' }} />
      </div>
    </div>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────

export function Dot() {
  return <div className="w-[3px] h-[3px] rounded-full" style={{ background: 'rgba(255,255,255,0.15)' }} />
}

export function SectionRow({
  title,
  action,
  onAction,
}: {
  title: string
  action?: string
  onAction?: () => void
}) {
  return (
    <div className="flex items-baseline justify-between mb-3">
      <span className="section-title">{title}</span>
      {action && (
        <button
          onClick={onAction}
          className="text-[12px] border-0 bg-transparent cursor-pointer"
          style={{ color: '#E8622A' }}
        >
          {action}
        </button>
      )}
    </div>
  )
}
