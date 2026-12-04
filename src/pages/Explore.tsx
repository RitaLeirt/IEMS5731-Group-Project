import { useState } from 'react'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import MapPanel, { type MapMarker } from '../components/MapPanel'
import { currencySymbol, destinations } from '../mock/data'
import type { SearchState } from '../App'

interface Props { search: SearchState }

export default function Explore({ search }: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const [tab, setTab] = useState<'flights' | 'stays' | 'when'>('flights')
  const active = destinations.find((d) => d.id === selected)

  const markers: MapMarker[] = destinations.map((d) => ({
    id: d.id, lat: d.lat, lng: d.lng, label: d.city, price: `${currencySymbol(d.currency)}${d.price}`, active: d.id === selected,
  }))

  return (
    <div className="results-layout">
      <div className="results-left">
        <section className="explore-form">
          <div className="explore-form-row">
            <button>{search.tripType.replace('_', ' ')} <ChevronDown size={14} /></button>
            <button>2 <ChevronDown size={14} /></button>
            <button>Economy <ChevronDown size={14} /></button>
          </div>
          <div className="explore-form-row inputs">
            <input defaultValue="Shanghai" aria-label="Origin" />
            <input defaultValue="Where to?" aria-label="Destination" />
          </div>
          <button className="wide-control">1-week trip in the next 6 months <ChevronDown size={14} /></button>
        </section>
        <div className="chip-row">
          <button className="filter-chip"><SlidersHorizontal size={15} /> All filters</button>
          <button className="filter-chip">Stops</button><button className="filter-chip">Price</button>
          <button className="filter-chip">Airlines</button><button className="filter-chip">Duration</button><button className="filter-chip">Bags</button>
        </div>

        {active ? (
          <div className="destination-detail">
            <div className="detail-hero" style={{ backgroundImage: `linear-gradient(180deg, transparent, rgba(0,0,0,.65)), url(${active.image})` }}>
              <button className="back-btn" onClick={() => setSelected(null)}>←</button>
              <div><h1>{active.city}</h1><p>{active.country} · {active.dateRange}</p></div>
            </div>
            <div className="detail-tabs">
              <button className={tab === 'flights' ? 'active' : ''} onClick={() => setTab('flights')}>Flights</button>
              <button className={tab === 'stays' ? 'active' : ''} onClick={() => setTab('stays')}>Stays</button>
              <button className={tab === 'when' ? 'active' : ''} onClick={() => setTab('when')}>When to visit</button>
            </div>
            {tab === 'flights' && (
              <section className="detail-section">
                <h2>Flights from Shanghai</h2>
                {active.flights.length ? active.flights.map((f, i) => (
                  <div key={i} className="detail-row"><b>{f.airline}</b><span>{f.route} · {f.duration}</span><strong>{currencySymbol(active.currency)}{f.price}</strong></div>
                )) : <p>Fictional flight options will appear here.</p>}
                <div className="price-note">Prices are currently low — demo estimate US$89 cheaper than usual.</div>
              </section>
            )}
            {tab === 'stays' && (
              <section className="detail-section">
                <h2>Stays · {active.dateRange}</h2>
                {active.hotels.length ? active.hotels.map((h, i) => (
                  <div key={i} className="detail-row"><b>{h.name}</b><span>{h.rating} {h.tag} ({h.reviews})</span><strong>{currencySymbol('CNY')}{h.price} / night</strong></div>
                )) : <p>Demo hotel list is not available for this destination.</p>}
              </section>
            )}
            {tab === 'when' && (
              <section className="detail-section">
                <h2>When to visit</h2>
                <p>Peak season: Mar, Oct – Dec. Off-season: Apr – Jul.</p>
                <table className="mini-table"><thead><tr><th>Month</th><th>High</th><th>Low</th><th>Popularity</th></tr></thead><tbody><tr><td>December</td><td>20°</td><td>15°</td><td>●●●●●</td></tr><tr><td>January</td><td>18°</td><td>14°</td><td>●●●●</td></tr></tbody></table>
              </section>
            )}
          </div>
        ) : (
          <div className="destination-grid explore-grid">
            {destinations.map((d) => (
              <button key={d.id} className={`destination-card ${selected === d.id ? 'selected' : ''}`} onClick={() => setSelected(d.id)}>
                <img src={d.image} alt={`Demo image of ${d.city}`} />
                <div className="card-body">
                  <h3>{d.city}</h3><p>{d.dateRange}</p>
                  <strong>{currencySymbol(d.currency)}{d.price}</strong>
                  <small>{d.stops === 0 ? 'Non-stop' : `${d.stops} stop`} · {d.duration}</small>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
      <MapPanel markers={markers} onSelect={setSelected} />
    </div>
  )
}
