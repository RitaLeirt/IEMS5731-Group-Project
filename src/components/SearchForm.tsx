import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, CalendarDays, Check, Circle, MapPin, ChevronDown, ChevronLeft, ChevronRight, Minus, Plus, Search, Users } from 'lucide-react'
import { cabinLabels } from '../services/journey'
import PlaceInput from './PlaceInput'
import Modal from './Modal'
import CalendarPage from '../pages/CalendarPage'
import type { Cabin, TripType } from '../types'

import type { SearchState } from '../App'
interface Props {
  search: SearchState
  onSearch: (criteria: SearchState) => void
  compact?: boolean
  results?: boolean
  onDraft?: (criteria: SearchState) => void
}

const tripLabels = {
  round_trip: 'Round trip',
  one_way: 'One way',
  multi_city: 'Multi-city',
}

function ResultDate({ label, value, min, onChange, onOpen }: {
  label: string; value: string; min?: string; onChange: (date: string) => void; onOpen: () => void
}) {
  const formatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
  const date = new Date(value + 'T00:00:00Z')
  const shift = (days: number) => {
    const next = new Date(date)
    next.setUTCDate(next.getUTCDate() + days)
    return next.toISOString().slice(0, 10)
  }
  const valid = Number.isFinite(date.getTime())
  return <div className="flight-result-date">
    <button type="button" className="flight-date-picker" aria-label={label} aria-haspopup="dialog" onClick={onOpen}>
      {label === 'Departure' && <CalendarDays size={16} aria-hidden="true" />}
      <span>{valid ? formatter.format(date) : label}</span>
    </button>
    <button type="button" className="flight-date-arrow" aria-label={'Previous ' + label.toLowerCase() + ' day'} disabled={!valid || (!!min && shift(-1) < min)} onClick={() => onChange(shift(-1))}><ChevronLeft size={15} /></button>
    <button type="button" className="flight-date-arrow" aria-label={'Next ' + label.toLowerCase() + ' day'} disabled={!valid} onClick={() => onChange(shift(1))}><ChevronRight size={15} /></button>
  </div>
}

