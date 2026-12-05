import { useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { airportCode, journeyOffers } from '../services/journey'
import { currencySymbol } from '../mock/data'
import type { SearchState } from '../App'
import './flights.css'

interface Props { search: SearchState; setSearch: (s: SearchState) => void }

const pad = (n: number) => String(n).padStart(2, '0')
const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function CalendarPage({ search, setSearch }: Props) {
  const navigate = useNavigate()
  const [month, setMonth] = useState(0)
  const [start, setStart] = useState(search.depart)
  const [end, setEnd] = useState(search.returnDate)
  const round = search.tripType === 'round_trip'
  const choosingReturn = round && Boolean(start) && !end
  const base = new Date((search.depart || '2027-01-01') + 'T12:00:00')
  const origin = airportCode(search.origin)
  const destination = airportCode(search.destination)
  const choose = (date: string) => {
    if (choosingReturn && date >= start) setEnd(date)
    else {
      setStart(date)
      setEnd('')
    }
  }
  const apply = () => {
    setSearch({ ...search, depart: start, returnDate: round ? end : '' })
    navigate('/flights/results')
  }

  return (
    <section className="calendar-page flight-calendar" aria-labelledby="flight-calendar-title">
      <Link className="flight-calendar-back" to="/flights/results"><ArrowLeft size={16} /> Back to flights</Link>
      <header className="flight-calendar-header">
        <div>
          <h1 id="flight-calendar-title">Choose travel dates</h1>
          <p role="status">{choosingReturn ? 'Select your return date' : 'Select your departure date'}</p>
        </div>
        <div className="flight-month-controls">
          <button className="flight-secondary" aria-label="Previous month" onClick={() => setMonth(m => m - 1)}><ChevronLeft size={18} /></button>
          <button className="flight-secondary" aria-label="Next month" onClick={() => setMonth(m => m + 1)}><ChevronRight size={18} /></button>
        </div>
      </header>
      <div className="flight-selected-dates" aria-label="Selected dates">
        <span>Departure <strong>{start || 'Select a date'}</strong></span>
        {round && <span>Return <strong>{end || 'Select a date'}</strong></span>}
        <span className="flight-calendar-route">{origin} to {destination}<small>Sample fares per traveler</small></span>
      </div>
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
                  const offers = journeyOffers(destination,origin,choosingReturn?start:iso,search.cabin,round?(choosingReturn?iso:end||search.returnDate):undefined)
                  const price = offers.length ? currencySymbol(offers[0].currency) + Math.min(...offers.map(o => o.price)) : ''
                  return <button
                    key={i}
                    className={`${isStart ? 'start' : ''} ${isEnd ? 'end' : ''} ${inRange ? 'in-range' : ''}`}
                    aria-label={price ? iso + ', from ' + price : iso}
                    aria-pressed={isStart || isEnd}
                    onClick={() => choose(iso)}
                  ><b>{day}</b>{price && <small>{price}</small>}</button>
                })}
              </div>
            </div>
          )
        })}
      </div>
      <div className="calendar-footer">
        <button className="flight-secondary" onClick={() => { setStart(search.depart); setEnd(search.returnDate); setMonth(0) }}>Reset</button>
        <button className="flight-primary" disabled={!start || (round && !end)} onClick={apply}>Apply dates</button>
      </div>
    </section>
  )
}

