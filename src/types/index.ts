export type Category =
  | 'bbq-isaw'
  | 'kwek-kwek'
  | 'fishball'
  | 'taho'
  | 'halo-halo'
  | 'carinderia'
  | 'dessert'
  | 'other'

export interface GeoPoint {
  lat: number
  lng: number
}

export interface Spot {
  id: string
  name: string
  category: Category
  description: string
  barangay: string
  city: string
  address: string
  coords: GeoPoint
  imageUrl: string
  addedBy: string
  addedByName: string
  addedAt: Date
  avgRating: number
  reviewCount: number
  priceMin: number
  priceMax: number
  isVerified: boolean
}

export interface Review {
  id: string
  spotId: string
  userId: string
  userName: string
  userAvatar?: string
  rating: number
  text: string
  imageUrl?: string
  createdAt: Date
  language: 'filipino' | 'bisaya' | 'ilocano' | 'english' | 'mixed'
}

export interface User {
  uid: string
  displayName: string
  email: string
  photoURL?: string
  spotsAdded: number
  reviewsWritten: number
  joinedAt: Date
}

export type SortBy = 'nearest' | 'top-rated' | 'newest'
