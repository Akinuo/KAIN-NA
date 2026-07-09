import {
  collection,
  addDoc,
  setDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  documentId,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  runTransaction,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from './firebase'
import { distanceKm } from './geo'
import { rollingAverage } from './rating'
import type { Spot, Review, Category, GeoPoint } from '../types'

// ── Helpers ──────────────────────────────────────────────────────────────────

function toSpot(id: string, d: Record<string, unknown>): Spot {
  return {
    id,
    name: d.name as string,
    category: d.category as Category,
    description: d.description as string,
    barangay: d.barangay as string,
    city: d.city as string,
    address: d.address as string,
    coords: d.coords as { lat: number; lng: number },
    imageUrl: d.imageUrl as string,
    addedBy: d.addedBy as string,
    addedByName: d.addedByName as string,
    addedAt: (d.addedAt as Timestamp)?.toDate?.() ?? new Date(),
    avgRating: (d.avgRating as number) ?? 0,
    reviewCount: (d.reviewCount as number) ?? 0,
    priceMin: (d.priceMin as number) ?? 0,
    priceMax: (d.priceMax as number) ?? 0,
    isVerified: (d.isVerified as boolean) ?? false,
  }
}

function toReview(id: string, d: Record<string, unknown>): Review {
  return {
    id,
    spotId: d.spotId as string,
    userId: d.userId as string,
    userName: d.userName as string,
    userAvatar: d.userAvatar as string | undefined,
    rating: d.rating as number,
    text: d.text as string,
    imageUrl: d.imageUrl as string | undefined,
    createdAt: (d.createdAt as Timestamp)?.toDate?.() ?? new Date(),
    language: (d.language as Review['language']) ?? 'mixed',
  }
}

// ── Spots ─────────────────────────────────────────────────────────────────────

export async function addSpot(
  data: Omit<Spot, 'id' | 'addedAt' | 'avgRating' | 'reviewCount' | 'isVerified'>
): Promise<string> {
  const ref = await addDoc(collection(db, 'spots'), {
    ...data,
    avgRating: 0,
    reviewCount: 0,
    isVerified: false,
    addedAt: serverTimestamp(),
  })
  // Marks when this user last posted a spot, so the create rule above can
  // enforce a cooldown on their *next* attempt. Best-effort and sequential
  // (not batched with the create above) on purpose: if this particular
  // write happened to fail, the safer failure mode is "the next post isn't
  // rate-limited" rather than risking a stuck timestamp that locks someone
  // out of posting.
  setDoc(doc(db, 'users', data.addedBy), { lastSpotPostedAt: serverTimestamp() }, { merge: true })
    .catch(err => console.warn('Could not record post cooldown timestamp:', err))
  return ref.id
}

export async function getSpot(id: string): Promise<Spot | null> {
  const snap = await getDoc(doc(db, 'spots', id))
  if (!snap.exists()) return null
  return toSpot(snap.id, snap.data() as Record<string, unknown>)
}

export async function getNearbySpots(
  category: Category | 'all' = 'all',
  count = 20,
  userLocation?: GeoPoint
): Promise<Spot[]> {
  const col = collection(db, 'spots')

  if (userLocation) {
    // Firestore has no native "order by distance" without geohashing the
    // collection, which is overkill at this app's scale (one metro area,
    // realistically low hundreds of spots at most). Fetch the candidate set
    // and sort by actual haversine distance client-side instead of rating.
    const q =
      category === 'all'
        ? query(col, limit(300))
        : query(col, where('category', '==', category), limit(300))
    const snap = await getDocs(q)
    return snap.docs
      .map(d => toSpot(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => distanceKm(userLocation, a.coords) - distanceKm(userLocation, b.coords))
      .slice(0, count)
  }

  const q =
    category === 'all'
      ? query(col, orderBy('avgRating', 'desc'), limit(count))
      : query(col, where('category', '==', category), orderBy('avgRating', 'desc'), limit(count))
  const snap = await getDocs(q)
  return snap.docs.map(d => toSpot(d.id, d.data() as Record<string, unknown>))
}

/**
 * Real-time listener for ALL spots.
 * Calls `onUpdate` with the full current list every time Firestore changes.
 * Returns an unsubscribe function — call it on component unmount.
 */
export function subscribeToSpots(
  onUpdate: (spots: Spot[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'spots'),
    orderBy('addedAt', 'desc'),
    limit(100)
  )

  return onSnapshot(
    q,
    snap => {
      const spots = snap.docs.map(d => toSpot(d.id, d.data() as Record<string, unknown>))
      onUpdate(spots)
    },
    err => {
      console.warn('subscribeToSpots error:', err)
      onError?.(err)
    }
  )
}

export async function searchSpots(term: string): Promise<Spot[]> {
  const snap = await getDocs(collection(db, 'spots'))
  const lower = term.toLowerCase()
  return snap.docs
    .map(d => toSpot(d.id, d.data() as Record<string, unknown>))
    .filter(
      s =>
        s.name.toLowerCase().includes(lower) ||
        s.barangay.toLowerCase().includes(lower) ||
        s.city.toLowerCase().includes(lower) ||
        s.category.includes(lower)
    )
}

// ── Rate-limit cooldowns ───────────────────────────────────────────────────────
// Mirrors the cooldown enforced by firestore.rules (see notRateLimited there),
// so the UI can show "post again in Xs" proactively instead of letting someone
// hit a permission-denied error from the rules.

/** Seconds remaining before the user can post again, or 0 if they're clear to post. */
export async function getCooldownRemaining(
  uid: string,
  field: 'lastSpotPostedAt' | 'lastReviewPostedAt',
  cooldownSeconds: number
): Promise<number> {
  const snap = await getDoc(doc(db, 'users', uid))
  if (!snap.exists()) return 0
  const ts = (snap.data() as Record<string, unknown>)[field] as Timestamp | undefined
  if (!ts) return 0
  const elapsed = (Date.now() - ts.toDate().getTime()) / 1000
  return Math.max(0, Math.ceil(cooldownSeconds - elapsed))
}

// ── Reviews ───────────────────────────────────────────────────────────────────

export async function addReview(
  data: Omit<Review, 'id' | 'createdAt'>
): Promise<void> {
  await addDoc(collection(db, 'reviews'), {
    ...data,
    createdAt: serverTimestamp(),
  })
  // Same best-effort, non-blocking cooldown marker as addSpot above.
  setDoc(doc(db, 'users', data.userId), { lastReviewPostedAt: serverTimestamp() }, { merge: true })
    .catch(err => console.warn('Could not record review cooldown timestamp:', err))

  // Recompute the spot's average rating inside a transaction rather than a
  // plain read-then-write. Two reviews submitted around the same moment
  // would otherwise both read the same starting avgRating, and whichever
  // update lands second would silently overwrite the first review's
  // contribution to the average instead of the two combining correctly.
  const spotRef = doc(db, 'spots', data.spotId)
  await runTransaction(db, async (tx) => {
    const spotSnap = await tx.get(spotRef)
    if (!spotSnap.exists()) return
    const sd = spotSnap.data() as Record<string, unknown>
    const current = (sd.avgRating as number) ?? 0
    const count = (sd.reviewCount as number) ?? 0
    tx.update(spotRef, {
      avgRating: rollingAverage(current, count, data.rating),
      reviewCount: count + 1,
    })
  })
}

export async function getReviews(spotId: string): Promise<Review[]> {
  const q = query(
    collection(db, 'reviews'),
    where('spotId', '==', spotId),
    orderBy('createdAt', 'desc'),
    limit(30)
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => toReview(d.id, d.data() as Record<string, unknown>))
}

// ── Saves (bookmarks) ─────────────────────────────────────────────────────────
// Stored as a private subcollection under the owning user — users/{uid}/saved/{spotId}
// — so "is this spot saved" and "toggle save" are both single-document operations
// with no query needed, and Firestore rules can restrict the whole subcollection
// to its owner in one line.

/** Save a spot to the user's bookmarks. */
export async function saveSpot(uid: string, spotId: string): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'saved', spotId), {
    spotId,
    savedAt: serverTimestamp(),
  })
}

