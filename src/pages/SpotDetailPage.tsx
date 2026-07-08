import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Bookmark, Share2, MapPin, Clock, Star } from 'lucide-react'
import { Shell } from '../components/layout/Shell'
import { StarRating, Avatar, Dot } from '../components/ui'
import { getSpot, getReviews, addReview, saveSpot, unsaveSpot, isSpotSaved, getCooldownRemaining } from '../lib/firestore'
import { uploadImage } from '../lib/cloudinary'
import { SEED_SPOTS, SEED_REVIEWS } from '../lib/data'
import { useAuth } from '../context/AuthContext'
import type { Spot, Review } from '../types'

export function SpotDetailPage() {
  const { id } = useParams<{ id: string }>()
  const nav = useNavigate()
  const { user } = useAuth()

  const [spot, setSpot] = useState<Spot | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [saved, setSaved] = useState(false)
  const [savePending, setSavePending] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [rating, setRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [reviewImage, setReviewImage] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [reviewCooldown, setReviewCooldown] = useState(0)
  const [reviewError, setReviewError] = useState('')

  useEffect(() => {
    if (!id) return
    Promise.all([
      getSpot(id).catch(() => null),
      getReviews(id).catch(() => []),
    ]).then(([s, r]) => {
      setSpot(s ?? (SEED_SPOTS.find(x => x.id === id) as unknown as Spot) ?? null)
      setReviews(r.length > 0 ? r : (SEED_REVIEWS.filter(x => x.spotId === id) as unknown as Review[]))
    }).finally(() => setLoading(false))
  }, [id])

  // Whether this spot is already bookmarked — only meaningful for signed-in
  // users, and only checked once we know both who they are and which spot
  // we're looking at.
  useEffect(() => {
    if (!user || !id) { setSaved(false); return }
    let cancelled = false
    isSpotSaved(user.uid, id).then(v => { if (!cancelled) setSaved(v) })
    return () => { cancelled = true }
  }, [user, id])

  const handleToggleSave = async () => {
    if (!user) { nav('/profile'); return }
    if (!spot || savePending) return
    const next = !saved
    setSaved(next) // optimistic
    setSavePending(true)
    try {
      if (next) await saveSpot(user.uid, spot.id)
      else await unsaveSpot(user.uid, spot.id)
    } catch (e) {
      console.error(e)
      setSaved(!next) // revert on failure
    } finally {
      setSavePending(false)
    }
  }

  // Same proactive cooldown check as PostPage, but for reviews — checked
  // once the form is actually opened rather than on page load, since most
  // visitors never open it.
  useEffect(() => {
    if (!user || !showForm) return
    getCooldownRemaining(user.uid, 'lastReviewPostedAt', 30).then(setReviewCooldown)
  }, [user, showForm])

  useEffect(() => {
    if (reviewCooldown <= 0) return
    const t = setInterval(() => setReviewCooldown(c => Math.max(0, c - 1)), 1000)
    return () => clearInterval(t)
  }, [reviewCooldown])

  const submitReview = async () => {
    if (!user || !spot || !reviewText.trim() || reviewCooldown > 0) return
    setSubmitting(true)
    setReviewError('')
    try {
      let imageUrl: string | undefined
      if (reviewImage) imageUrl = await uploadImage(reviewImage)
      await addReview({ spotId: spot.id, userId: user.uid, userName: user.displayName ?? 'Anonymous', userAvatar: user.photoURL ?? undefined, rating, text: reviewText, imageUrl, language: 'mixed' })
      setReviews(r => [{ id: `local-${Date.now()}`, spotId: spot.id, userId: user.uid, userName: user.displayName ?? 'Anonymous', rating, text: reviewText, imageUrl, createdAt: new Date(), language: 'mixed' }, ...r])
      setShowForm(false); setReviewText(''); setRating(5); setReviewImage(null)
    } catch (e: unknown) {
      console.error(e)
      const code = (e as { code?: string })?.code
      setReviewError(
        code === 'permission-denied'
          ? "You're reviewing a little too quickly — give it a moment and try again."
          : 'Something went wrong. Please try again.'
      )
    } finally { setSubmitting(false) }
  }

  if (loading) return (
    <Shell hideNav>
      <div className="flex items-center justify-center h-screen">
        <div className="text-[13px]" style={{ color: '#3E4047' }}>Loading…</div>
      </div>
    </Shell>
  )

  if (!spot) return (
    <Shell hideNav>
      <div className="flex flex-col items-center justify-center h-screen gap-3">
        <p style={{ color: '#6B6C70', fontSize: 13 }}>Spot not found.</p>
        <button className="btn-primary" onClick={() => nav('/')}>Go home</button>
      </div>
    </Shell>
  )

  const avgStars = Math.round(spot.avgRating)

  return (
    <Shell hideNav>
      {/* Hero */}
      <div className="relative" style={{ height: 220, background: '#13151A' }}>
        {spot.imageUrl ? (
          <img src={spot.imageUrl} alt={spot.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-[11px] font-semibold tracking-widest uppercase" style={{ color: 'rgba(255,255,255,0.08)' }}>
              No photo
            </span>
          </div>
        )}
        {/* Gradient */}
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(12,13,15,0.85) 0%, rgba(12,13,15,0.2) 60%, transparent 100%)' }} />

        {/* Back */}
        <button
          onClick={() => nav(-1)}
          className="absolute top-3.5 left-3.5 w-8 h-8 rounded-lg flex items-center justify-center border-0 cursor-pointer"
          style={{ background: 'rgba(12,13,15,0.75)', backdropFilter: 'blur(8px)' }}
          aria-label="Back"
        >
          <ArrowLeft size={15} color="#EFEFED" />
        </button>

        {/* Actions top-right */}
        <div className="absolute top-3.5 right-3.5 flex gap-1.5">
          <button
            onClick={handleToggleSave}
            className="w-8 h-8 rounded-lg flex items-center justify-center border-0 cursor-pointer"
            style={{ background: 'rgba(12,13,15,0.75)', backdropFilter: 'blur(8px)' }}
            aria-label={saved ? 'Remove from saved' : 'Save'}
          >
            <Bookmark size={15} color={saved ? '#E8622A' : '#EFEFED'} fill={saved ? '#E8622A' : 'none'} />
          </button>
          <button
            className="w-8 h-8 rounded-lg flex items-center justify-center border-0 cursor-pointer"
            style={{ background: 'rgba(12,13,15,0.75)', backdropFilter: 'blur(8px)' }}
            aria-label="Share"
          >
            <Share2 size={15} color="#EFEFED" />
          </button>
        </div>

        {/* Score overlay bottom-right */}
        <div
          className="absolute bottom-3 right-3.5 px-2.5 py-1.5 rounded-lg text-center"
          style={{ background: 'rgba(12,13,15,0.8)', backdropFilter: 'blur(8px)', border: '0.5px solid rgba(255,255,255,0.1)' }}
        >
          <div className="text-[18px] font-semibold leading-none" style={{ color: '#E8B34A', letterSpacing: '-0.02em' }}>
            {spot.avgRating.toFixed(1)}
          </div>
          <div className="text-[9px] font-semibold uppercase tracking-[0.07em] mt-0.5" style={{ color: '#3E4047' }}>
            Rating
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="px-[18px] pt-4 pb-4" style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}>
        <h1 className="text-[18px] font-semibold font-display mb-1" style={{ letterSpacing: '-0.01em', color: '#EFEFED' }}>
          {spot.name}
        </h1>
        <div className="flex items-center gap-1.5 text-[12px] mb-3" style={{ color: '#6B6C70' }}>
          <MapPin size={13} style={{ color: '#3E4047' }} strokeWidth={1.8} />
          <span>{spot.barangay}, {spot.city}</span>
          <Dot />
          <Clock size={12} style={{ color: '#3E4047' }} strokeWidth={1.8} />
          <span>Open late</span>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mb-3.5">
          {spot.reviewCount > 100 && <span className="tag-accent">Trending</span>}
          <span className="tag-muted">{spot.category.replace('-', ' / ')}</span>
          <span className="tag-muted">₱{spot.priceMin}–{spot.priceMax}</span>
          {spot.isVerified && (
            <span className="tag-muted" style={{ color: '#E8622A', borderColor: 'rgba(232,98,42,0.25)' }}>Verified</span>
          )}
        </div>

        {/* Description */}
        {spot.description && (
          <p className="text-[13px] leading-relaxed mb-3.5" style={{ color: '#6B6C70' }}>
            {spot.description}
          </p>
        )}

        {/* Stars visual */}
        <div className="flex items-center gap-1.5 mb-4">
          {[1,2,3,4,5].map(n => (
            <Star key={n} size={14} strokeWidth={1.5}
              fill={n <= avgStars ? '#E8B34A' : 'none'}
              color={n <= avgStars ? '#E8B34A' : '#3E4047'}
            />
          ))}
          <span className="text-[12px] font-semibold ml-1" style={{ color: '#EFEFED' }}>
            {spot.avgRating.toFixed(1)}
          </span>
          <span className="text-[12px]" style={{ color: '#3E4047' }}>
            · {spot.reviewCount} reviews
          </span>
        </div>

        {/* CTA row */}
        <div className="flex gap-2">
          <button
            className="btn-primary flex-1"
            onClick={() => { if (!user) nav('/profile'); else setShowForm(v => !v) }}
          >
            {showForm ? 'Cancel' : 'Write a review'}
          </button>
          <button onClick={handleToggleSave} className="btn-icon" aria-label={saved ? 'Remove from saved' : 'Bookmark'}>
            <Bookmark size={15} fill={saved ? '#E8622A' : 'none'} color={saved ? '#E8622A' : '#6B6C70'} />
          </button>
          <button className="btn-icon" aria-label="Share">
            <Share2 size={15} />
          </button>
        </div>
      </div>

      {/* Review form */}
      {showForm && (
        <div className="px-[18px] py-4" style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)', background: '#0E0F11' }}>
          <div className="flex items-center gap-3 mb-3">
            <span className="field-label" style={{ margin: 0 }}>Rating</span>
            <StarRating value={rating} onChange={setRating} />
          </div>
          <textarea
            className="field-textarea w-full mb-3"
            rows={3}
            placeholder="Masarap ba? Luto ng tama? Sulit? Sabihin mo sa amin."
            value={reviewText}
            onChange={e => setReviewText(e.target.value)}
          />
          <div className="flex items-center gap-2 mb-3">
            <label
              className="btn-ghost cursor-pointer text-[12px] gap-1.5 flex items-center"
              style={{ paddingLeft: 12, paddingRight: 12 }}
            >
              <span style={{ fontSize: 14 }}>+</span>
              <span>Add photo</span>
              <input type="file" accept="image/*" className="hidden" onChange={e => setReviewImage(e.target.files?.[0] ?? null)} />
            </label>
            {reviewImage && (
              <span className="text-[11px]" style={{ color: '#E8622A' }}>{reviewImage.name}</span>
            )}
          </div>
          {reviewError && (
            <p className="text-[12px] mb-3" style={{ color: '#E8622A' }}>{reviewError}</p>
          )}
          <button
            className="btn-primary w-full"
            onClick={submitReview}
            disabled={submitting || !reviewText.trim() || reviewCooldown > 0}
          >
            {submitting ? 'Posting…' : reviewCooldown > 0 ? `Wait ${reviewCooldown}s before reviewing again` : 'Post review'}
          </button>
        </div>
      )}

      {/* Reviews */}
      <div className="px-[18px] py-4">
        <div className="text-[11px] font-semibold uppercase tracking-[0.07em] mb-4" style={{ color: '#3E4047' }}>
          Reviews · {reviews.length}
        </div>

        {reviews.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-[13px]" style={{ color: '#3E4047' }}>
              Walang review pa. Ikaw ang maging una.
            </p>
          </div>
        ) : (
          <div className="flex flex-col">
            {reviews.map((r, i) => (
              <div
                key={r.id}
                className="pb-4 mb-4"
                style={{ borderBottom: i < reviews.length - 1 ? '0.5px solid rgba(255,255,255,0.06)' : 'none' }}
              >
                <div className="flex items-center gap-2 mb-2">
                  <Avatar name={r.userName} size={26} photo={r.userAvatar} />
                  <div>
                    <div className="text-[13px] font-medium" style={{ color: '#EFEFED' }}>{r.userName}</div>
                    <div className="flex items-center gap-1.5 text-[11px]" style={{ color: '#3E4047' }}>
                      {[1,2,3,4,5].map(n => (
                        <Star key={n} size={10} strokeWidth={1.5}
                          fill={n <= r.rating ? '#E8B34A' : 'none'}
                          color={n <= r.rating ? '#E8B34A' : '#3E4047'}
                        />
                      ))}
                      <span style={{ marginLeft: 2 }}>{timeAgo(r.createdAt)}</span>
                    </div>
                  </div>
                </div>
                <p className="text-[13px] leading-relaxed" style={{ color: '#6B6C70' }}>{r.text}</p>
                {r.imageUrl && (
                  <img src={r.imageUrl} alt="Review" className="mt-2 w-full rounded-lg object-cover" style={{ maxHeight: 160 }} />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Shell>
  )
}

function timeAgo(date: Date) {
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86400000)
  if (days === 0) return 'today'
  if (days === 1) return '1 day ago'
  if (days < 7) return `${days} days ago`
  if (days < 30) return `${Math.floor(days / 7)}w ago`
  return `${Math.floor(days / 30)}mo ago`
}
