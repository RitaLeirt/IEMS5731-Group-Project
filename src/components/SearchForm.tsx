import { useMemo, useState } from 'react'
import { ArrowLeftRight, CalendarDays, ChevronDown, Minus, Plus, Search, Users } from 'lucide-react'
import { travelService } from '../services/travelService'
import type { Cabin, TripType } from '../types'

interface Props {
  onSearch: (origin: string, destination: string) => void
}

const tripLabels: Record<TripType, string> = {
  round_trip: 'Round trip',
  one_way: 'One way',
  multi_city: 'Multi-city',
}

const cabinLabels: Record<Cabin, string> = {
  economy: 'Economy',
  premium_economy: 'Premium economy',
  business: 'Business',
  first: 'First',
}

export default function SearchForm({ onSearch }: Props) {
  const [tripType, setTripType] = useState<TripType>('round_trip')
  const [cabin, setCabin] = useState<Cabin>('economy')
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [origin, setOrigin] = useState('Shanghai')
  const [destination, setDestination] = useState('Hong Kong')
  const [depart, setDepart] = useState('2027-01-07')
  const [returnDate, setReturnDate] = useState('2027-01-14')
  const [pax, setPax] = useState({ adults: 2, children: 0, infantsSeat: 0, infantsLap: 0 })

  const originOptions = useMemo(() => travelService.searchAirports(origin), [origin])
  const destinationOptions = useMemo(() => travelService.searchAirports(destination), [destination])

  const toggle = (name: string) => setOpenMenu((v) => (v === name ? null : name))

  return (
    <div className="search-card">
      <div className="search-controls">
        <div className="control-wrap">
          <button className="control-btn" onClick={() => toggle('trip')}>{tripLabels[tripType]} <ChevronDown size={16} /></button>
          {openMenu === 'trip' && (
            <div className="mini-menu">
              {(Object.keys(tripLabels) as TripType[]).map((key) => (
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
                    <button onClick={() => setPax((p) => ({ ...p, [key]: Math.max(0, p[key] - 1) }))}><Minus size={14} /></button>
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
        <label><CalendarDays size={16} /> Departure <input type="date" value={depart} onChange={(e) => setDepart(e.target.value)} /></label>
        {tripType !== 'one_way' && <label><CalendarDays size={16} /> Return <input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} /></label>}
      </div>

      <button className="primary-btn search-btn" onClick={() => onSearch(origin, destination)}><Search size={18} /> Search</button>
    </div>
  )
}