export default function SearchForm({ search, onSearch, onDraft, compact = false, results = false }: Props) {
  const [tripType, setTripType] = useState<TripType>(search.tripType)
  const [cabin, setCabin] = useState<Cabin>(search.cabin)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [origin, setOrigin] = useState(search.origin)
  const [destination, setDestination] = useState(search.destination)
  const [depart, setDepart] = useState(search.depart)
  const [returnDate, setReturnDate] = useState(search.returnDate || search.depart)
  const [pax, setPax] = useState(search.travellers)
  const [paxDraft, setPaxDraft] = useState(search.travellers)
  const [calendar, setCalendar] = useState<'departure' | 'return' | null>(null)
  const controls = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!openMenu) return
    const dismiss = (event: PointerEvent) => {
      if (!controls.current?.contains(event.target as Node)) setOpenMenu(null)
    }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpenMenu(null) }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [openMenu])
  const shownPax = openMenu === 'pax' ? paxDraft : pax

  const [extraLegs,setExtraLegs] = useState(search.extraLegs?.length ? search.extraLegs : [{origin:destination,destination:'',departDate:returnDate}]);
  useEffect(()=>{onDraft?.({...search,origin,destination,cabin,tripType,depart,returnDate,extraLegs,travellers:pax})},[search,origin,destination,cabin,tripType,depart,returnDate,pax,onDraft,extraLegs])
  const toggle = (name: string) => setOpenMenu((v) => (v === name ? null : name))

  const roundTrip = tripType === 'round_trip'
  const sameAirport = Boolean(origin.trim()) && origin === destination
  const datesValid = Boolean(depart && (!roundTrip || returnDate >= depart))
  const canSearch = Boolean(origin.trim() && destination.trim() && datesValid && (tripType !== 'multi_city' || extraLegs.length >= 1 && extraLegs.length <= 4 && extraLegs.every((l,i) => l.origin && l.destination && l.origin !== l.destination && l.departDate >= (i ? extraLegs[i-1].departDate : depart))) && !sameAirport && pax.infantsOnLap<=pax.adults)

  const updateDeparture = (value: string) => {
    setDepart(value)
    if (value > returnDate) setReturnDate(value)
  }
  const criteriaChanged = tripType !== search.tripType || cabin !== search.cabin ||
    origin !== search.origin || destination !== search.destination || depart !== search.depart ||
    (roundTrip && returnDate !== search.returnDate) || JSON.stringify(pax) !== JSON.stringify(search.travellers)

  return (
    <div className={compact ? "search-card flight-compact-search" : "search-card"}>
      <div className="search-controls" ref={controls}>
        <div className="control-wrap">
          <button className="control-btn" aria-expanded={openMenu==='trip'} onClick={() => toggle('trip')}>{compact && <ArrowLeftRight size={15} aria-hidden="true" />} {tripLabels[tripType]} <ChevronDown size={16} /></button>
          {openMenu === 'trip' && (
            <div className="mini-menu flight-search-menu" aria-label="Trip types">
              {(Object.keys(tripLabels) as Array<keyof typeof tripLabels>).map((key) => (
                <button key={key} className={tripType === key ? 'selected' : ''} onClick={() => { setTripType(key); setOpenMenu(null) }}><span className="flight-option-mark" aria-hidden="true">{tripType===key&&<Check size={15} />}</span>{tripLabels[key]}</button>
              ))}
            </div>
          )}
        </div>
        <div className="control-wrap">
          <button className="control-btn" aria-label="Travellers" aria-expanded={openMenu==='pax'} onClick={() => { setPaxDraft(pax); toggle('pax') }}><Users size={16} /> {pax.adults + pax.children + pax.infantsInSeat + pax.infantsOnLap} <ChevronDown size={16} /></button>
          {openMenu === 'pax' && (
            <div className="mini-menu pax-menu" role="group" aria-label="Passenger counts">
              {([
                ['adults', 'Adults'], ['children', 'Children (Aged 2–11)'],
                ['infantsInSeat', 'Infants (In seat)'], ['infantsOnLap', 'Infants (On lap)'],
              ] as const).map(([key, label]) => (
                <div className="pax-row" key={key}>
                  <span>{label.split(' (')[0]}{label.includes(' (')&&<small>{label.slice(label.indexOf(' (')+2,-1)}</small>}</span>
                  <div className="stepper">
                    <button aria-label={'Remove '+label} disabled={shownPax[key] <= (key==='adults' ? Math.max(1, shownPax.infantsOnLap) : 0)} onClick={() => setPaxDraft(p => ({ ...p, [key]: p[key] - 1 }))}><Minus size={14} /></button>
                    <b>{shownPax[key]}</b>
                    <button aria-label={'Add '+label} disabled={Object.values(shownPax).reduce((a,b)=>a+b,0)>=9 || (key==='infantsOnLap' && shownPax.infantsOnLap >= shownPax.adults)} onClick={() => setPaxDraft((p) => ({ ...p, [key]: p[key] + 1 }))}><Plus size={14} /></button>
                  </div>
                </div>
              ))}
              <div className="flight-pax-actions"><button onClick={() => setOpenMenu(null)}>Cancel</button><button className="done-btn" onClick={() => { setPax(paxDraft); setOpenMenu(null) }}>Done</button></div>
            </div>
          )}
        </div>
        <div className="control-wrap">
          <button className="control-btn" aria-expanded={openMenu==='cabin'} onClick={() => toggle('cabin')}>{cabinLabels[cabin]} <ChevronDown size={16} /></button>
          {openMenu === 'cabin' && (
            <div className="mini-menu flight-search-menu flight-cabin-menu" aria-label="Cabin choices">
              {(Object.keys(cabinLabels) as Cabin[]).map(key => (
                <div key={key}>
                  <button className={cabin === key ? 'selected' : ''} onClick={() => { setCabin(key); setOpenMenu(null) }}>
                    <span className="flight-option-mark" aria-hidden="true">{cabin===key&&<Check size={15} />}</span><span>{cabinLabels[key]}{results&&key==='economy'&&<small>Search all economy fares</small>}</span>
                  </button>
                  {results && key==='economy' && <button type="button" disabled><span className="flight-option-mark" aria-hidden="true" /><span>Economy without Basic<small>Fare families unavailable</small></span></button>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flight-search-fields">
      <div className="route-row">
        <div className="flight-place">{compact && <Circle size={15} aria-hidden="true" />}<PlaceInput label="From" displayName={results} value={origin} onSelect={setOrigin}/></div>
        <button className="swap-btn" onClick={() => { setOrigin(destination); setDestination(origin) }} aria-label="Swap cities"><ArrowLeftRight size={18} /></button>
        <div className="flight-place">{compact && <MapPin size={17} aria-hidden="true" />}<PlaceInput label="To" displayName={results} value={destination} onSelect={setDestination}/></div>
      </div>
      {results ? <div className="flight-result-dates">
        <ResultDate label="Departure" value={depart} onChange={updateDeparture} onOpen={() => setCalendar('departure')} />
        {roundTrip && <ResultDate label="Return" value={returnDate} min={depart} onChange={setReturnDate} onOpen={() => setCalendar('return')} />}
      </div> : <div className="date-row">
        <label><CalendarDays size={16} /> <span>Departure</span> <input aria-label="Departure" type="date" value={depart} onChange={(e) => { setDepart(e.target.value); if (e.target.value > returnDate) setReturnDate(e.target.value) }} /></label>
        {roundTrip && <label><CalendarDays size={16} /> <span>Return</span> <input aria-label="Return" type="date" min={depart} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} /></label>}
      </div>}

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
      {calendar && <Modal open title="Travel dates" hideHeader panelClassName="flight-date-modal" onClose={() => setCalendar(null)}>
        <CalendarPage embedded initialField={calendar} search={{...search, origin, destination, depart, returnDate, tripType, cabin, travellers:pax}}
          setSearch={next=>{setTripType(next.tripType);setDepart(next.depart);setReturnDate(next.returnDate);setCalendar(null)}} />
      </Modal>}
      {sameAirport && <p role="status">Choose different departure and arrival airports.</p>}
      {(!results || criteriaChanged) && <button className="primary-btn search-btn" disabled={!canSearch} onClick={() => onSearch({ ...search, extraLegs, travellers:pax, origin: origin.trim(), destination: destination.trim(), depart, returnDate: roundTrip ? returnDate : '', cabin, tripType })}><Search size={18} /> {results ? "Update results" : "Search"}</button>}
    </div>
  )
}
