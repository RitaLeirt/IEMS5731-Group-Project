import { useEffect, useState } from 'react'
import { ArrowLeftRight, CalendarDays, ChevronDown, Minus, Plus, Search, Users } from 'lucide-react'
import { cabinLabels } from '../services/journey'
import PlaceInput from './PlaceInput'
import type { Cabin, TripType } from '../types'

import type { SearchState } from '../App'
interface Props {
  search: SearchState
  onSearch: (criteria: SearchState) => void
  onDraft?: (criteria: SearchState) => void
}

const tripLabels = {
  round_trip: 'Round trip',
  one_way: 'One way',
  multi_city: 'Multi-city',
}

export default function SearchForm({ search, onSearch, onDraft }: Props) {
  const [tripType, setTripType] = useState<TripType>(search.tripType)
  const [cabin, setCabin] = useState<Cabin>(search.cabin)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [origin, setOrigin] = useState(search.origin)
  const [destination, setDestination] = useState(search.destination)
  const [depart, setDepart] = useState(search.depart)
  const [returnDate, setReturnDate] = useState(search.returnDate || search.depart)
  const [pax, setPax] = useState(search.travellers)

  const [extraLegs,setExtraLegs] = useState(search.extraLegs?.length ? search.extraLegs : [{origin:destination,destination:'',departDate:returnDate}]);
  useEffect(()=>{onDraft?.({...search,origin,destination,cabin,tripType,depart,returnDate,extraLegs,travellers:pax})},[search,origin,destination,cabin,tripType,depart,returnDate,pax,onDraft,extraLegs])
  const toggle = (name: string) => setOpenMenu((v) => (v === name ? null : name))

  const roundTrip = tripType === 'round_trip'
  const sameAirport = Boolean(origin.trim()) && origin === destination
  const datesValid = Boolean(depart && (!roundTrip || returnDate >= depart))
  const canSearch = Boolean(origin.trim() && destination.trim() && datesValid && (tripType !== 'multi_city' || extraLegs.length >= 1 && extraLegs.length <= 4 && extraLegs.every((l,i) => l.origin && l.destination && l.origin !== l.destination && l.departDate >= (i ? extraLegs[i-1].departDate : depart))) && !sameAirport && pax.infantsOnLap<=pax.adults)

  return (
    <div className="search-card">
      <div className="search-controls">
        <div className="control-wrap">
          <button className="control-btn" onClick={() => toggle('trip')}>{tripLabels[tripType]} <ChevronDown size={16} /></button>
          {openMenu === 'trip' && (
            <div className="mini-menu">
              {(Object.keys(tripLabels) as Array<keyof typeof tripLabels>).map((key) => (
                <button key={key} className={tripType === key ? 'selected' : ''} onClick={() => { setTripType(key); setOpenMenu(null) }}>{tripLabels[key]}</button>
              ))}
            </div>
          )}
        </div>
        <div className="control-wrap">
          <button className="control-btn" aria-label="Travellers" onClick={() => toggle('pax')}><Users size={16} /> {pax.adults + pax.children + pax.infantsInSeat + pax.infantsOnLap} <ChevronDown size={16} /></button>
          {openMenu === 'pax' && (
            <div className="mini-menu pax-menu">
              {([
                ['adults', 'Adults'], ['children', 'Children (Aged 2–11)'],
                ['infantsInSeat', 'Infants (In seat)'], ['infantsOnLap', 'Infants (On lap)'],
              ] as const).map(([key, label]) => (
                <div className="pax-row" key={key}>
                  <span>{label}</span>
                  <div className="stepper">
                    <button aria-label={'Remove '+label} onClick={() => setPax((p) => ({ ...p, [key]: Math.max(key === 'adults' ? 1 : 0, p[key] - 1) }))}><Minus size={14} /></button>
                    <b>{pax[key]}</b>
                    <button aria-label={'Add '+label} disabled={Object.values(pax).reduce((a,b)=>a+b,0)>=9} onClick={() => setPax((p) => ({ ...p, [key]: p[key] + 1 }))}><Plus size={14} /></button>
                  </div>
                </div>
              ))}
              <button className="done-btn" onClick={() => setOpenMenu(null)}>Done</button>
            </div>
          )}
        </div>
        <div className="control-wrap">
          <button className="control-btn" onClick={() => toggle('cabin')}>{cabinLabels[cabin]} <ChevronDown size={16} /></button>
          {openMenu === 'cabin' && (
            <div className="mini-menu">
              {(Object.keys(cabinLabels) as Cabin[]).map((key) => (
                <button key={key} className={cabin === key ? 'selected' : ''} onClick={() => { setCabin(key); setOpenMenu(null) }}>{cabinLabels[key]}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="route-row">
        <PlaceInput label="From" value={origin} onSelect={setOrigin}/>
        <button className="swap-btn" onClick={() => { setOrigin(destination); setDestination(origin) }} aria-label="Swap cities"><ArrowLeftRight size={18} /></button>
        <PlaceInput label="To" value={destination} onSelect={setDestination}/>
      </div>
      <div className="date-row">
        <label><CalendarDays size={16} /> Departure <input type="date" value={depart} onChange={(e) => { setDepart(e.target.value); if (e.target.value > returnDate) setReturnDate(e.target.value) }} /></label>
        {roundTrip && <label><CalendarDays size={16} /> Return <input type="date" min={depart} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} /></label>}
      </div>

      {tripType === 'multi_city' && <section aria-label="Additional flights">
        {extraLegs.map((l,i) => {
          const update = (v:Partial<typeof l>) => setExtraLegs(rows => rows.map((r,j) => j === i ? {...r,...v} : r));
          return <fieldset key={i}><legend>Flight {i+2}</legend>
            <PlaceInput label={'From '+(i+2)} value={l.origin} onSelect={origin=>update({origin})}/>
            <PlaceInput label={'To '+(i+2)} value={l.destination} onSelect={destination=>update({destination})}/>
            <label>Departure {i+2}<input type="date" min={i ? extraLegs[i-1].departDate : depart} value={l.departDate} onChange={e=>update({departDate:e.target.value})}/></label>
            <button disabled={extraLegs.length<=1} onClick={()=>setExtraLegs(rows=>rows.filter((_,j)=>j!==i))}>Remove flight {i+2}</button>
          </fieldset>;
        })}
        <button disabled={extraLegs.length>=4} onClick={()=>setExtraLegs(rows=>[...rows,{origin:rows[rows.length-1]?.destination ?? '',destination:'',departDate:rows[rows.length-1]?.departDate ?? depart}])}>Add flight</button>
      </section>}
      {sameAirport && <p role="status">Choose different departure and arrival airports.</p>}
      <button className="primary-btn search-btn" disabled={!canSearch} onClick={() => onSearch({ ...search, extraLegs, travellers:pax, origin: origin.trim(), destination: destination.trim(), depart, returnDate: roundTrip ? returnDate : '', cabin, tripType })}><Search size={18} /> Search</button>
    </div>
  )
}
