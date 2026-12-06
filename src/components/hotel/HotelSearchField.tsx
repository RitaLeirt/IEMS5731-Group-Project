import { useEffect, useRef, useState } from 'react'
import { BedDouble, Clock, Info, Plane, Search, X } from 'lucide-react'

type Props = {
  value: string
  onChange: (value: string) => void
  onHotelSearch: (value: string) => void
  onFlightSearch: (value: string) => void
}

export default function HotelSearchField({ value, onChange, onHotelSearch, onFlightSearch }: Props) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const query = value.trim()

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const hotelSuggestions = query ? [`${query} hotel`, `${query} hotels`, `${query} rental`] : []
  const flightSuggestions = query ? [
    `${query} to tpe`,
    `${query} express flight`,
    `${query} tpe flight schedule`,
    `${query} to tpe flight`,
    `${query} to khh`,
    `${query} to taipei flight`,
    `${query} to tpe`
  ] : []

  const chooseHotel = (text: string) => {
    onChange(text)
    onHotelSearch(text)
    setOpen(false)
  }
  const chooseFlight = (text: string) => {
    onFlightSearch(text)
    setOpen(false)
  }

  return (
    <div className="hotel-search-wrap" ref={wrap}>
      <label className="hotel-search-box">
        <Search size={20} aria-hidden="true" />
        <input
          aria-label="Hotel search"
          value={value}
          placeholder="Search hotels"
          onFocus={() => setOpen(true)}
          onChange={event => {
            onChange(event.target.value)
            setOpen(true)
          }}
          onKeyDown={event => {
            if (event.key === 'Enter' && hotelSuggestions[0]) chooseHotel(hotelSuggestions[0])
            if (event.key === 'Escape') setOpen(false)
          }}
        />
        {value !== '' && (
          <button type="button" aria-label="Clear search" onClick={() => {
            onChange('')
            setOpen(false)
          }}><X size={18} /></button>
        )}
      </label>
      {open && query && (
        <div className="hotel-suggestions" role="listbox">
          <div className="hotel-suggestions-heading">
            <span>Based on your recent activity</span>
            <Info size={15} aria-hidden="true" />
          </div>
          {hotelSuggestions.map((suggestion, index) => (
            <button key={suggestion} type="button" role="option" aria-selected="false" onClick={() => chooseHotel(suggestion)}>
              {index === 0 ? <Clock size={17} aria-hidden="true" /> : <BedDouble size={17} aria-hidden="true" />}
              <span>{suggestion}</span>
            </button>
          ))}
          {flightSuggestions.map(suggestion => (
            <button key={suggestion} type="button" role="option" aria-selected="false" onClick={() => chooseFlight(suggestion)}>
              <Plane size={17} aria-hidden="true" />
              <span>{suggestion}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
