import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Camera, X, Upload, MapPin, Loader2 } from 'lucide-react'
import { Shell } from '../components/layout/Shell'
import { StarRating } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { addSpot, addReview, getCooldownRemaining } from '../lib/firestore'
import { uploadImage } from '../lib/cloudinary'
import { CATEGORIES, BARANGAYS_QC, BARANGAYS_MANILA, CITIES, CITY_CENTERS } from '../lib/data'
import type { Category } from '../types'

export function PostPage() {
  const nav = useNavigate()
  const { user } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState('')
  const [category, setCategory] = useState<Category>('bbq-isaw')
  const [description, setDescription] = useState('')
  const [city, setCity] = useState('Quezon City')
  const [barangay, setBarangay] = useState('')
  const [address, setAddress] = useState('')
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [rating, setRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoLabel, setGeoLabel] = useState('')
  const [cooldown, setCooldown] = useState(0)

  const barangays = city === 'Quezon City' ? BARANGAYS_QC : city === 'Manila' ? BARANGAYS_MANILA : []
  const isValid = name.trim().length > 0 && barangay.trim().length > 0

  const handleImage = (file: File) => {
    setImage(file)
    setPreview(URL.createObjectURL(file))
  }

  const getLocation = () => {
    if (!navigator.geolocation) {
      setGeoLabel('Location not supported on this device')
      return
    }
    setGeoLoading(true)
    navigator.geolocation.getCurrentPosition(
      pos => {
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setCoords(c)
        setGeoLabel(`${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`)
        setGeoLoading(false)
      },
      () => {
        setGeoLabel('')
        setGeoLoading(false)
      },
      { timeout: 8000 }
    )
  }

  // Ask for a precise location as soon as the poster lands here — the whole
  // point of the page is to pin a spot, so prompting immediately (rather than
  // waiting for a tap) means most posts get real GPS coordinates. The manual
  // button below still works as a retry if this fails or is dismissed.
  useEffect(() => {
    getLocation()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Mirrors the cooldown enforced by firestore.rules — checked up front so
  // the submit button can proactively show "wait Xs" instead of someone
  // hitting a permission-denied error after filling out the whole form.
  useEffect(() => {
    if (!user) return
    getCooldownRemaining(user.uid, 'lastSpotPostedAt', 60).then(setCooldown)
  }, [user])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown(c => Math.max(0, c - 1)), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const handleSubmit = async () => {
    if (!user || !isValid || cooldown > 0) return
    setSubmitting(true); setError('')
    try {
      let imageUrl = ''
      if (image) imageUrl = await uploadImage(image)
      // Fall back to that city's center (not one hardcoded point) when we
      // don't have a real GPS fix, so posts still land in the right city
      // instead of every ungeolocated spot stacking on the same pin.
      const fallbackCoords = CITY_CENTERS[city] ?? CITY_CENTERS['Manila']
      const spotId = await addSpot({
        name: name.trim(), category, description: description.trim(),
        barangay, city, address: address.trim(),
        coords: coords ?? fallbackCoords,
        imageUrl, addedBy: user.uid, addedByName: user.displayName ?? 'Anonymous',
        priceMin: parseInt(priceMin) || 0, priceMax: parseInt(priceMax) || 0,
      })
      // The "your first review" fields above were being collected and
      // silently dropped — actually submit them if the poster wrote one.
      if (reviewText.trim()) {
        await addReview({
          spotId, userId: user.uid, userName: user.displayName ?? 'Anonymous',
          rating, text: reviewText.trim(), language: 'mixed',
        }).catch(err => console.error('Spot posted, but the first review failed to save:', err))
      }
      nav('/map')
    } catch (e: unknown) {
      console.error(e)
      const code = (e as { code?: string })?.code
      setError(
        code === 'permission-denied'
          ? "You're posting a little too quickly — give it a moment and try again."
          : 'Something went wrong. Please try again.'
      )
    } finally { setSubmitting(false) }
  }

  if (!user) return (
    <Shell hideNav>
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 px-8 text-center">
        <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-2" style={{ background: 'rgba(232,98,42,0.1)', border: '0.5px solid rgba(232,98,42,0.2)' }}>
          <Upload size={20} color="#E8622A" />
        </div>
        <h2 className="text-[16px] font-semibold" style={{ color: '#EFEFED', letterSpacing: '-0.01em' }}>
          Sign in to post a find
        </h2>
        <p className="text-[13px] leading-relaxed" style={{ color: '#6B6C70' }}>
          Help your community discover great street food spots.
        </p>
        <button className="btn-primary w-full" style={{ height: 42 }} onClick={() => nav('/profile')}>
          Sign in
        </button>
        <button className="text-[13px] border-0 bg-transparent cursor-pointer" style={{ color: '#6B6C70' }} onClick={() => nav(-1)}>
          Go back
        </button>
      </div>
    </Shell>
  )

  return (
    <Shell hideNav>
      {/* Header */}
      <div className="flex items-center gap-3 px-[18px] py-3.5" style={{ borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}>
        <button onClick={() => nav(-1)} className="btn-icon flex-shrink-0" aria-label="Back">
          <ArrowLeft size={15} strokeWidth={2} />
        </button>
        <span className="flex-1 text-[14px] font-semibold" style={{ letterSpacing: '-0.01em', color: '#EFEFED' }}>
          Post a find
        </span>
        <button
          onClick={handleSubmit}
          disabled={!isValid || submitting || cooldown > 0}
          className="text-[13px] font-semibold border-0 bg-transparent cursor-pointer"
          style={{ color: isValid && !submitting && cooldown === 0 ? '#E8622A' : '#3E4047' }}
        >
          {submitting ? 'Posting…' : cooldown > 0 ? `${cooldown}s` : 'Post'}
        </button>
      </div>

      <div className="px-[18px] py-5 flex flex-col gap-5">

        {/* Photo upload */}
        <div>
          <label className="field-label">Photo</label>
          {preview ? (
            <div className="relative rounded-xl overflow-hidden" style={{ height: 160 }}>
              <img src={preview} alt="Preview" className="w-full h-full object-cover" />
              <button
                onClick={() => { setImage(null); setPreview(null) }}
                className="absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center border-0 cursor-pointer"
                style={{ background: 'rgba(12,13,15,0.8)' }}
                aria-label="Remove"
              >
                <X size={13} color="#EFEFED" />
              </button>
            </div>
          ) : (
            <div
              onClick={() => fileRef.current?.click()}
              onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f?.type.startsWith('image/')) handleImage(f) }}
              onDragOver={e => e.preventDefault()}
              className="flex flex-col items-center justify-center gap-2 rounded-xl cursor-pointer"
              style={{ height: 130, background: '#17191D', border: '0.5px dashed rgba(255,255,255,0.12)' }}
            >
              <Camera size={20} style={{ color: '#3E4047' }} strokeWidth={1.5} />
              <span className="text-[13px] font-medium" style={{ color: '#6B6C70' }}>
                Upload a photo
              </span>
              <span className="text-[11px]" style={{ color: '#3E4047' }}>
                Cloudinary · up to 10 MB
              </span>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) handleImage(f) }} />
        </div>

        {/* Spot name */}
        <div>
          <label className="field-label">Spot name *</label>
          <input className="field-input" type="text" placeholder="e.g. Ate Nena's Fishball Stand" value={name} onChange={e => setName(e.target.value)} />
        </div>

        {/* Category */}
        <div>
          <label className="field-label">Category</label>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.filter(c => c.id !== 'all').map(c => (
              <button key={c.id} className={`chip ${category === c.id ? 'active' : ''}`}
                onClick={() => setCategory(c.id as Category)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Location */}
        <div>
          {/* Geolocation picker */}
          <div className="mb-3">
            <label className="field-label">Pin location</label>
            <button
              type="button"
              onClick={getLocation}
              disabled={geoLoading}
              className="w-full h-9 rounded-lg flex items-center gap-2.5 px-3 border-0 cursor-pointer text-[13px] font-medium transition-all"
              style={{
                background: coords ? 'rgba(232,98,42,0.1)' : '#17191D',
                border: coords ? '0.5px solid rgba(232,98,42,0.4)' : '0.5px solid rgba(255,255,255,0.1)',
                color: coords ? '#E8622A' : '#6B6C70',
              }}
            >
              {geoLoading
                ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
                : <MapPin size={15} strokeWidth={1.8} />
              }
              <span>{geoLoading ? 'Getting location…' : geoLabel || 'Use my current location'}</span>
            </button>
            {!coords && !geoLoading && (
              <p className="text-[11px] mt-1.5" style={{ color: '#3E4047' }}>
                Couldn't confirm your exact spot — tap above to retry, or we'll drop the pin near {city}'s center instead.
              </p>
            )}
          </div>

          <label className="field-label">City *</label>
          <select className="field-input mb-2" value={city}
            onChange={e => { setCity(e.target.value); setBarangay('') }}
            style={{ appearance: 'none', cursor: 'pointer' }}>
            {CITIES.map(c => <option key={c}>{c}</option>)}
          </select>

          <label className="field-label">Barangay *</label>
          {barangays.length > 0 ? (
            <select className="field-input mb-2" value={barangay}
              onChange={e => setBarangay(e.target.value)}
              style={{ appearance: 'none', cursor: 'pointer' }}>
              <option value="">Select barangay…</option>
              {barangays.map(b => <option key={b}>{b}</option>)}
            </select>
          ) : (
            <input className="field-input mb-2" type="text" placeholder="Enter barangay" value={barangay} onChange={e => setBarangay(e.target.value)} />
          )}

          <label className="field-label">Street / Landmark</label>
          <input className="field-input" type="text" placeholder="e.g. Beside 7-Eleven on Katipunan Ave" value={address} onChange={e => setAddress(e.target.value)} />
        </div>

        {/* Price */}
        <div>
          <label className="field-label">Price range (₱)</label>
          <div className="flex items-center gap-2">
            <input className="field-input" type="number" placeholder="Min" min="0" value={priceMin} onChange={e => setPriceMin(e.target.value)} />
            <span className="text-[13px] flex-shrink-0" style={{ color: '#3E4047' }}>–</span>
            <input className="field-input" type="number" placeholder="Max" min="0" value={priceMax} onChange={e => setPriceMax(e.target.value)} />
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="field-label">Description</label>
          <textarea className="field-textarea" rows={3}
            placeholder="What makes this spot special? Must-try items? Any tips?"
            value={description} onChange={e => setDescription(e.target.value)} />
        </div>

        {/* First review */}
        <div>
          <label className="field-label">Your first review</label>
          <div className="flex items-center gap-2.5 mb-2">
            <span className="text-[11px] font-medium" style={{ color: '#3E4047' }}>Rating</span>
            <StarRating value={rating} onChange={setRating} />
          </div>
          <textarea className="field-textarea" rows={3}
            placeholder="Masarap ba? Sulit? Babalik ka? Sabihin mo sa komunidad."
            value={reviewText} onChange={e => setReviewText(e.target.value)} />
        </div>

        {error && <p className="text-center text-[13px]" style={{ color: '#E8622A' }}>{error}</p>}

        <button
          className="btn-primary w-full mb-6"
          style={{ height: 42, borderRadius: 10 }}
          onClick={handleSubmit}
          disabled={!isValid || submitting || cooldown > 0}
        >
          {submitting ? 'Sharing…' : cooldown > 0 ? `Wait ${cooldown}s before posting again` : 'Share this find'}
        </button>
      </div>
    </Shell>
  )
}
