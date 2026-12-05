import {travelService} from './travelService'
import type {Cabin,Destination} from '../types'
export function datesFor(d:Destination){
  const match=d.dateRange.match(/^(\d+)(?: ([A-Za-z]+))?[–-](\d+) ([A-Za-z]+) (\d{4})$/)
  if(!match)throw new Error('Invalid demo date range: '+d.dateRange)
  const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
  const end=months.indexOf(match[4])+1,start=months.indexOf(match[2]||match[4])+1
  const iso=(year:number,month:number,day:string)=>[year,String(month).padStart(2,'0'),day.padStart(2,'0')].join('-')
  return {depart:iso(+match[5]-Number(start>end),start,match[1]),returnDate:iso(+match[5],end,match[3])}
}
export const demoDestinations=()=>travelService.getDestinations()
export function shiftDate(iso:string,days:number){
  const d=new Date(iso+'T12:00:00Z')
  d.setUTCDate(d.getUTCDate()+days)
  return d.toISOString().slice(0,10)
}
export function datePremium(reference:string,selected:string){
  const distance=Math.abs(Date.parse(selected)-Date.parse(reference))/86400000
  return Number.isFinite(distance)?(distance*17)%89:0
}
export function airportCode(value: string) {
  const query = value.trim()
  return query.match(/\(([A-Z0-9]{2,3})\)$/i)?.[1].toUpperCase()
    || travelService.searchAirports(query).find(airport =>
      [airport.city, airport.code, airport.name].some(label => label.toLowerCase() === query.toLowerCase())
    )?.code
    || query.toUpperCase()
}
export const cabinLabels:Record<Cabin,string> = {
  economy:'Economy',premium_economy:'Premium economy',business:'Business',first:'First',
}
const cabinMultipliers:Record<Cabin,number> = {
  economy:1,premium_economy:1.35,business:2.2,first:3.4,
}
export function journeyOffers(code:string,origin:string,depart?:string,cabin:Cabin='economy',returnDate?:string){
  const destination=demoDestinations().find(d=>d.id.toUpperCase()===code)
  if(!destination || origin!=='PVG')return []
  const reference=datesFor(destination)
  const tripPremium=datePremium(reference.depart,depart||reference.depart)+Math.round(datePremium(reference.returnDate,returnDate||reference.returnDate)*.45)
  return travelService.searchFlights(origin,code).filter(o=>o.segments.every(s=>s.origin!==s.destination) && o.stops>=destination.stops).map((offer,i)=>({...offer,
    currency:destination.currency, price:Math.round(cabinMultipliers[cabin]*(destination.price+tripPremium+([0,39,62,77,55,80,100,125][i]??i*16))),
    carryOnAllowance:offer.airlineCode==='9C'?0:1,
    segments:offer.segments.map(segment=>({...segment,cabin})),
  }))
}
