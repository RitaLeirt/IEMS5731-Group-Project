export type TripType = 'round_trip' | 'one_way' | 'multi_city'
export type Cabin = 'economy' | 'premium_economy' | 'business' | 'first'

export interface Airport {
  code: string
  name: string
  city: string
  country: string
  lat: number
  lng: number
}

export interface Airline {
  code: string
  name: string
  logo: string
}

export interface FlightSegment {
  origin: string
  destination: string
  departAt: string
  arriveAt: string
  flightNumber: string
  aircraft: string
  cabin: Cabin
}

export interface FlightOffer {
  id: string
  airlineCode: string
  price: number
  currency: string
  durationMinutes: number
  stops: number
  departTime: string
  arriveTime: string
  emissionsKg: number
  lowEmissions?: boolean
  carryOnAllowance?: number
  segments: FlightSegment[]
  bestScore: number
}

export interface Destination {
  id: string
  city: string
  country: string
  lat: number
  lng: number
  dateRange: string
  price: number
  currency: string
  stops: number
  duration: string
  image: string
  flights: Array<{ airline: string; price: number; duration: string; route: string }>
  hotels: Array<{ name: string; rating: number; reviews: string; price: number; tag: string }>
}

export interface Hotel {
  id: string
  name: string
  city: string
  rating: number
  reviews: string
  star: number
  price: number
  currency: string
  amenities: string[]
  image: string
  sponsored?: boolean
  lat: number
  lng: number
}

export interface Rental {
  id: string
  title: string
  city: string
  rating: number
  reviewCount: number
  propertyType: string
  bedrooms: number
  bathrooms: number
  sleeps: number
  amenities: string[]
  pricePerNight: number
  currency: string
  image: string
  provider: string
  lat: number
  lng: number
  neighbourhood: string
  nearbyScore: number
  reviews: Array<{ source: string; score: string; count: number; text: string; visited: string }>
}

export interface FilterOptionSet {
  price: { min: number; max: number; unlimitedSuffix: string; step: number }
  amenities: Array<{ code: string; label: string }>
  propertyTypes: Array<{ code: string; label: string }>
  guestRatings: Array<{ value: string; label: string }>
  roomOptions: string[]
  sortOptions: Array<{ code: string; label: string }>
}
