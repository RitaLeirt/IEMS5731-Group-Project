import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { SearchState } from '../App'

interface Props { search: SearchState; setSearch: (s: SearchState) => void }

const pad = (n: number) => String(n).padStart(2, '0')
const prices = [428, 392, 365, 318, 316, 342, 389, 405, 372, 341, 329, 355, 398, 421, 389, 360, 334, 322, 351, 389, 412, 398, 371, 346, 325, 318, 349, 392, 418, 402]

export default function CalendarPage({ search, setSearch }: Props) {
  const navigate = useNavigate()
  const [month, setMonth] = useState(0)
  const [start, setStart] = useState(7)
  const [end, setEnd] = useState<string | null>(14)
  const base = new Date(2026, 11 + month, 1)
  const year = base.getFullYear()
  const monthIndex = base.getMonth()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const leading = new Date(year, monthIndex, 1).getDay()
  const cells = Array.from({ length: leading + daysInMonth }, (_, i) => i < leading ? null : i - leading + 1)

  const choose = (day: number) => {
    if (!end || start > day) { setStart(day); setEnd(null) }
    else setEnd(String(day))
  }

  const apply = () => {
    const next = {
      ...search,
      depart: `${year}-${pad(monthIndex + 1)}-${pad(start)}`,
      returnDate: end ? `${year}-${pad(monthIndex + 1)}-${pad(Number(end))}` : search.returnDate,
    }
    setSearch(next)
    navigate('/flights/results')
  }

  return (
    <div className="calendar-page">
      <div className="calendar-tabs"><button className="active">Specific dates</button><button>Flexible dates</button></div>
      <div className="calendar-picker">
        <input value={search.depart} readOnly />
        <input value={search.returnDate} readOnly />
      </div>
      <div className="calendar-months">
        {[0, 1].map((offset) => {
          const d = new Date(year, monthIndex + offset, 1)
          const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
          const lead = d.getDay()
          const arr = Array.from({ length: lead + dim }, (_, i) => i < lead ? null : i - lead + 1)
          return (
            <div className="calendar-month" key={offset}>
              <div className="month-head"><button onClick={() => setMonth((m) => m - 1)}>‹</button><b>{d.toLocaleString('en-US', { month: 'long', year: 'numeric' })}</b><button onClick={() => setMonth((m) => m + 1)}>›</button></div>
              <div className="weekdays">{['S','M','T','W','T','F','S'].map((w, i) => <span key={i}>{w}</span>)}</div>
              <div className="calendar-grid">
                {arr.map((day, i) => {
                  if (!day) return <span key={i} />
                  const price = prices[(day + offset * 7) % prices.length]
                  const isStart = offset === 0 && day === start
                  const isEnd = offset === 1 && day === Number(end)
                  const inRange = offset === 0 ? day > start && end && day <= Number(end) : end && day <= Number(end)
                  return <button key={i} className={`${isStart ? 'start' : ''} ${isEnd ? 'end' : ''} ${inRange ? 'in-range' : ''}`} onClick={() => choose(day)}><b>{day}</b><small>{price <= 340 ? `US$${price}` : ''}</small></button>
                })}
              </div>
            </div>
          )
        })}
      </div>
      <div className="calendar-footer"><button className="link-btn" onClick={() => { setStart(7); setEnd('14') }}>Reset</button><button className="primary-btn" onClick={apply}>Done</button></div>
    </div>
  )
}
