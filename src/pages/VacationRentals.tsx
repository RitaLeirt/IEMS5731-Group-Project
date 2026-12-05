import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, ChevronDown } from 'lucide-react'
import FilterPopover from '../components/FilterPopover'
import MapPanel, { type MapMarker } from '../components/MapPanel'
import StaySearch, { useStaySearch } from '../components/StaySearch'
import './stays.css'
import { matchingRentals, rentalFiltersFromQuery } from '../services/stayList'
import { currencySymbol } from '../mock/data'
import { defaultRentalFilters, travelService, type RentalFilters } from '../services/travelService'

type FilterKey = 'amenities' | 'sort' | 'price' | 'type' | 'rating' | 'rooms' | null

export default function VacationRentals() {
  const search = useStaySearch()
  const city = search.city.trim()
  const detail = (id: string) => '/vacation-rentals/' + id + '?' + search.query
  const [open, setOpen] = useState<FilterKey>(null)
  const rentalQuery=search.query.get('rentalFilters')
  const filters=useMemo(()=>rentalFiltersFromQuery(rentalQuery),[rentalQuery])
  const setFilters=(change:RentalFilters|((previous:RentalFilters)=>RentalFilters))=>{
    const next=typeof change==='function'?change(filters):change
    search.change('rentalFilters',next===defaultRentalFilters?'':JSON.stringify(next))
  }
  const [expandedTypes, setExpandedTypes] = useState(false)
  const [saved, setSaved] = useState<string[]>([])
  const [selected, setSelected] = useState<string>()
  const options = travelService.getFilterOptions()
  const list = useMemo(() => matchingRentals(city,filters), [filters,city])

  const markers: MapMarker[] = list.map((r) => ({
    id: r.id, lat: r.lat, lng: r.lng, label: r.title, active: selected === r.id, price: `${currencySymbol(r.currency)}${r.pricePerNight}`,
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
      <button className={`filter-chip ${open === key ? 'open' : ''}`} aria-expanded={open === key} onMouseDown={(event) => { if (open === key) event.stopPropagation() }} onClick={() => setOpen(open === key ? null : key)}>
        {label}{chipSummary(key)} <ChevronDown size={14} />
      </button>
      {key === 'amenities' && <FilterPopover title="Amenities" open={open === key} onClose={() => setOpen(null)} onClear={() => setFilters((f) => ({ ...f, amenities: [] }))} clearDisabled={!filters.amenities.length}>
        <div className="amenity-grid">
          {options.amenities.map((a) => (
            <button key={a.code} aria-pressed={filters.amenities.includes(a.code)} className={filters.amenities.includes(a.code) ? 'selected' : ''} onClick={() => toggleArray('amenities', a.code)}>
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
        <input type="range" min={0} max={1600} step={50} value={filters.maxPrice} onChange={(e) => setFilters((f) => ({ ...f, maxPrice: Number(e.target.value) }))} aria-label="Maximum nightly price in CNY" className="price-slider" />
        <p className="hint">Demo estimates per night.</p>
      </FilterPopover>}
      {key === 'type' && <FilterPopover title="Property type" open={open === key} onClose={() => setOpen(null)} onClear={() => setFilters((f) => ({ ...f, propertyTypes: [] }))} clearDisabled={!filters.propertyTypes.length}>
        <div className="check-list">
          {options.propertyTypes.slice(0, expandedTypes ? 8 : 3).map((t) => (
            <button key={t.code} aria-pressed={filters.propertyTypes.includes(t.code)} className={filters.propertyTypes.includes(t.code) ? 'selected' : ''} onClick={() => toggleArray('propertyTypes', t.code)}><span className="checkbox">{filters.propertyTypes.includes(t.code) ? '✓' : ''}</span>{t.label}</button>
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
            <select aria-label={field} value={filters[field]} onChange={(e) => setFilters((f) => ({ ...f, [field]: e.target.value }))}>
              {options.roomOptions.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        ))}
      </FilterPopover>}
    </div>
  )

  return (
    <div className="results-layout stays-layout">
      <section className="results-left stays-results" aria-labelledby="rentals-title">
        <header className="stay-heading"><h1 id="rentals-title">Vacation rentals</h1></header>
        <StaySearch search={search} />
        <div className="chip-row stay-filters" aria-label="Rental filters">
          {chip('amenities', 'Amenities')}{chip('sort', 'Sort by')}{chip('price', 'Price')}
          {chip('type', 'Property type')}{chip('rating', 'Guest rating')}{chip('rooms', 'Rooms')}
        </div>
        <h2 className="list-heading stay-count">{city || 'Rentals'} <small aria-live="polite">{list.length} results</small></h2>
        {!list.length && <div className="stay-empty"><h3>No rentals found</h3><p>Try another city or clear your filters.</p>
          <button className="outline-btn" onClick={() => {setFilters(defaultRentalFilters);setOpen(null)}}>Clear filters</button>
        </div>}
        <div className="rental-list">
          {list.map((r) => (
            <article id={'stay-' + r.id} key={r.id} className={'stay-card' + (selected === r.id ? ' is-selected' : '')}>
              <Link className="stay-image-link" to={detail(r.id)} aria-label={r.title}><img src={r.image} alt="" /></Link>
              <div className="stay-card-info">
                <h3><Link to={detail(r.id)}>{r.title}</Link></h3>
                <p><strong>{r.rating}/5</strong> ({r.reviewCount}) &middot; {r.propertyType}</p>
                <small>{r.bedrooms} bedrooms &middot; Sleeps {r.sleeps} &middot; {r.bathrooms} bathrooms</small>
              </div>
              <div className="stay-card-price">
                <button className="stay-save" aria-label={'Save ' + r.title} aria-pressed={saved.includes(r.id)}
                  onClick={() => setSaved((s) => s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id])}><Bookmark size={17} fill={saved.includes(r.id) ? 'currentColor' : 'none'} /></button>
                <strong>{currencySymbol(r.currency)}{r.pricePerNight.toLocaleString('en-US')}</strong><small>per night</small>
                <Link to={detail(r.id)}>View details</Link>
              </div>
            </article>
          ))}
        </div>
      </section>
      <div className="map-with-controls stays-map"><MapPanel markers={markers} variant="rental" onSelect={(id) => {
        setSelected(id)
        document.getElementById('stay-' + id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }} /></div>
    </div>
  )
}
