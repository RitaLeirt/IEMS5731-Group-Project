import { airports, destinations, filterOptions, hotels, offers, rentals } from '../mock/data'
import type { Hotel, Rental } from '../types'

export interface RentalFilters {
  amenities: string[]
  propertyTypes: string[]
  guestRating: string
  bedrooms: string
  bathrooms: string
  minPrice: number
  maxPrice: number
  sort: string
}

export const defaultRentalFilters: RentalFilters = {
  amenities: [],
  propertyTypes: [],
  guestRating: 'any',
  bedrooms: '0+',
  bathrooms: '0+',
  minPrice: 0,
  maxPrice: 1600,
  sort: 'relevance',
}

const num = (value: string) => Number.parseInt(value, 10) || 0

export const travelService = {
  searchAirports(q: string) {
    const needle = q.trim().toLowerCase()
    if (!needle) return airports.slice(0, 6)
    return airports
      .filter((a) =>
        `${a.code} ${a.city} ${a.name} ${a.country}`.toLowerCase().includes(needle),
      )
      .slice(0, 8)
  },

  searchFlights(origin: string, destination: string) {
    return offers.map((offer) => {
      const adjusted = { ...offer }
      if (origin && destination && origin !== destination) {
        adjusted.segments = adjusted.segments.map((s, i) => ({
          ...s,
          origin: i === 0 ? origin : s.origin,
          destination: i === adjusted.segments.length - 1 ? destination : s.destination,
        }))
      }
      return adjusted
    })
  },

  getFilterOptions() {
    return filterOptions
  },

  searchRentals(filters: RentalFilters): Rental[] {
    let list = rentals.filter((r) => {
      if (filters.amenities.length && !filters.amenities.every((a) => r.amenities.includes(a))) return false
      if (filters.propertyTypes.length && !filters.propertyTypes.includes(r.propertyType)) return false
      if (filters.guestRating !== 'any' && r.rating < Number(filters.guestRating)) return false
      if (num(filters.bedrooms) && r.bedrooms < num(filters.bedrooms)) return false
      if (num(filters.bathrooms) && r.bathrooms < num(filters.bathrooms)) return false
      if (r.pricePerNight < filters.minPrice || r.pricePerNight > filters.maxPrice) return false
      return true
    })
    if (filters.sort === 'price_asc') list = [...list].sort((a, b) => a.pricePerNight - b.pricePerNight)
    if (filters.sort === 'rating_desc') list = [...list].sort((a, b) => b.rating - a.rating)
    if (filters.sort === 'reviews_desc') list = [...list].sort((a, b) => b.reviewCount - a.reviewCount)
    return list
  },

  searchHotels(): Hotel[] {
    return hotels
  },

  getDestinations() {
    return destinations
  },

  getRental(id: string) {
    return rentals.find((r) => r.id === id)
  },
}
