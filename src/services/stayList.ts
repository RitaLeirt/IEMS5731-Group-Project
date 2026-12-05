import type { Hotel } from '../types'
import { defaultRentalFilters, travelService, type RentalFilters } from './travelService'

export const hotelFilterOptions = ['4+ rating', 'Under CNY 400', '4- or 5-star', 'Pool', 'Spa']

export function activeHotelFilters(query:URLSearchParams) {
  return (query.get('hotelFilters')||'').split(',').filter(value=>hotelFilterOptions.includes(value))
}

export function matchingHotels(city:string, filters:string[]):Hotel[] {
  const term=city.trim().toLowerCase()
  return travelService.searchHotels().filter(hotel=>hotel.city.toLowerCase().includes(term)&&filters.every(filter=>{
    if(filter==='4+ rating') return hotel.rating>=4
    if(filter==='Under CNY 400') return hotel.currency==='CNY'&&hotel.price<400
    if(filter==='4- or 5-star') return hotel.star>=4
    return hotel.amenities.includes(filter)
  }))
}

export function rentalFiltersFromQuery(value:string|null):RentalFilters {
  if(!value) return defaultRentalFilters
  try{
    const input=JSON.parse(value) as Partial<RentalFilters>|null
    if(!input || typeof input !== 'object') return defaultRentalFilters
    const defaults = defaultRentalFilters
    return {
      amenities:Array.isArray(input.amenities)?input.amenities.filter(v=>typeof v==='string'):defaults.amenities,
      propertyTypes:Array.isArray(input.propertyTypes)?input.propertyTypes.filter(v=>typeof v==='string'):defaults.propertyTypes,
      guestRating:typeof input.guestRating==='string'?input.guestRating:defaults.guestRating,
      bedrooms:typeof input.bedrooms==='string'?input.bedrooms:defaults.bedrooms,
      bathrooms:typeof input.bathrooms==='string'?input.bathrooms:defaults.bathrooms,
      sort:typeof input.sort==='string'?input.sort:defaults.sort,
      minPrice:typeof input.minPrice==='number'?input.minPrice:defaults.minPrice,
      maxPrice:typeof input.maxPrice==='number'?input.maxPrice:defaults.maxPrice,
    }
  } catch{return defaultRentalFilters}
}

export function matchingRentals(city:string,filters:RentalFilters) {
  const term=city.trim().toLowerCase()
  return travelService.searchRentals(filters).filter(rental=>rental.city.toLowerCase().includes(term))
}
