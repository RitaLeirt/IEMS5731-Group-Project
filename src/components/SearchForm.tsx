import { useMemo, useState } from 'react'
import { ArrowLeftRight, CalendarDays, ChevronDown, Minus, Plus, Search, Users } from 'lucide-react'
import { airportCode, cabinLabels } from '../services/journey'
import { travelService } from '../services/travelService'
import type { Cabin, TripType } from '../types'

import type { SearchState } from '../App'
interface Props {
  search: SearchState
  onSearch: (criteria: SearchState) => void
}

const tripLabels = {
  round_trip: 'Round trip',
  one_way: 'One way',
}

export default function SearchForm({ search, onSearch }: Props) {
  const [tripType, setTripType] = useState<Exclude<TripType, 'multi_city'>>(search.tripType === 'one_way' ? 'one_way' : 'round_trip')
  const [cabin, setCabin] = useState<Cabin>(search.cabin)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [origin, setOrigin] = useState(search.origin)
  const [destination, setDestination] = useState(search.destination)
  const [depart, setDepart] = useState(search.depart)
  const [returnDate, setReturnDate] = useState(search.returnDate || search.depart)
  const [pax, setPax] = useState({ adults: 2, children: 0, infantsSeat: 0, infantsLap: 0 })

  const originOptions = useMemo(() => travelService.searchAirports(origin), [origin])
  const destinationOptions = useMemo(() => travelService.searchAirports(destination), [destination])

  const toggle = (name: string) => setOpenMenu((v) => (v === name ? null : name))

  const roundTrip = tripType === 'round_trip'
  const sameAirport = Boolean(origin.trim()) && airportCode(origin) === airportCode(destination)
  const datesValid = Boolean(depart && (!roundTrip || returnDate >= depart))
  const canSearch = Boolean(origin.trim() && destination.trim() && datesValid && !sameAirport)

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
          <button className="control-btn" onClick={() => toggle('pax')}><Users size={16} /> {pax.adults + pax.children + pax.infantsSeat + pax.infantsLap} <ChevronDown size={16} /></button>
          {openMenu === 'pax' && (
            <div className="mini-menu pax-menu">
              {([
                ['adults', 'Adults'], ['children', 'Children (Aged 2–11)'],
                ['infantsSeat', 'Infants (In seat)'], ['infantsLap', 'Infants (On lap)'],
              ] as const).map(([key, label]) => (
                <div className="pax-row" key={key}>
                  <span>{label}</span>
                  <div className="stepper">
                    <button onClick={() => setPax((p) => ({ ...p, [key]: Math.max(key === 'adults' ? 1 : 0, p[key] - 1) }))}><Minus size={14} /></button>
                    <b>{pax[key]}</b>
                    <button onClick={() => setPax((p) => ({ ...p, [key]: p[key] + 1 }))}><Plus size={14} /></button>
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
        <div className="field-wrap">
          <input aria-label="From" value={origin} onFocus={() => setOpenMenu('origin')} onChange={(e) => setOrigin(e.target.value)} placeholder="Where from?" />
          {openMenu === 'origin' && (
            <div className="suggestions">
              {originOptions.map((a) => <button key={a.code} onClick={() => { setOrigin(`${a.city} (${a.code})`); setOpenMenu(null) }}><b>{a.city}</b><small>{a.name}</small></button>)}
            </div>
          )}
        </div>
        <button className="swap-btn" onClick={() => { setOrigin(destination); setDestination(origin) }} aria-label="Swap cities"><ArrowLeftRight size={18} /></button>
        <div className="field-wrap">
          <input aria-label="To" value={destination} onFocus={() => setOpenMenu('destination')} onChange={(e) => setDestination(e.target.value)} placeholder="Where to?" />
          {openMenu === 'destination' && (
            <div className="suggestions">
              {destinationOptions.map((a) => <button key={a.code} onClick={() => { setDestination(`${a.city} (${a.code})`); setOpenMenu(null) }}><b>{a.city}</b><small>{a.name}</small></button>)}
            </div>
          )}
        </div>
      </div>

      <div className="date-row">
        <label><CalendarDays size={16} /> Departure <input type="date" value={depart} onChange={(e) => { setDepart(e.target.value); if (e.target.value > returnDate) setReturnDate(e.target.value) }} /></label>
        {tripType !== 'one_way' && <label><CalendarDays size={16} /> Return <input type="date" min={depart} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} /></label>}
      </div>

      {sameAirport && <p role="status">Choose different departure and arrival airports.</p>}
      <button className="primary-btn search-btn" disabled={!canSearch} onClick={() => onSearch({ origin: origin.trim(), destination: destination.trim(), depart, returnDate: roundTrip ? returnDate : '', cabin, tripType })}><Search size={18} /> Search</button>
    </div>
  )
}
