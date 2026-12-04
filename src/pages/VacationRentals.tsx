import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bookmark, ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react'
import FilterPopover from '../components/FilterPopover'
import MapPanel, { type MapMarker } from '../components/MapPanel'
import { currencySymbol } from '../mock/data'
import { defaultRentalFilters, travelService, type RentalFilters } from '../services/travelService'

type FilterKey = 'amenities' | 'sort' | 'price' | 'type' | 'rating' | 'rooms' | null

export default function VacationRentals() {
  const navigate = useNavigate()
  const [open, setOpen] = useState<FilterKey>(null)
  const [filters, setFilters] = useState<RentalFilters>(defaultRentalFilters)
  const [expandedTypes, setExpandedTypes] = useState(false)
  const [saved, setSaved] = useState<string[]>([])
  const [updateOnMove, setUpdateOnMove] = useState(false)
  const options = travelService.getFilterOptions()
  const list = useMemo(() => travelService.searchRentals(filters), [filters])

  const markers: MapMarker[] = list.map((r) => ({
    id: r.id, lat: r.lat, lng: r.lng, label: r.title.split(' ')[0], price: `${currencySymbol(r.currency)}${r.pricePerNight}`,
  }))

  const toggleArray = (key: 'amenities' | 'propertyTypes', value: string) => {
    setFilters((f) => ({
      ...f,
      [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
    }))
  }

  const chipSummary = (key: FilterKey) => {
    if (key === 'amenities' && filters.amenities.length) return ` · ${filters.amenities.length}`
    if (key === 'type' && filters.propertyTypes.length) return ` · ${filters.propertyTypes.length}`
    if (key === 'rating' && filters.guestRating !== 'any') return ` · ${filters.guestRating}+`
    if (key === 'rooms' && (filters.bedrooms !== '0+' || filters.bathrooms !== '0+')) return ` · ${filters.bedrooms}/${filters.bathrooms}`
    if (key === 'price' && (filters.minPrice > 0 || filters.maxPrice < 1600)) return ` · set`
    if (key === 'sort' && filters.sort !== 'relevance') return ` · ${filters.sort.replace('_', ' ')}`
    return ''
  }

  const chip = (key: Exclude<FilterKey, null>, label: string) => (
    <div className="chip-wrap">
      <button className={`filter-chip ${open === key ? 'open' : ''}`} onClick={() => setOpen(open === key ? null : key)}>
        {label}{chipSummary(key)} <ChevronDown size={14} />
      </button>
      {key === 'amenities' && <FilterPopover title="Amenities" open={open === key} onClose={() => setOpen(null)} onClear={() => setFilters((f) => ({ ...f, amenities: [] }))} clearDisabled={!filters.amenities.length}>
        <div className="amenity-grid">
          {options.amenities.map((a) => (
            <button key={a.code} className={filters.amenities.includes(a.code) ? 'selected' : ''} onClick={() => toggleArray('amenities', a.code)}>
              <span className="checkbox">{filters.amenities.includes(a.code) ? '✓' : ''}</span><span>{a.label}</span>
            </button>
          ))}
        </div>
      </FilterPopover>}
      {key === 'sort' && <FilterPopover title="Sort by" open={open === key} onClose={() => setOpen(null)} onClear={() => setFilters((f) => ({ ...f, sort: 'relevance' }))} clearDisabled={filters.sort === 'relevance'}>
        <div className="radio-list">
          {options.sortOptions.map((s) => <button key={s.code} className={filters.sort === s.code ? 'selected' : ''} onClick={() => setFilters((f) => ({ ...f, sort: s.code }))}><span className="radio" />{s.label}</button>)}
        </div>
      </FilterPopover>}
      {key === 'price' && <FilterPopover title="Price" open={open === key} onClose={() => setOpen(null)} onClear={() => setFilters((f) => ({ ...f, minPrice: 0, maxPrice: 1600 }))} clearDisabled={filters.minPrice === 0 && filters.maxPrice === 1600}>
        <div className="price-label"><span>CN¥{filters.minPrice}</span><span>CN¥{filters.maxPrice}{options.price.unlimitedSuffix}</span></div>
        <input type="range" min={0} max={1600} step={50} value={filters.maxPrice} onChange={(e) => setFilters((f) => ({ ...f, maxPrice: Number(e.target.value) }))} className="price-slider" />
        <p className="hint">Slider commit applies filters immediately. Demo estimates per night.</p>
      </FilterPopover>}
      {key === 'type' && <FilterPopover title="Property type" open={open === key} onClose={() => setOpen(null)} onClear={() => setFilters((f) => ({ ...f, propertyTypes: [] }))} clearDisabled={!filters.propertyTypes.length}>
        <div className="check-list">
          {options.propertyTypes.slice(0, expandedTypes ? 8 : 3).map((t) => (
            <button key={t.code} className={filters.propertyTypes.includes(t.code) ? 'selected' : ''} onClick={() => toggleArray('propertyTypes', t.code)}><span className="checkbox">{filters.propertyTypes.includes(t.code) ? '✓' : ''}</span>{t.label}</button>
          ))}
        </div>
        <button className="link-btn" onClick={() => setExpandedTypes((v) => !v)}>{expandedTypes ? 'View less' : 'View more'}</button>
      </FilterPopover>}
      {key === 'rating' && <FilterPopover title="Guest rating" open={open === key} onClose={() => setOpen(null)} onClear={() => setFilters((f) => ({ ...f, guestRating: 'any' }))} clearDisabled={filters.guestRating === 'any'}>
        <div className="segmented">
          {options.guestRatings.map((r) => <button key={r.value} className={filters.guestRating === r.value ? 'selected' : ''} onClick={() => setFilters((f) => ({ ...f, guestRating: r.value }))}>{r.label}</button>)}
        </div>
      </FilterPopover>}
      {key === 'rooms' && <FilterPopover title="Rooms" open={open === key} onClose={() => setOpen(null)} onClear={() => setFilters((f) => ({ ...f, bedrooms: '0+', bathrooms: '0+' }))} clearDisabled={filters.bedrooms === '0+' && filters.bathrooms === '0+'}>
        {(['bedrooms', 'bathrooms'] as const).map((field) => (
          <div className="room-row" key={field}>
            <span>{field === 'bedrooms' ? 'Bedrooms' : 'Bathrooms'}</span>
            <select value={filters[field]} onChange={(e) => setFilters((f) => ({ ...f, [field]: e.target.value }))}>
              {options.roomOptions.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        ))}
      </FilterPopover>}
    </div>
  )

  return (
    <div className="results-layout">
      <div className="results-left">
        <div className="hotel-search-row">
          <input defaultValue="vacation rentals in Hong Kong" aria-label="Rental search" />
          <button className="clear-input">×</button>
          <input type="date" defaultValue="2027-01-07" aria-label="Check in" />
          <input type="date" defaultValue="2027-01-14" aria-label="Check out" />
          <button>2</button>
        </div>
        <div className="chip-row">
          <button className="filter-chip"><SlidersHorizontal size={15} /> All filters</button>
          {chip('amenities', 'Amenities')}{chip('sort', 'Sort by')}{chip('price', 'Price')}
          {chip('type', 'Property type')}{chip('rating', 'Guest rating')}{chip('rooms', 'Rooms')}
        </div>
        <h2 className="list-heading">Hong Kong · {list.length * 205} results</h2>
        <div className="rental-list">
          {list.map((r) => (
            <article key={r.id} className="rental-card">
              <div className="rental-image">
                <img src={r.image} alt={`Demo image of ${r.title}`} />
                <button className="carousel-arrow left"><ChevronLeft size={16} /></button>
                <button className="carousel-arrow right"><ChevronRight size={16} /></button>
                <button className={`bookmark ${saved.includes(r.id) ? 'saved' : ''}`} onClick={() => setSaved((s) => s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id])}><Bookmark size={18} fill={saved.includes(r.id) ? 'currentColor' : 'none'} /></button>
              </div>
              <div className="rental-info">
                <h3>{r.title}</h3>
                <p>{r.rating} ★ ({r.reviewCount}) · {r.propertyType}</p>
                <small>{r.bedrooms} bedrooms · Sleeps {r.sleeps} · {r.bathrooms} bathrooms · {r.amenities.slice(0, 2).join(', ')}</small>
              </div>
              <div className="rental-price"><strong>{currencySymbol(r.currency)}{r.pricePerNight}</strong><small>nightly total</small></div>
              <button className="view-details" onClick={() => navigate(`/vacation-rentals/${r.id}`)}>View details</button>
            </article>
          ))}
        </div>
      </div>
      <div className="map-with-controls">
        <label className="map-checkbox"><input type="checkbox" checked={updateOnMove} onChange={(e) => setUpdateOnMove(e.target.checked)} /> Update list when map moves</label>
        <MapPanel markers={markers} variant="rental" />
      </div>
    </div>
  )
}
