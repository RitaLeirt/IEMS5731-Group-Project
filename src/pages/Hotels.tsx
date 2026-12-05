import { Link } from 'react-router-dom'
import { useState } from 'react'
import { Bookmark } from 'lucide-react'
import MapPanel from '../components/MapPanel'
import StaySearch, { useStaySearch } from '../components/StaySearch'
import { currencySymbol } from '../mock/data'
import { activeHotelFilters, hotelFilterOptions, matchingHotels } from '../services/stayList'
import './stays.css'

export default function Hotels() {
  const search = useStaySearch()
  const active = activeHotelFilters(search.query)
  const setActive = (selected:string[]) => search.change('hotelFilters',selected.join(','))
  const [saved, setSaved] = useState<string[]>([])
  const [selected, setSelected] = useState<string>()
  const hotels = matchingHotels(search.city,active)
  const detail = (id: string, tab = 'Overview', property = false) => '/hotels/' + id + '?' + new URLSearchParams({ ...Object.fromEntries(search.query), tab, ...(property ? {view: "property"} : {}) })
  const markers = hotels.map((h) => ({
    id: h.id, lat: h.lat, lng: h.lng, label: h.name, price: currencySymbol(h.currency) + h.price, active: selected === h.id,
  }))

  return (
    <div className="results-layout stays-layout">
      <section className="results-left stays-results" aria-labelledby="hotel-title">
        <header className="stay-heading"><h1 id="hotel-title">Find a hotel</h1></header>
        <StaySearch search={search} />
        <div className="chip-row stay-filters" aria-label="Hotel filters">
          {hotelFilterOptions.map((f) => <button key={f} className="filter-chip" aria-pressed={active.includes(f)}
            onClick={() => setActive(active.includes(f) ? active.filter((v) => v !== f) : [...active, f])}>{f}</button>)}
        </div>
        <h2 className="list-heading stay-count">{search.city.trim() || 'Hotels'} <small aria-live="polite">{hotels.length} results</small></h2>
        {!hotels.length && <div className="stay-empty"><h3>No hotels found</h3><p>Try another city or clear your filters.</p>
          {active.length > 0 && <button className="outline-btn" onClick={() => setActive([])}>Clear filters</button>}</div>}
        <div className="hotel-list">
          {hotels.map((h) => (
            <article id={'stay-' + h.id} key={h.id} className={'stay-card' + (selected === h.id ? ' is-selected' : '')}>
              <Link className="stay-image-link" to={detail(h.id, "Overview", true)} aria-label={h.name}><img src={h.image} alt="" /></Link>
              <div className="stay-card-info">
                {h.sponsored && <span className="stay-tag">Sponsored</span>}
                <h3><Link to={detail(h.id, "Overview", true)}>{h.name}</Link></h3>
                <p><strong>{h.rating}/5</strong> ({h.reviews}) &middot; {h.star}-star hotel</p>
                <small>{h.amenities.join(' · ')}</small>
              </div>
              <div className="stay-card-price">
                <button className="stay-save" onClick={() => setSaved((s) => s.includes(h.id) ? s.filter((x) => x !== h.id) : [...s, h.id])}
                  aria-label={'Save ' + h.name} aria-pressed={saved.includes(h.id)}><Bookmark size={17} fill={saved.includes(h.id) ? 'currentColor' : 'none'} /></button>
                <strong>{currencySymbol(h.currency)}{h.price.toLocaleString('en-US')}</strong>
                <small>per night</small>
                <Link to={detail(h.id,'Prices')}>View prices</Link>
              </div>
            </article>
          ))}
        </div>
      </section>
      <div className="map-with-controls stays-map"><MapPanel markers={markers} onSelect={(id) => {
        setSelected(id)
        document.getElementById('stay-' + id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }} /></div>
    </div>
  )
}
