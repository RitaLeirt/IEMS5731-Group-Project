import { datesFor, journeyOffers } from './journey'
import { travelService } from './travelService'
import type { Cabin, FlightOffer } from '../types'

export interface ExploreFilters { stops:string; budget:string; maxHours:string; airline:string; carryOn?:number; alliance?:string }

// Membership in the course fixtures; not a live airline directory.
export const exploreAlliances = [
  {code:'oneworld',label:'Oneworld',members:['CX']},
  {code:'skyteam',label:'SkyTeam',members:['MU','CI']},
  {code:'star-alliance',label:'Star Alliance',members:['BR','NH','TG','SQ']},
]

export function matchesExploreFilters(offer:FlightOffer, filters:ExploreFilters) {
  return (!filters.stops || offer.stops <= Number(filters.stops))
    && (!filters.budget || (offer.currency === 'USD' && offer.price <= Number(filters.budget)))
    && (!filters.maxHours || offer.durationMinutes <= Number(filters.maxHours)*60)
    && (!filters.airline || filters.airline.split(",").includes(offer.airlineCode))
    && (!filters.alliance || exploreAlliances.some(group=>filters.alliance?.split(',').includes(group.code) && group.members.includes(offer.airlineCode)))
    && (!filters.carryOn || (offer.carryOnAllowance ?? 0) >= filters.carryOn)
}

export interface ExploreQuery extends ExploreFilters {
  cabin: Cabin
  city: string
  month: string
  depart: string
  returnDate: string
}

export async function searchExplore(query: ExploreQuery, signal: AbortSignal) {
  signal.throwIfAborted()
  const term = query.city.trim().toLowerCase()
  return travelService.getDestinations().filter(destination => {
    const dates = datesFor(destination)
    return `${destination.city} ${destination.country} ${destination.id}`.toLowerCase().includes(term)
      && (!query.month || dates.depart.startsWith(query.month))
      && (!query.depart || dates.depart === query.depart)
      && (!query.returnDate || dates.returnDate === query.returnDate)
  }).flatMap(destination => {
    if (query.cabin === 'economy' && !query.stops && !query.budget && !query.maxHours && !query.airline && !query.alliance && !query.carryOn) return [destination]
    const offers = journeyOffers(destination.id.toUpperCase(),'PVG',datesFor(destination).depart,query.cabin)
      .filter(offer => matchesExploreFilters(offer,query))
      .sort((a,b) => a.price-b.price)
    const best = offers[0]
    return best ? [{...destination, price:best.price, stops:best.stops,
      duration: Math.floor(best.durationMinutes/60)+' hrs '+best.durationMinutes%60+' min'}] : []
  })
}
