import {
  collection,
  addDoc,
  updateDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  increment,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from './firebase'
import type { Spot, Review, Category } from '../types'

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
  return ref.id
}

export async function getSpot(id: string): Promise<Spot | null> {
  const snap = await getDoc(doc(db, 'spots', id))
  if (!snap.exists()) return null
  return toSpot(snap.id, snap.data() as Record<string, unknown>)
}

export async function getNearbySpots(
  category: Category | 'all' = 'all',
  count = 20
): Promise<Spot[]> {
  const col = collection(db, 'spots')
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

// ── Reviews ───────────────────────────────────────────────────────────────────

export async function addReview(
  data: Omit<Review, 'id' | 'createdAt'>
): Promise<void> {
  await addDoc(collection(db, 'reviews'), {
    ...data,
    createdAt: serverTimestamp(),
  })

  const spotRef = doc(db, 'spots', data.spotId)
  const spotSnap = await getDoc(spotRef)
  if (spotSnap.exists()) {
    const sd = spotSnap.data() as Record<string, unknown>
    const current = (sd.avgRating as number) ?? 0
    const count = (sd.reviewCount as number) ?? 0
    const newAvg = (current * count + data.rating) / (count + 1)
    await updateDoc(spotRef, {
      avgRating: Math.round(newAvg * 10) / 10,
      reviewCount: increment(1),
    })
  }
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
