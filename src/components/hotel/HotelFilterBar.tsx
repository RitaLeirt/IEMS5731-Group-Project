import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import HotelAllFilters from './HotelAllFilters'
import {
  ArrowUpDown,
  Award,
  Banknote,
  BedDouble,
  BriefcaseBusiness,
  Car,
  ChevronDown,
  Coffee,
  Home,
  Leaf,
  SlidersHorizontal,
  Star,
  Tag,
  Utensils,
  Waves,
  Wifi,
  X,
  Zap
} from 'lucide-react'

type Props = {
  params: URLSearchParams
  onChange: (key: string, value: string, keepEmpty?: boolean) => void
  onToggle: (key: string, value: string) => void
  onClearAll: () => void
  resultCount?: number
}

type ChipProps = {
  id: string
  icon: ReactNode
  label: string
  active?: boolean
  openId: string | null
  setOpenId: (id: string | null) => void
  panelClass?: string
  children?: ReactNode
}

function Chip({ id, icon, label, active, openId, setOpenId, panelClass = '', children }: ChipProps) {
  const open = openId === id
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)

  useEffect(() => {
    if (!open || !button.current) return
    const rect = button.current.getBoundingClientRect()
    setPosition({ top: rect.bottom + 7, left: Math.max(12, Math.min(rect.left, window.innerWidth - 560)) })
  }, [open])

  useEffect(() => {
    if (!open) return
    const dismiss = (event: MouseEvent) => {
      const target = event.target as Node
      if (button.current?.contains(target) || panel.current?.contains(target)) return
      setOpenId(null)
    }
    document.addEventListener('mousedown', dismiss)
    return () => document.removeEventListener('mousedown', dismiss)
  }, [open, setOpenId])

  return (
    <div className={`hotel-chip-wrap${open ? ' open' : ''}`}>
      <button
        ref={button}
        type="button"
        className={`hotel-chip${active ? ' active' : ''}${open ? ' open' : ''}`}
        aria-expanded={open}
        onClick={() => setOpenId(open ? null : id)}
      >
        {icon}
        <span>{label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && position && createPortal(
        <div ref={panel} className={`hotel-filter-panel ${panelClass}`} style={{ top: position.top, left: position.left }}>
          {children}
        </div>,
        document.body
      )}
    </div>
  )
}

function PanelHead({ title, onClose }: { title: string; onClose: () => void }) {
  return <div className="hotel-panel-head"><strong>{title}</strong><button type="button" aria-label={`Close ${title}`} onClick={onClose}><X size={18} /></button></div>
}

function PanelFoot({ onClear }: { onClear: () => void }) {
  return <div className="hotel-panel-foot"><button type="button" onClick={onClear}>Clear</button></div>
}

const amenities = [
  { code: 'wifi', label: 'Free Wi-Fi', icon: Wifi },
  { code: 'breakfast', label: 'Free breakfast', icon: Coffee },
  { code: 'restaurant', label: 'Restaurant', icon: Utensils },
  { code: 'bar', label: 'Bar', icon: Coffee },
  { code: 'child_friendly', label: 'Child-friendly', icon: BedDouble },
  { code: 'pet_friendly', label: 'Pet-friendly', icon: Home },
  { code: 'free_parking', label: 'Free parking', icon: Car },
  { code: 'parking', label: 'Parking', icon: Car },
  { code: 'ev_charger', label: 'EV charger', icon: Zap },
  { code: 'room_service', label: 'Room service', icon: Coffee },
  { code: 'fitness_centre', label: 'Fitness centre', icon: Award },
  { code: 'spa', label: 'Spa', icon: Leaf },
  { code: 'pool', label: 'Pool', icon: Waves },
  { code: 'indoor_pool', label: 'Indoor pool', icon: Waves }
]

const propertyTypes = [
  'Bed and breakfasts', 'Spa hotels', 'Resorts', 'Motels', 'Inns', 'Hostels', 'Boutique hotels', 'Beach hotels', 'Other'
]

const brands = [
  'Accor Live Limitless', 'Best Western International', 'Four Seasons', 'Hilton Honors', 'Hyatt',
  'IHG Hotels & Resorts', 'Marriott Bonvoy', 'Swiss-Belhotel International', 'Wyndham Hotels & Resorts'
]

const sortItems = [
  { label: 'Relevance', value: '' },
  { label: 'Lowest price', value: 'price_asc' },
  { label: 'Highest rating', value: 'rating_desc' },
  { label: 'Most reviewed', value: 'reviews_desc' }
]

const classCards = [
  { value: '2', title: '2-star', note: 'Just the basics' },
  { value: '3', title: '3-star', note: 'Quality comfort' },
  { value: '4', title: '4-star', note: 'Lots of extras' },
  { value: '5', title: '5-star', note: 'Top service' }
]

