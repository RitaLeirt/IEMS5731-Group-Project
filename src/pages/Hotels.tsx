import { useState } from 'react'
import { Bookmark, SlidersHorizontal } from 'lucide-react'
import MapPanel, { type MapMarker } from '../components/MapPanel'
import { currencySymbol, hotels } from '../mock/data'

export default function Hotels() {
  const [saved, setSaved] = useState<string[]>([])
  const [updateOnMove, setUpdateOnMove] = useState(false)
  const markers: MapMarker[] = hotels.map((h) => ({
    id: h.id, lat: h.lat, lng: h.lng, label: h.name, price: `${currencySymbol(h.currency)}${h.price}`,
  }))

  return (
    <div className="results-layout">
      <div className="results-left">
        <div className="hotel-search-row">
          <input defaultValue="hotels in Hong Kong" aria-label="Hotel search" />
          <button className="clear-input">×</button>
          <input type="date" defaultValue="2027-01-07" aria-label="Check in" />
          <input type="date" defaultValue="2027-01-14" aria-label="Check out" />
          <button>2</button>
        </div>
        <div className="chip-row">
          <button className="filter-chip"><SlidersHorizontal size={15} /> All filters</button>
          <button className="filter-chip">4+ rating</button><button className="filter-chip">Under ¥400</button>
          <button className="filter-chip">4- or 5-star</button><button className="filter-chip">Pool</button><button className="filter-chip">Spa</button>
        </div>
        <div className="track-row"><label><input type="checkbox" /> Track prices</label></div>
        <div className="sponsored-row">
          {hotels.filter((h) => h.sponsored).map((h) => (
            <article key={h.id} className="sponsored-card">
              <span>Sponsored</span>
              <img src={h.image} alt={`Demo image of ${h.name}`} />
              <b>{h.name}</b>
              <small>{h.rating}/5 ({h.reviews}) · {h.star}-star hotel</small>
              <small>{h.amenities.join(' · ')}</small>
              <strong>{currencySymbol(h.currency)}{h.price}</strong>
            </article>
          ))}
        </div>
        <h2 className="list-heading">Hong Kong · 3,789 results</h2>
        <div className="hotel-list">
          {hotels.filter((h) => !h.sponsored).map((h) => (
            <article key={h.id} className="hotel-card">
              <img src={h.image} alt={`Demo image of ${h.name}`} />
              <div>
                <h3>{h.name}</h3>
                <p>{h.rating} {h.tag} ({h.reviews}) · Excellent location</p>
                <small>{h.amenities.join(' · ')}</small>
              </div>
              <strong>{currencySymbol(h.currency)}{h.price}</strong>
              <button className={saved.includes(h.id) ? 'saved' : ''} onClick={() => setSaved((s) => s.includes(h.id) ? s.filter((x) => x !== h.id) : [...s, h.id])} aria-label="Save hotel"><Bookmark size={18} fill={saved.includes(h.id) ? 'currentColor' : 'none'} /></button>
            </article>
          ))}
        </div>
      </div>
      <div className="map-with-controls">
        <label className="map-checkbox"><input type="checkbox" checked={updateOnMove} onChange={(e) => setUpdateOnMove(e.target.checked)} /> Update list when map moves</label>
        <MapPanel markers={markers} />
      </div>
    </div>
  )
}
