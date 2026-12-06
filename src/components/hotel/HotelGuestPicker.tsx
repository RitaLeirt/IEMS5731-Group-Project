import { useEffect, useRef, useState } from 'react'
import { ChevronDown, User, Users } from 'lucide-react'

type Values = {
  adults: number
  children: number
  rooms: number
  childAges: number[]
}
type Props = Values & {
  onApply: (values: Values) => void
}

export default function HotelGuestPicker({ adults, children, rooms, childAges, onApply }: Props) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Values>({ adults, children, rooms, childAges })
  const [ageOpen, setAgeOpen] = useState<number | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const count = adults + children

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
    setDraft({ adults, children, rooms, childAges })
    setAgeOpen(null)
  }, [open, adults, children, rooms, childAges])

  const step = (key: 'adults' | 'children' | 'rooms', delta: number) => {
    setDraft(previous => {
      const minimum = key === 'adults' || key === 'rooms' ? 1 : 0
      const next = Math.max(minimum, previous[key] + delta)
      if (key === 'children') {
        const ages = [...previous.childAges]
        while (ages.length < next) ages.push(12)
        ages.length = next
        return { ...previous, children: next, childAges: ages }
      }
      return { ...previous, [key]: next }
    })
  }

  return (
    <div className="hotel-guest-wrap" ref={wrap}>
      <button
        type="button"
        className="hotel-guest-box"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        {count > 1 ? <Users size={19} aria-hidden="true" /> : <User size={19} aria-hidden="true" />}
        <span>{count}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="hotel-guest-menu">
          <div className="hotel-guest-line">
            <span>Adults</span>
            <span className="hotel-stepper">
              <button type="button" aria-label="Decrease adults" disabled={draft.adults <= 1} onClick={() => step('adults', -1)}>−</button>
              <b>{draft.adults}</b>
              <button type="button" aria-label="Increase adults" onClick={() => step('adults', 1)}>+</button>
            </span>
          </div>
          <div className="hotel-guest-line">
            <span>Children</span>
            <span className="hotel-stepper">
              <button type="button" aria-label="Decrease children" disabled={draft.children <= 0} onClick={() => step('children', -1)}>−</button>
              <b>{draft.children}</b>
              <button type="button" aria-label="Increase children" onClick={() => step('children', 1)}>+</button>
            </span>
          </div>
          {draft.childAges.map((age, index) => (
            <div className="hotel-child-age" key={index}>
              <span>Age of child {index + 1}</span>
              <button type="button" className="hotel-age-select" aria-expanded={ageOpen === index} onClick={() => setAgeOpen(current => current === index ? null : index)}>
                {age} <ChevronDown size={14} aria-hidden="true" />
              </button>
              {ageOpen === index && (
                <div className="hotel-age-list" role="listbox">
                  {Array.from({ length: 18 }, (_, value) => value).map(value => (
                    <button
                      key={value}
                      type="button"
                      role="option"
                      aria-selected={value === age}
                      className={value === age ? 'selected' : ''}
                      onClick={() => {
                        setDraft(previous => ({
                          ...previous,
                          childAges: previous.childAges.map((item, itemIndex) => itemIndex === index ? value : item)
                        }))
                        setAgeOpen(null)
                      }}
                    >{value}</button>
                  ))}
                </div>
              )}
            </div>
          ))}
          <div className="hotel-guest-actions">
            <button type="button" className="hotel-guest-cancel" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="hotel-guest-done" onClick={() => {
              onApply(draft)
              setOpen(false)
            }}>Done</button>
          </div>
        </div>
      )}
    </div>
  )
}