/** Remove a spot from the user's bookmarks. */
export async function unsaveSpot(uid: string, spotId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'saved', spotId))
}

/** Whether a spot is currently saved by the user. */
export async function isSpotSaved(uid: string, spotId: string): Promise<boolean> {
  const snap = await getDoc(doc(db, 'users', uid, 'saved', spotId))
  return snap.exists()
}

/** IDs of every spot the user has saved, most recently saved first. */
export async function getSavedSpotIds(uid: string): Promise<string[]> {
  const snap = await getDocs(
    query(collection(db, 'users', uid, 'saved'), orderBy('savedAt', 'desc'))
  )
  return snap.docs.map(d => d.id)
}

/** The user's saved spots, hydrated with full spot data, most recently saved first. */
export async function getSavedSpots(uid: string): Promise<Spot[]> {
  const spotIds = await getSavedSpotIds(uid)
  if (spotIds.length === 0) return []

  // Firestore's `in` operator caps at 30 values per query — chunk just in case
  // someone has saved a lot of spots.
  const chunks: string[][] = []
  for (let i = 0; i < spotIds.length; i += 30) chunks.push(spotIds.slice(i, i + 30))

  const chunkSnaps = await Promise.all(
    chunks.map(chunk => getDocs(query(collection(db, 'spots'), where(documentId(), 'in', chunk))))
  )
  const spotsById = new Map<string, Spot>()
  chunkSnaps.forEach(snap =>
    snap.docs.forEach(d => spotsById.set(d.id, toSpot(d.id, d.data() as Record<string, unknown>)))
  )

  // Preserve save order, and quietly skip any spot that's since been deleted.
  return spotIds.map(id => spotsById.get(id)).filter((s): s is Spot => !!s)
}

// ── Profile stats ──────────────────────────────────────────────────────────────

/** Real counts for a user's profile: spots they've added, reviews they've written, and saves. */
export async function getUserStats(
  uid: string
): Promise<{ spotsAdded: number; reviewsWritten: number; savedCount: number }> {
  const [spotsSnap, reviewsSnap, savedIds] = await Promise.all([
    getDocs(query(collection(db, 'spots'), where('addedBy', '==', uid))),
    getDocs(query(collection(db, 'reviews'), where('userId', '==', uid))),
    getSavedSpotIds(uid),
  ])
  return {
    spotsAdded: spotsSnap.size,
    reviewsWritten: reviewsSnap.size,
    savedCount: savedIds.length,
  }
}
