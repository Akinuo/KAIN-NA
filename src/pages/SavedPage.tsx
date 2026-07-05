import { useNavigate } from 'react-router-dom'
import { Bookmark, ChevronRight } from 'lucide-react'
import { Shell } from '../components/layout/Shell'
import { useAuth } from '../context/AuthContext'
import { SEED_SPOTS } from '../lib/data'
import type { Spot } from '../types'

const SAVED_DEMO: Spot[] = [
  SEED_SPOTS[0] as unknown as Spot,
  SEED_SPOTS[2] as unknown as Spot,
]

export function SavedPage() {
  const nav = useNavigate()
  const { user } = useAuth()

  if (!user) return (
    <Shell>
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-8 text-center">
        <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.04)', border: '0.5px solid rgba(255,255,255,0.08)' }}>
          <Bookmark size={20} style={{ color: '#3E4047' }} strokeWidth={1.5} />
        </div>
        <h2 className="text-[16px] font-semibold" style={{ color: '#EFEFED', letterSpacing: '-0.01em' }}>Saved spots</h2>
        <p className="text-[13px] leading-relaxed" style={{ color: '#6B6C70' }}>
          Sign in to bookmark your favorite street food finds.
        </p>
        <button className="btn-primary w-full" style={{ height: 42 }} onClick={() => nav('/profile')}>Sign in</button>
      </div>
    </Shell>
  )

  return (
    <Shell>
      <div className="px-[18px] pt-4 pb-3.5" style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}>
        <h1 className="text-[15px] font-semibold" style={{ color: '#EFEFED', letterSpacing: '-0.01em' }}>
          Saved spots
        </h1>
      </div>

      <div className="px-[18px] pt-4">
        {SAVED_DEMO.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.04)', border: '0.5px solid rgba(255,255,255,0.08)' }}>
              <Bookmark size={20} style={{ color: '#3E4047' }} strokeWidth={1.5} />
            </div>
            <p className="text-[14px] font-medium" style={{ color: '#EFEFED' }}>Nothing saved yet</p>
            <p className="text-[13px]" style={{ color: '#6B6C70' }}>Tap the bookmark icon on any spot to save it here.</p>
            <button className="btn-primary" style={{ paddingLeft: 20, paddingRight: 20 }} onClick={() => nav('/')}>
              Discover spots
            </button>
          </div>
        ) : (
          <>
            <div className="text-[11px] font-semibold uppercase tracking-[0.07em] mb-3" style={{ color: '#3E4047' }}>
              {SAVED_DEMO.length} saved
            </div>
            <div className="rounded-xl overflow-hidden" style={{ border: '0.5px solid rgba(255,255,255,0.1)' }}>
              {SAVED_DEMO.map((spot, i) => (
                <div
                  key={spot.id}
                  className="flex items-center gap-3 px-3.5 py-3.5 cursor-pointer"
                  style={{ background: '#17191D', borderBottom: i < SAVED_DEMO.length - 1 ? '0.5px solid rgba(255,255,255,0.06)' : 'none' }}
                  onClick={() => nav(`/spot/${spot.id}`)}
                >
                  {/* Thumbnail */}
                  <div className="flex-shrink-0 rounded-lg flex items-center justify-center overflow-hidden" style={{ width: 42, height: 42, background: '#13151A' }}>
                    {spot.imageUrl ? (
                      <img src={spot.imageUrl} alt={spot.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[9px] font-semibold uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.15)' }}>
                        {spot.category.slice(0, 3).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-semibold truncate mb-0.5" style={{ color: '#EFEFED', letterSpacing: '-0.01em' }}>
                      {spot.name}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px]" style={{ color: '#3E4047' }}>
                      <span>{spot.barangay}, {spot.city}</span>
                      <span>·</span>
                      <div className="w-1 h-1 rounded-full" style={{ background: '#E8B34A' }} />
                      <span className="font-semibold" style={{ color: '#EFEFED' }}>{spot.avgRating.toFixed(1)}</span>
                    </div>
                  </div>
                  <ChevronRight size={15} style={{ color: '#3E4047', flexShrink: 0 }} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="h-4" />
    </Shell>
  )
}
