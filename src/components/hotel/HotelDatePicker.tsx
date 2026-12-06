import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'

type Props = {
  depart: string
  returnDate: string
  onApply: (depart: string, returnDate: string) => void
  onDayChange: (key: 'depart' | 'returnDate', value: string) => void
}

type Draft = { depart: string; returnDate: string }

const toISO = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const fromISO = (value: string) => {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  return year && month && day ? new Date(year, month - 1, day) : null
}
const shift = (value: string, delta: number) => {
  const date = fromISO(value)
  if (!date) return ''
  date.setDate(date.getDate() + delta)
  return toISO(date)
}
const formatShort = (value: string) => {
  const date = fromISO(value)
  if (!date) return 'Check-out'
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}
const monthLabel = (date: Date) => date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

export default function HotelDatePicker({ depart, returnDate, onApply, onDayChange }: Props) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'depart' | 'return'>('depart')
  const [draft, setDraft] = useState<Draft>({ depart, returnDate })
  const [view, setView] = useState(() => {
    const base = fromISO(depart) ?? new Date()
    return new Date(base.getFullYear(), base.getMonth(), 1)
  })
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  useEffect(() => {
    if (!open) return
    setDraft({ depart, returnDate })
    setMode('depart')
    const base = fromISO(depart) ?? new Date()
    setView(new Date(base.getFullYear(), base.getMonth(), 1))
  }, [open, depart, returnDate])

  const today = useMemo(() => toISO(new Date()), [])
  const months = [view, new Date(view.getFullYear(), view.getMonth() + 1, 1)]

  const chooseDate = (value: string) => {
    if (value < today) return
    if (mode === 'depart' || !draft.depart || value < draft.depart) {
      setDraft({ depart: value, returnDate: '' })
      setMode('return')
      return
    }
    setDraft({ ...draft, returnDate: value })
    setMode('depart')
  }

  const renderMonth = (month: Date) => {
    const year = month.getFullYear()
    const monthIndex = month.getMonth()
    const leading = (new Date(year, monthIndex, 1).getDay() + 6) % 7
    const total = new Date(year, monthIndex + 1, 0).getDate()
    const cells: (string | null)[] = [...Array(leading).fill(null)]
    for (let day = 1; day <= total; day++) cells.push(toISO(new Date(year, monthIndex, day)))
    return (
      <div className="hotel-calendar-month" key={`${year}-${monthIndex}`}>
        <strong>{monthLabel(month)}</strong>
        <div className="hotel-calendar-weekdays">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, index) => <span key={index}>{label}</span>)}
        </div>
        <div className="hotel-calendar-days">
          {cells.map((value, index) => {
            if (!value) return <span key={`blank-${index}`} className="hotel-day blank" />
            const isStart = value === draft.depart
            const isEnd = value === draft.returnDate
            const inRange = !!draft.depart && !!draft.returnDate && value > draft.depart && value < draft.returnDate
            const disabled = value < today || (mode === 'return' && !!draft.depart && value <= draft.depart)
            return (
              <button
                key={value}
                type="button"
                className={`hotel-day${isStart ? ' start' : ''}${isEnd ? ' end' : ''}${inRange ? ' in-range' : ''}${disabled ? ' disabled' : ''}`}
                disabled={disabled}
                onClick={() => chooseDate(value)}
              >
                {Number(value.slice(-2))}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  const doneEnabled = !!draft.depart && !!draft.returnDate && draft.returnDate > draft.depart
  const adjust = (key: 'depart' | 'returnDate', delta: number) => {
    const current = key === 'depart' ? draft.depart : draft.returnDate
    if (!current) return
    const next = shift(current, delta)
    if (!next) return
    if (key === 'depart' && draft.returnDate && next >= draft.returnDate) return
    if (key === 'returnDate' && draft.depart && next <= draft.depart) return
    setDraft(previous => ({ ...previous, [key]: next }))
    onDayChange(key, next)
  }

  return (
    <div className="hotel-date-wrap" ref={wrap}>
      <button type="button" className="hotel-date-group" onClick={() => setOpen(value => !value)} aria-expanded={open}>
        <span className={`hotel-date-field${mode === 'depart' && open ? ' focused' : ''}`} onClick={() => open && setMode('depart')}>
          <CalendarDays size={19} aria-hidden="true" />
          <span>{formatShort(open ? draft.depart : depart)}</span>
          <span className="hotel-date-arrows">
            <span role="button" tabIndex={0} aria-label="Previous check-in day" onClick={event => { event.stopPropagation(); adjust('depart', -1) }}><ChevronLeft size={16} /></span>
            <span role="button" tabIndex={0} aria-label="Next check-in day" onClick={event => { event.stopPropagation(); adjust('depart', 1) }}><ChevronRight size={16} /></span>
          </span>
        </span>
        <span className="hotel-date-divider" aria-hidden="true" />
        <span className={`hotel-date-field${mode === 'return' && open ? ' focused' : ''}`} onClick={() => open && setMode('return')}>
          <span>{formatShort(open ? draft.returnDate : returnDate)}</span>
          <span className="hotel-date-arrows">
            <span role="button" tabIndex={0} aria-label="Previous check-out day" onClick={event => { event.stopPropagation(); adjust('returnDate', -1) }}><ChevronLeft size={16} /></span>
            <span role="button" tabIndex={0} aria-label="Next check-out day" onClick={event => { event.stopPropagation(); adjust('returnDate', 1) }}><ChevronRight size={16} /></span>
          </span>
        </span>
      </button>
      {open && (
        <div className="hotel-date-popover" role="dialog" aria-label="Select dates">
          <button type="button" className="hotel-month-nav prev" aria-label="Previous month" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}><ChevronLeft size={18} /></button>
          <button type="button" className="hotel-month-nav next" aria-label="Next month" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}><ChevronRight size={18} /></button>
          <div className="hotel-calendars">{months.map(renderMonth)}</div>
          <div className="hotel-date-footer">
            <button type="button" className="hotel-date-reset" onClick={() => setDraft({ depart, returnDate })}>Reset</button>
            <button type="button" className="hotel-date-done" disabled={!doneEnabled} onClick={() => {
              onApply(draft.depart, draft.returnDate)
              setOpen(false)
            }}>Done</button>
          </div>
        </div>
      )}
    </div>
  )
}
