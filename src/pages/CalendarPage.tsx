import { useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import {useApi,money,dayOffset,type Money} from '../services/api'
import {flightQuery,paramsFor} from '../services/searchState'
import type { SearchState } from '../App'
import './flights.css'

interface Props { search: SearchState; setSearch: (s: SearchState) => void; embedded?: boolean; initialField?: "departure" | "return"; onCancel?: () => void }

const pad = (n: number) => String(n).padStart(2, '0')
const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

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
export default function CalendarPage({ search, setSearch, embedded = false, initialField = "departure", onCancel }: Props) {
  const [month, setMonth] = useState(0)
  const [start, setStart] = useState(search.depart)
  const [end, setEnd] = useState(search.returnDate)
  const round = search.tripType === 'round_trip'
  const [field, setField] = useState(initialField)
  const choosingReturn = round && Boolean(start) && (embedded ? field === 'return' : !end)
  const originalNights = Math.max(0, (Date.parse(search.returnDate) - Date.parse(search.depart)) / 86400000 || 0)
  const [nights, setNights] = useState(originalNights)
  const durationNights = embedded && round && !choosingReturn ? nights : undefined
  const baseDate = embedded && initialField==='return' ? search.returnDate || search.depart : search.depart
  const base = new Date((baseDate || '2027-01-01') + 'T12:00:00')
  const origin=search.origin,destination=search.destination
  const firstMonth=useMonthPrices(search,base,month,choosingReturn,start,end,durationNights)
  const secondMonth=useMonthPrices(search,base,month+1,choosingReturn,start,end,durationNights)
  const choose = (date: string) => {
    if (choosingReturn && date >= start) setEnd(date)
    else {
      setStart(date)
      setEnd(durationNights !== undefined ? dayOffset(date,durationNights) : '')
      if (embedded && round) setField('return')
    }
  }
  const visiblePoints = [...(firstMonth.data?.points ?? []), ...(secondMonth.data?.points ?? [])]
  const cheapest = Math.min(...visiblePoints.map(point => point.minPrice?.amountMinor ?? Infinity))
  const apply = () => {
    setSearch({ ...search, depart: start, returnDate: round ? end : '' })
  }

  return (
    <section className={`calendar-page flight-calendar${embedded ? " flight-inline-calendar" : ""}`} aria-labelledby="flight-calendar-title">
      {!embedded && <Link className="flight-calendar-back" to={'/flights/results?'+paramsFor(search)}><ArrowLeft size={16} /> Back to flights</Link>}
      <header className="flight-calendar-header">
        <div>
          {embedded ? <h3 id="flight-calendar-title">Choose travel dates</h3> : <h1 id="flight-calendar-title">Choose travel dates</h1>}
          <p role="status">{choosingReturn ? 'Select your return date' : 'Select your departure date'}</p>
        </div>
        <div className="flight-month-controls">
          <button className="flight-secondary" aria-label="Previous month" onClick={() => setMonth(m => m - 1)}><ChevronLeft size={18} /></button>
          <button className="flight-secondary" aria-label="Next month" onClick={() => setMonth(m => m + 1)}><ChevronRight size={18} /></button>
        </div>
      </header>
      <div className="flight-selected-dates" aria-label="Selected dates">
        <span>{embedded ? <button type="button" aria-pressed={field==='departure'} onClick={()=>setField('departure')}>Departure <strong>{start || 'Select a date'}</strong></button> : <>Departure <strong>{start || 'Select a date'}</strong></>}</span>
        {round && <span>{embedded ? <button type="button" aria-pressed={field==='return'} onClick={()=>setField('return')}>Return <strong>{end || 'Select a date'}</strong></button> : <>Return <strong>{end || 'Select a date'}</strong></>}</span>}
        <span className="flight-calendar-route">{origin} to {destination}<small>Total party fares</small></span>
      </div>
      {(firstMonth.error||secondMonth.error)&&<p role="alert">Prices unavailable. You can still choose dates. <button onClick={()=>{firstMonth.retry();secondMonth.retry()}}>Retry</button></p>}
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
              <div className="weekdays">{weekdayNames.map(day => <span key={day}>{day}</span>)}</div>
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
                  ><b>{day}</b>{price && <small className={embedded && quote?.amountMinor===cheapest ? 'flight-date-best' : undefined}>{price}</small>}</button>
                })}
              </div>
            </div>
          )
        })}
      </div>
      {durationNights !== undefined && <div className="flight-calendar-duration">
        <button className="flight-secondary" aria-label="Shorter trip" disabled={nights===0} onClick={()=>{setEnd(dayOffset(start,nights-1));setNights(nights-1)}}><ChevronLeft size={14}/></button>
        <span>{nights} {nights===1?'night':'nights'}</span>
        <button className="flight-secondary" aria-label="Longer trip" onClick={()=>{setEnd(dayOffset(start,nights+1));setNights(nights+1)}}><ChevronRight size={14}/></button>
      </div>}
      <div className="calendar-footer">
        <button className="flight-secondary" onClick={() => { setStart(search.depart); setEnd(search.returnDate); setMonth(0); setField(initialField); setNights(originalNights) }}>Reset</button>
        {embedded && <button className="flight-secondary" onClick={onCancel}>Cancel</button>}
        <button className="flight-primary" disabled={!start || (round && !end)} onClick={apply}>{embedded ? "Done" : "Apply dates"}</button>
      </div>
    </section>
  )
}
