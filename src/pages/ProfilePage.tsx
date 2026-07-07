import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, ChevronRight, MapPin, Star, Shield } from 'lucide-react'
import { Shell } from '../components/layout/Shell'
import { Avatar, Wordmark } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { getUserStats } from '../lib/firestore'

export function ProfilePage() {
  const nav = useNavigate()
  const { user, signInWithGoogle, signOut } = useAuth()

  const [stats, setStats] = useState<{ spotsAdded: number; reviewsWritten: number; savedCount: number } | null>(null)

  useEffect(() => {
    if (!user) return
    getUserStats(user.uid)
      .then(setStats)
      .catch(err => console.error(err))
  }, [user])

  if (!user) return (
    <Shell>
      <div className="flex flex-col items-center justify-center min-h-[80vh] px-8 gap-6 text-center">
        <div>
          <div className="mb-1.5"><Wordmark size={26} /></div>
          <p className="text-[13px] leading-relaxed" style={{ color: '#6B6C70' }}>
            Discover, review, and share the best<br />street food spots in the Philippines.
          </p>
        </div>

        {/* Benefits */}
        <div className="w-full rounded-xl overflow-hidden" style={{ border: '0.5px solid rgba(255,255,255,0.1)' }}>
          {[
            { icon: MapPin,  text: 'Add spots your barangay doesn\'t know about yet' },
            { icon: Star,    text: 'Review in Filipino, Bisaya, or any language' },
            { icon: Shield,  text: 'Community-verified, no ads, always free' },
          ].map(({ icon: Icon, text }, i) => (
            <div
              key={i}
              className="flex items-center gap-3 px-4 py-3.5"
              style={{ background: '#17191D', borderBottom: i < 2 ? '0.5px solid rgba(255,255,255,0.06)' : 'none' }}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(232,98,42,0.1)' }}>
                <Icon size={15} color="#E8622A" strokeWidth={1.8} />
              </div>
              <span className="text-[13px] text-left" style={{ color: '#6B6C70', lineHeight: 1.4 }}>{text}</span>
            </div>
          ))}
        </div>

        <button
          onClick={async () => { try { await signInWithGoogle() } catch (e) { console.error(e) } }}
          className="w-full h-11 rounded-xl flex items-center justify-center gap-2.5 font-semibold text-[14px] border-0 cursor-pointer"
          style={{ background: '#EFEFED', color: '#0C0D0F', letterSpacing: '-0.01em' }}
        >
          {/* Google G */}
          <svg width="18" height="18" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20H24v8h11.3C33.6 33.1 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.7 1.1 7.8 2.9l5.7-5.7C33.9 6.1 29.2 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20c11 0 20-8 20-20 0-1.3-.2-2.7-.4-4z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.1 19 12 24 12c3 0 5.7 1.1 7.8 2.9l5.7-5.7C33.9 6.1 29.2 4 24 4c-7.7 0-14.4 4.4-17.7 10.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-1.9 13.5-5l-6.2-5.2C29.3 35.3 26.8 36 24 36c-5.2 0-9.5-2.9-11.2-7.2l-6.6 5.1C9.7 39.7 16.4 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20H24v8h11.3c-.9 2.4-2.5 4.4-4.5 5.8l6.2 5.2C40.3 35.5 44 30.2 44 24c0-1.3-.2-2.7-.4-4z"/>
          </svg>
          Continue with Google
        </button>

        <p className="text-[11px]" style={{ color: '#3E4047' }}>Free to use · No ads · Community-owned</p>
      </div>
    </Shell>
  )

  return (
    <Shell>
      <div className="px-[18px] pt-4 pb-3.5" style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}>
        <h1 className="text-[15px] font-semibold" style={{ color: '#EFEFED', letterSpacing: '-0.01em' }}>Profile</h1>
      </div>

      {/* User */}
      <div className="flex items-center gap-3 px-[18px] py-4" style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}>
        <Avatar name={user.displayName ?? 'User'} photo={user.photoURL ?? undefined} size={46} />
        <div>
          <div className="text-[15px] font-semibold mb-0.5" style={{ color: '#EFEFED', letterSpacing: '-0.01em' }}>
            {user.displayName ?? 'Anonymous'}
          </div>
          <div className="text-[12px]" style={{ color: '#6B6C70' }}>{user.email}</div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3" style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}>
        {[
          { label: 'Spots',   value: stats ? String(stats.spotsAdded) : '–' },
          { label: 'Reviews', value: stats ? String(stats.reviewsWritten) : '–' },
          { label: 'Saved',   value: stats ? String(stats.savedCount) : '–' },
        ].map(({ label, value }, i) => (
          <div key={label} className="flex flex-col items-center py-4 gap-0.5"
            style={{ borderRight: i < 2 ? '0.5px solid rgba(255,255,255,0.06)' : 'none' }}>
            <span className="text-[18px] font-semibold" style={{ color: '#EFEFED', letterSpacing: '-0.02em' }}>{value}</span>
            <span className="text-[11px]" style={{ color: '#3E4047' }}>{label}</span>
          </div>
        ))}
      </div>

      {/* Menu */}
      <div className="px-[18px] pt-4">
        <div className="rounded-xl overflow-hidden mb-3" style={{ border: '0.5px solid rgba(255,255,255,0.1)' }}>
          {[
            { label: 'My spots', sub: 'Spots you\'ve added' },
            { label: 'My reviews', sub: 'Reviews you\'ve written' },
            { label: 'Saved spots', sub: 'Your bookmarks', path: '/saved' },
          ].map(({ label, sub, path }, i, arr) => (
            <div
              key={label}
              className="flex items-center gap-3 px-3.5 py-3.5"
              style={{
                background: '#17191D',
                borderBottom: i < arr.length - 1 ? '0.5px solid rgba(255,255,255,0.06)' : 'none',
                cursor: path ? 'pointer' : 'default',
              }}
              onClick={() => path && nav(path)}
            >
              <div className="flex-1">
                <div className="text-[13px] font-medium" style={{ color: '#EFEFED' }}>{label}</div>
                <div className="text-[11px]" style={{ color: '#3E4047' }}>{sub}</div>
              </div>
              {/* Only show a "tap for more" affordance where there's actually
                  somewhere to go — My spots/My reviews don't have a page yet. */}
              {path && <ChevronRight size={15} style={{ color: '#3E4047' }} />}
            </div>
          ))}
        </div>

        <button
          onClick={signOut}
          className="w-full flex items-center justify-center gap-2 h-10 rounded-xl cursor-pointer text-[13px] font-medium border-0"
          style={{ background: '#17191D', color: '#6B6C70', border: '0.5px solid rgba(255,255,255,0.1)' }}
        >
          <LogOut size={14} strokeWidth={1.8} />
          Sign out
        </button>
      </div>
      <div className="h-4" />
    </Shell>
  )
}
