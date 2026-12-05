import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, ChevronUp, Leaf, SlidersHorizontal } from 'lucide-react'
import MapPanel, { type MapMarker } from '../components/MapPanel'
import { airlines, currencySymbol } from '../mock/data'
import { travelService } from '../services/travelService'
import type { SearchState } from '../App'

interface Props {
  search: SearchState
  setSearch: (s: SearchState) => void
}

export default function SearchResults({ search, setSearch }: Props) {
  const navigate = useNavigate()
  const [sort, setSort] = useState<'best' | 'cheapest'>('best')
  const [stops, setStops] = useState<'any' | 'nonstop' | 'one'>('any')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [tracked, setTracked] = useState(false)
  const [showInsight, setShowInsight] = useState(false)

  const allOffers = useMemo(() => travelService.searchFlights('PVG', 'HKG'), [])
  const visible = useMemo(() => {
    let list = allOffers.filter((o) => stops === 'any' || (stops === 'nonstop' ? o.stops === 0 : o.stops <= 1))
    list = sort === 'cheapest' ? [...list].sort((a, b) => a.price - b.price) : [...list].sort((a, b) => b.bestScore - a.bestScore)
    return list
  }, [allOffers, sort, stops])

  const markers: MapMarker[] = [{
    id: 'HKG', lat: 22.3193, lng: 114.1694, label: 'Hong Kong', price: 'US$316', active: true,
  }]

  return (
    <div className="results-layout">
      <div className="results-left">
        <section className="search-summary">
          <button onClick={() => navigate('/flights')}><b>{search.origin}</b> → <b>{search.destination}</b></button>
          <button onClick={() => navigate('/calendar')}>{search.depart} — {search.returnDate} <ChevronDown size={14} /></button>
          <button>{search.cabin.replace('_', ' ')}</button>
        </section>
        <div className="chip-row">
          <button className="filter-chip"><SlidersHorizontal size={15} /> All filters</button>
          <div className="chip-wrap">
            <button className="filter-chip" onClick={() => setStops(stops === 'any' ? 'nonstop' : stops === 'nonstop' ? 'one' : 'any')}>
              Stops {stops !== 'any' && <b>· {stops === 'nonstop' ? 'Nonstop' : '≤1'}</b>}
            </button>
          </div>
          <button className="filter-chip">Airlines</button><button className="filter-chip">Bags</button>
          <button className="filter-chip">Price</button><button className="filter-chip">Times</button>
          <button className="filter-chip"><Leaf size={14} /> Emissions</button>
          <button className="filter-chip">Duration</button>
        </div>

        <div className="sort-tabs">
          <button className={sort === 'best' ? 'active' : ''} onClick={() => setSort('best')}>Best</button>
          <button className={sort === 'cheapest' ? 'active' : ''} onClick={() => setSort('cheapest')}>Cheapest from US$316</button>
        </div>

        <button className="price-insight" onClick={() => setShowInsight((v) => !v)}>
          <span className="low-dot" /> Prices are currently low — US$89 cheaper than usual for your search
          {showInsight ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {showInsight && (
          <div className="insight-detail">
            <div className="price-scale"><span>US$316 low</span><div><i /></div><span>US$550 high</span></div>
            <p>Demo estimate based on fictional price samples. Typical range: US$355–550.</p>
          </div>
        )}

        <div className="track-row">
          <label><input type="checkbox" checked={tracked} onChange={(e) => setTracked(e.target.checked)} /> Track prices</label>
          <button onClick={() => navigate('/calendar')}>Date grid</button>
          <button onClick={() => navigate('/calendar')}>Price graph</button>
          <button className="date-chip">{search.depart} – {search.returnDate} ×</button>
        </div>

        <h2 className="list-heading">Departing flights</h2>
        <div className="offer-list">
          {visible.map((offer) => {
            const airline = airlines.find((a) => a.code === offer.airlineCode)!
            const isOpen = expanded === offer.id
            return (
              <article key={offer.id} className={`offer-card ${isOpen ? 'open' : ''}`}>
                <button className="offer-main" onClick={() => setExpanded(isOpen ? null : offer.id)}>
                  <span className="airline-logo">{airline.logo}</span>
                  <span className="offer-times"><b>{offer.departTime}</b><small>{offer.segments[0].origin}–{offer.segments[offer.segments.length - 1]?.destination}</small></span>
                  <span className="offer-meta"><small>{Math.floor(offer.durationMinutes / 60)} hrs {offer.durationMinutes % 60} min</small><small>{offer.stops === 0 ? 'Non-stop' : `${offer.stops} stop`}</small></span>
                  <span className="offer-times"><b>{offer.arriveTime}</b><small>{airline.name}</small></span>
                  <span className="offer-price"><b>{currencySymbol(offer.currency)}{offer.price}</b><small>round trip</small></span>
                  <span className="offer-co2">{offer.emissionsKg} kg CO2e{offer.lowEmissions && <em>-16% emissions</em>}</span>
                  {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {isOpen && (
                  <div className="offer-detail">
                    <div className="detail-head">Departure · Thu 7 Jan</div>
                    <div className="timeline">
                      <div><b>{offer.departTime}</b><span>{offer.segments[0].origin} · Shanghai Pudong International Airport</span></div>
                      <div className="line"><span>Travel time: {Math.floor(offer.durationMinutes / 60)} hrs {offer.durationMinutes % 60} min</span></div>
                      <div><b>{offer.arriveTime}</b><span>{offer.segments[offer.segments.length - 1]?.destination} · Hong Kong International Airport</span></div>
                    </div>
                    <p>{airline.name} · Economy · {offer.segments[0].aircraft} · {offer.segments[0].flightNumber}</p>
                    <button className="primary-btn">Select flight</button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </div>
      <MapPanel markers={markers} />
    </div>
  )
}
