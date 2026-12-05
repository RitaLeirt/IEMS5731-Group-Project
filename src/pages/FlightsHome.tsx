import { Link } from 'react-router-dom'
import { ArrowUpRight, Compass } from 'lucide-react'
import SearchForm from '../components/SearchForm'
import { currencySymbol } from '../mock/data'
import { datesFor, demoDestinations } from '../services/journey'
import type { SearchState } from '../App'
import './flights.css'

interface Props {
  search: SearchState
  onSearch: (criteria: SearchState) => void
}

export default function FlightsHome({ search, onSearch }: Props) {
  return (
    <div className="flight-home">
      <div className="flight-home-search">
        <header className="flight-home-intro">
          <h1>Find flights</h1>
        </header>
        <SearchForm search={search} onSearch={onSearch} />
      </div>
      <section className="flight-discovery" aria-labelledby="flight-discovery-title">
        <header>
          <h2 id="flight-discovery-title">Popular routes from Shanghai</h2>
          <Link to="/explore"><Compass size={18} /> Explore on the map</Link>
        </header>
        <div className="flight-destination-grid">
          {demoDestinations().slice(0, 6).map(d => (
            <button type="button" key={d.id} className="flight-destination" onClick={() => onSearch({
              origin: 'Shanghai (PVG)',
              destination: d.city + ' (' + d.id.toUpperCase() + ')',
              ...datesFor(d),
              cabin: 'economy',
              tripType: 'round_trip',
            })}>
              <span className="flight-destination-code">{d.id.toUpperCase()}</span>
              <span className="flight-destination-info"><strong>{d.city}</strong><small>{d.dateRange}</small></span>
              <span className="flight-destination-fare"><small>From</small><b>{currencySymbol(d.currency)}{d.price}</b></span>
              <ArrowUpRight size={16} aria-hidden />
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

