import { useState } from 'react'
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import {useApi,money,dayOffset,type Money} from '../services/api'
import {flightQuery,paramsFor} from '../services/searchState'
import type { SearchState } from '../App'
import './flights.css'

interface Props { search: SearchState; setSearch: (s: SearchState) => void; embedded?: boolean; initialField?: "departure" | "return" }

const pad = (n: number) => String(n).padStart(2, '0')
const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const dateLabel = new Intl.DateTimeFormat('en-US', {weekday:'short', month:'short', day:'numeric', timeZone:'UTC'})
const formatDate = (date:string) => date ? dateLabel.format(new Date(date+'T00:00:00Z')) : 'Select a date'

function useMonthPrices(search:SearchState,base:Date,month:number,choosingReturn:boolean,start:string,end:string,durationNights?:number){
  const year=base.getFullYear(),m=base.getMonth()+month
  const iso=(date:Date)=>date.toISOString().slice(0,10)
  const from=iso(new Date(Date.UTC(year,m,1))),to=iso(new Date(Date.UTC(year,m+1,0)))
  const round=search.tripType==='round_trip'
  return useApi<{points:{departDate:string;returnDate:string|null;minPrice:Money|null}[]}>('/flights/date-prices',{
    search:flightQuery(search),departFrom:choosingReturn?start:from,departTo:choosingReturn?start:to,
    ...(round ? choosingReturn ? { returnFrom:from, returnTo:to } :
      durationNights !== undefined ? { returnFrom:dayOffset(from,durationNights), returnTo:dayOffset(to,durationNights), durationNights } :
      { returnFrom:end||search.returnDate, returnTo:end||search.returnDate } : {})
  })
}
export default function CalendarPage({ search, setSearch, embedded = false, initialField = "departure" }: Props) {
  const [month, setMonth] = useState(0)
  const [start, setStart] = useState(search.depart)
  const [end, setEnd] = useState(search.returnDate)
  const [tripType, setTripType] = useState(search.tripType)
  const round = tripType === 'round_trip'
  const [field, setField] = useState(initialField)
  const choosingReturn = round && Boolean(start) && (embedded ? field === 'return' : !end)
  const originalNights = Math.max(0, (Date.parse(search.returnDate) - Date.parse(search.depart)) / 86400000 || 0)
  const [nights, setNights] = useState(originalNights)
  const durationNights = embedded && round && !choosingReturn ? nights : undefined
  const baseDate = embedded && initialField==='return' ? search.returnDate || search.depart : search.depart
  const base = new Date((baseDate || '2027-01-01') + 'T12:00:00')
  const origin=search.origin,destination=search.destination
  const criteria={...search,tripType}
  const firstMonth=useMonthPrices(criteria,base,month,choosingReturn,start,end,durationNights)
  const secondMonth=useMonthPrices(criteria,base,month+1,choosingReturn,start,end,durationNights)
  const chooseReturn = (date:string) => {
    setEnd(date)
    setNights(Math.round((Date.parse(date) - Date.parse(start)) / 86400000))
  }
  const choose = (date: string) => {
    if (choosingReturn && date >= start) chooseReturn(date)
    else {
      setStart(date)
      setEnd(durationNights !== undefined ? dayOffset(date,durationNights) : '')
      if (embedded && round) setField('return')
    }
  }
  const visiblePoints = [...(firstMonth.data?.points ?? []), ...(secondMonth.data?.points ?? [])]
  const cheapest = Math.min(...visiblePoints.map(point => point.minPrice?.amountMinor ?? Infinity))
  const selectedPrice = visiblePoints.find(point => point.departDate === start && (!round || point.returnDate === end))?.minPrice
  const apply = () => {
    setSearch({ ...criteria, depart: start, returnDate: round ? end : '' })
  }
  const reset = () => {
    setStart(search.depart)
    setEnd(search.returnDate)
    setTripType(search.tripType)
    setMonth(0)
    setField(initialField)
    setNights(originalNights)
  }
  const monthControls = <div className="flight-month-controls">
    <button type="button" className="flight-secondary" aria-label="Previous month" onClick={() => setMonth(m => m - 1)}><ChevronLeft size={18} /></button>
    <button type="button" className="flight-secondary" aria-label="Next month" onClick={() => setMonth(m => m + 1)}><ChevronRight size={18} /></button>
  </div>
  const dateFields = (round ? ['departure','return'] : ['departure']) as ('departure'|'return')[]
  const stepDate = (target:'departure'|'return', offset:number) => {
    const date = dayOffset(target==='return' ? end : start,offset)
    if (target === 'return') {
      chooseReturn(date)
    } else {
      setStart(date)
      if (round) setEnd(dayOffset(date,nights))
    }
    const [year,displayMonth] = date.split('-').map(Number)
    const monthOffset = (year-base.getFullYear())*12 + displayMonth-1-base.getMonth()
    if (monthOffset<month || monthOffset>month+1) setMonth(monthOffset)
    setField(target)
  }
  const durationControls = durationNights !== undefined && <div className="flight-calendar-duration">
    <button type="button" className="flight-secondary" aria-label="Shorter trip" disabled={!start || nights===0} onClick={()=>{setEnd(dayOffset(start,nights-1));setNights(nights-1)}}><ChevronLeft size={14}/></button>
    <span>{nights}-day trips</span>
    <button type="button" className="flight-secondary" aria-label="Longer trip" disabled={!start} onClick={()=>{setEnd(dayOffset(start,nights+1));setNights(nights+1)}}><ChevronRight size={14}/></button>
  </div>

  return (
    <section className={`calendar-page flight-calendar${embedded ? " flight-inline-calendar" : ""}`}
      data-field={embedded ? field : undefined} data-date-range={embedded && round && Boolean(start) && start<end}
      aria-labelledby="flight-calendar-title">
      {!embedded && <Link className="flight-calendar-back" to={'/flights/results?'+paramsFor(search)}><ArrowLeft size={16} /> Back to flights</Link>}
      {embedded ? <header className="flight-calendar-toolbar">
        <h3 className="flight-sr-only" id="flight-calendar-title">Choose travel dates</h3>
        <select className="flight-calendar-trip" aria-label="Trip type" value={tripType}
          onChange={event=>{
            const next = event.target.value === 'round_trip' ? 'round_trip' : 'one_way'
            setTripType(next)
            setField('departure')
            if (next==='round_trip' && start && (!end || end<start)) setEnd(dayOffset(start,nights))
          }}>
          <option value="round_trip">Round trip</option>
          <option value="one_way">One way</option>
        </select>
        <button type="button" className="flight-calendar-reset" onClick={reset}>Reset</button>
        <div className="flight-calendar-fields" aria-label="Selected dates">
          {dateFields.map(target=>{
            const departure = target==='departure'
            const date = departure ? start : end
            const label = (departure ? 'Departure' : 'Return')+' date'
            return <div key={target} className="flight-calendar-date" data-active={field===target}>
              <button type="button" className="flight-calendar-date-select" aria-label={label+', '+formatDate(date)}
                aria-pressed={field===target} onClick={()=>setField(target)}>
                {departure && <CalendarDays size={16} aria-hidden="true"/>}<span>{formatDate(date)}</span>
              </button>
              <button type="button" className="flight-calendar-date-step" aria-label={'Previous '+label.toLowerCase()}
                disabled={!date || (!departure && date<=start)} onClick={()=>stepDate(target,-1)}><ChevronLeft size={15}/></button>
              <button type="button" className="flight-calendar-date-step" aria-label={'Next '+label.toLowerCase()}
                disabled={!date} onClick={()=>stepDate(target,1)}><ChevronRight size={15}/></button>
            </div>
          })}
        </div>
        <span className="flight-sr-only" role="status">{choosingReturn?'Select your return date':'Select your departure date'}</span>
      </header> : <>
      <header className="flight-calendar-header">
        <div>
          <h1 id="flight-calendar-title">Choose travel dates</h1>
          <p role="status">{choosingReturn ? 'Select your return date' : 'Select your departure date'}</p>
        </div>
        {monthControls}
      </header>
      <div className="flight-selected-dates" aria-label="Selected dates">
        <span>Departure <strong>{start || 'Select a date'}</strong></span>
        {round && <span>Return <strong>{end || 'Select a date'}</strong></span>}
        <span className="flight-calendar-route">{origin} to {destination}<small>Total party fares</small></span>
      </div></>}
      {(firstMonth.error||secondMonth.error)&&<p role="alert">Prices unavailable. You can still choose dates. <button onClick={()=>{firstMonth.retry();secondMonth.retry()}}>Retry</button></p>}
      <div className="flight-calendar-window">
      {embedded && monthControls}
      <div className="calendar-months">
        {[0, 1].map(offset => {
          const date = new Date(base.getFullYear(), base.getMonth() + month + offset, 1)
          const year = date.getFullYear()
          const currentMonth = date.getMonth()
          const days = new Date(year, currentMonth + 1, 0).getDate()
          const leadingDays = date.getDay()
          return (
            <div className="calendar-month" key={offset}>
              <h2>{date.toLocaleString('en-US', { month: 'long', year: 'numeric' })}</h2>
              <div className="weekdays">{weekdayNames.map(day => <span key={day}>
                {embedded ? <><span aria-hidden="true">{day[0]}</span><span className="flight-sr-only">{day}</span></> : day}
              </span>)}</div>
              <div className="calendar-grid">
                {Array.from({ length: leadingDays + days }, (_, i) => {
                  const day = i - leadingDays + 1
                  if (day < 1) return <span key={i} />
                  const iso = [year, pad(currentMonth + 1), pad(day)].join('-')
                  const isStart = iso === start
                  const isEnd = round && iso === end
                  const inRange = round && iso > start && iso < end
                  const points=(offset?secondMonth:firstMonth).data?.points??[]
                  const quote=points.find(p=>choosingReturn?p.returnDate===iso:p.departDate===iso)?.minPrice
                  const price=quote?money(quote):''
                  return <button
                    key={i}
                    className={`${isStart ? 'start' : ''} ${isEnd ? 'end' : ''} ${inRange ? 'in-range' : ''}`}
                    aria-label={price ? iso + ', from ' + price : iso}
                    aria-pressed={isStart || isEnd}
                    onClick={() => choose(iso)}
                  ><b>{day}</b>{(price || embedded) && <small className={price && embedded && quote?.amountMinor===cheapest ? 'flight-date-best' : undefined}>{price}</small>}</button>
                })}
              </div>
            </div>
          )
        })}
      </div>
      </div>
      <div className="calendar-footer">
        {embedded ? <div className="flight-calendar-price-guide">
          <div><span>Showing prices in {search.currency}{durationControls ? ' for' : ''}</span>{durationControls}</div>
          {Number.isFinite(cheapest) && <p>Underlined fares are the lowest shown.</p>}
        </div> : <button type="button" className="flight-secondary" onClick={reset}>Reset</button>}
        <div className="flight-calendar-actions">
          {embedded && selectedPrice && <span className="flight-calendar-fare"><strong>from {money(selectedPrice)}</strong><small>{round?'round trip price':'one-way price'}</small></span>}
          <button type="button" className="flight-primary" disabled={!start || (round && !end)} onClick={apply}>{embedded ? "Done" : "Apply dates"}</button>
        </div>
      </div>
    </section>
  )
}
