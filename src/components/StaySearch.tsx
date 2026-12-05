import { MapPin, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

export function useStaySearch() {
  const [query, setQuery] = useSearchParams()
  const checkIn = query.get('depart') ?? '2027-01-07'
  const checkOut = query.get('returnDate') ?? '2027-01-14'
  const city = query.get('city') ?? 'Hong Kong'
  const nights = (Date.parse(checkOut) - Date.parse(checkIn)) / 86400000
  const change = (name: string, value: string) => {
    const next = new URLSearchParams(query)
    if (value) next.set(name, value)
    else if (name==='city' || name==='depart' || name==='returnDate') next.set(name,value)
    else next.delete(name)
    setQuery(next, { replace: true })
  }
  return { checkIn, checkOut, city, nights, change, query }
}

export function StayDates({ search }: { search: ReturnType<typeof useStaySearch> }) {
  const updateDate = (name:string,value:string,current:string) => {
    if(value!==current) search.change(name,value)
  }
  return <>
    <label>Check-in<input type="date" value={search.checkIn} onInput={(e)=>updateDate('depart',e.currentTarget.value,search.checkIn)} onChange={(e)=>updateDate('depart',e.currentTarget.value,search.checkIn)} /></label>
    <label>Check-out<input type="date" min={search.checkIn} value={search.checkOut} onInput={(e)=>updateDate('returnDate',e.currentTarget.value,search.checkOut)} onChange={(e)=>updateDate('returnDate',e.currentTarget.value,search.checkOut)} /></label>
    {!(search.nights > 0) && <p className="stay-form-note" role="status">Choose a check-out date after check-in to see trip totals.</p>}
  </>
}

export default function StaySearch({ search }: { search: ReturnType<typeof useStaySearch> }) {
  return <div className="stay-search">
    <div className="stay-city"><label htmlFor="stay-destination">Destination</label><span><MapPin size={15} aria-hidden="true" />
      <input id="stay-destination" value={search.city} onChange={(e) => search.change('city', e.target.value)} placeholder="Search a city" />
      {search.city && <button type="button" aria-label="Clear destination" onClick={() => search.change('city', '')}><X size={15} /></button>}
    </span></div>
    <StayDates search={search} />
  </div>
}