export default function HotelFilterBar({ params, onChange, onToggle, onClearAll, resultCount = 0 }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [allOpen, setAllOpen] = useState(false)
  const allButton = useRef<HTMLButtonElement>(null)
  const selected = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean)
  const close = () => setOpenId(null)

  useEffect(() => {
    if (!allOpen) return
    const dismiss = (event: MouseEvent) => {
      const target = event.target as Node
      if (allButton.current?.contains(target) || (target as Element).closest?.('.hotel-all-modal')) return
      setAllOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAllOpen(false)
    }
    document.addEventListener('mousedown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [allOpen])

  const activeKeys = ['minRating', 'minNightlyPrice', 'maxNightlyPrice', 'hotelClasses', 'propertyTypes', 'amenityCodes', 'staySort', 'offers', 'brands', 'ecoCertified', 'specialOffers']
  const activeCount = activeKeys.filter(key => params.has(key) && params.get(key) !== '').length
  const maxPrice = Number(params.get('maxNightlyPrice') ?? 2500)
  const minPrice = Number(params.get('minNightlyPrice') ?? 0)
  const rating = params.get('minRating') ?? ''
  const hotelClasses = selected('hotelClasses')
  const amenityCodes = selected('amenityCodes')
  const propertyTypesSelected = selected('propertyTypes')

  return (
    <>
    <div className="hotel-filter-row" role="toolbar" aria-label="Hotel filters">
      <button ref={allButton} type="button" className="hotel-all-filters" aria-expanded={allOpen} onClick={() => setAllOpen(value => !value)}>
        <SlidersHorizontal size={18} aria-hidden="true" />
        <span>All filters{activeCount ? ` (${activeCount})` : ''}</span>
      </button>

      <Chip
        id="rating"
        icon={<Star size={15} fill="currentColor" aria-hidden="true" />}
        label={`${rating || '4'}+ rating`}
        active={!!rating}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-narrow"
      >
        <PanelHead title="Guest rating" onClose={close} />
        <div className="hotel-segmented">
          {[
            { label: 'Any', value: '' },
            { label: '★ 3.5+', value: '3.5' },
            { label: '★ 4.0+', value: '4' },
            { label: '★ 4.5+', value: '4.5' }
          ].map(item => (
            <button key={item.value} type="button" className={rating === item.value ? 'selected' : ''} onClick={() => onChange('minRating', item.value, true)}>{item.label}</button>
          ))}
        </div>
        <PanelFoot onClear={() => onChange('minRating', '')} />
      </Chip>

      <Chip
        id="price"
        icon={<Banknote size={16} aria-hidden="true" />}
        label={`Under $${maxPrice.toLocaleString('en-US')}`}
        active={params.has('maxNightlyPrice')}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-med"
      >
        <PanelHead title="Price" onClose={close} />
        <div className="hotel-price-values"><span>${minPrice}</span><span>${maxPrice.toLocaleString('en-US')}</span></div>
        <div className="hotel-price-slider">
          <input type="range" min="0" max="2500" step="50" value={minPrice} aria-label="Minimum nightly price" onChange={event => onChange('minNightlyPrice', event.target.value, true)} />
          <input type="range" min="0" max="2500" step="50" value={maxPrice} aria-label="Maximum nightly price" onChange={event => onChange('maxNightlyPrice', event.target.value, true)} />
        </div>
        <PanelFoot onClear={() => {
          onChange('minNightlyPrice', '')
          onChange('maxNightlyPrice', '')
        }} />
      </Chip>

      <Chip
        id="class"
        icon={<Award size={16} aria-hidden="true" />}
        label="4- or 5-star"
        active={hotelClasses.length > 0}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-med"
      >
        <PanelHead title="Hotel class" onClose={close} />
        <div className="hotel-class-grid">
          {classCards.map(card => (
            <button key={card.value} type="button" className={hotelClasses.includes(card.value) ? 'selected' : ''} onClick={() => onToggle('hotelClasses', card.value)}>
              <strong>{card.title}</strong><span>{card.note}</span>
            </button>
          ))}
        </div>
        <PanelFoot onClear={() => onChange('hotelClasses', '')} />
      </Chip>

      <Chip
        id="pool"
        icon={<Waves size={17} aria-hidden="true" />}
        label="Pool"
        active={amenityCodes.includes('pool')}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-empty"
      >
        <button type="button" className="hotel-quick-action" onClick={() => { onToggle('amenityCodes', 'pool'); close() }}>
          {amenityCodes.includes('pool') ? 'Remove Pool filter' : 'Apply Pool filter'}
        </button>
      </Chip>

      <Chip
        id="spa"
        icon={<Leaf size={17} aria-hidden="true" />}
        label="Spa"
        active={amenityCodes.includes('spa')}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-empty"
      >
        <button type="button" className="hotel-quick-action" onClick={() => { onToggle('amenityCodes', 'spa'); close() }}>
          {amenityCodes.includes('spa') ? 'Remove Spa filter' : 'Apply Spa filter'}
        </button>
      </Chip>

      <Chip
        id="special"
        icon={<Tag size={16} aria-hidden="true" />}
        label="Special offers"
        active={params.has('specialOffers')}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-empty"
      >
        <button type="button" className="hotel-quick-action" onClick={() => { onToggle('specialOffers', 'true'); close() }}>
          {params.has('specialOffers') ? 'Remove special offers' : 'Apply special offers'}
        </button>
      </Chip>

      <Chip
        id="property"
        icon={<Home size={16} aria-hidden="true" />}
        label={propertyTypesSelected.length ? propertyTypesSelected.map(value => value.replace(/_/g, ' ')).join(', ') : 'Property type'}
        active={propertyTypesSelected.length > 0}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-tall"
      >
        <PanelHead title="Property type" onClose={close} />
        <div className="hotel-check-list">
          {propertyTypes.map(label => {
            const value = label.toLowerCase().replace(/\s+/g, '_')
            return <label key={label}><input type="checkbox" checked={propertyTypesSelected.includes(value)} onChange={() => onToggle('propertyTypes', value)} />{label}</label>
          })}
        </div>
        <PanelFoot onClear={() => onChange('propertyTypes', '')} />
      </Chip>

      <Chip
        id="offers"
        icon={<Tag size={16} aria-hidden="true" />}
        label="Offers"
        active={params.has('offers')}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-tall"
      >
        <PanelHead title="Offers" onClose={close} />
        <div className="hotel-check-list">
          {['Free cancellation', 'Special offers'].map(label => {
            const value = label.toLowerCase().replace(/\s+/g, '_')
            return <label key={label}><input type="checkbox" checked={selected('offers').includes(value)} onChange={() => onToggle('offers', value)} />{label}</label>
          })}
        </div>
        <PanelFoot onClear={() => onChange('offers', '')} />
      </Chip>

      <Chip
        id="amenities"
        icon={<BedDouble size={16} aria-hidden="true" />}
        label="Amenities"
        active={amenityCodes.length > 0}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-tall"
      >
        <PanelHead title="Amenities" onClose={close} />
        <div className="hotel-amenity-grid">
          {amenities.map(item => {
            const Icon = item.icon
            return <button key={item.code} type="button" className={amenityCodes.includes(item.code) ? 'selected' : ''} onClick={() => onToggle('amenityCodes', item.code)}><Icon size={21} aria-hidden="true" /><span>{item.label}</span></button>
          })}
        </div>
        <PanelFoot onClear={() => onChange('amenityCodes', '')} />
      </Chip>

      <Chip
        id="brands"
        icon={<BriefcaseBusiness size={16} aria-hidden="true" />}
        label="Brands"
        active={params.has('brands')}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-tall"
      >
        <PanelHead title="Brands" onClose={close} />
        <div className="hotel-check-list">
          {brands.map(label => {
            const value = label.toLowerCase().replace(/\s+/g, '_').replace(/&/g, 'and')
            return <label key={label}><input type="checkbox" checked={selected('brands').includes(value)} onChange={() => onToggle('brands', value)} />{label}<ChevronDown size={15} /></label>
          })}
        </div>
        <PanelFoot onClear={() => onChange('brands', '')} />
      </Chip>

      <Chip
        id="eco"
        icon={<Leaf size={16} aria-hidden="true" />}
        label="Eco-certified"
        active={params.has('ecoCertified')}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-empty"
      >
        <button type="button" className="hotel-quick-action" onClick={() => { onToggle('ecoCertified', 'true'); close() }}>
          {params.has('ecoCertified') ? 'Remove eco-certified' : 'Apply eco-certified'}
        </button>
      </Chip>

      <Chip
        id="sort"
        icon={<ArrowUpDown size={16} aria-hidden="true" />}
        label="Sort by"
        active={!!params.get('staySort')}
        openId={openId}
        setOpenId={setOpenId}
        panelClass="hotel-panel-tall"
      >
        <PanelHead title="Sort by" onClose={close} />
        <div className="hotel-radio-list">
          {sortItems.map(item => (
            <label key={item.label}><input type="radio" name="hotel-sort" checked={(params.get('staySort') ?? '') === item.value} onChange={() => onChange('staySort', item.value, true)} />{item.label}</label>
          ))}
        </div>
        <PanelFoot onClear={() => onChange('staySort', '')} />
      </Chip>
    </div>
    {allOpen && (
      <HotelAllFilters
        params={params}
        resultCount={resultCount}
        onChange={onChange}
        onToggle={onToggle}
        onClearAll={() => {
          onClearAll()
          setAllOpen(false)
        }}
        onClose={() => setAllOpen(false)}
      />
    )}
    </>
  )
}
