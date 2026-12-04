import { Link } from 'react-router-dom'
import { Compass, Sparkles } from 'lucide-react'
import SearchForm from '../components/SearchForm'
import { destinations, currencySymbol } from '../mock/data'
import type { SearchState } from '../App'

interface Props {
  search: SearchState
  onSearch: (origin: string, destination: string) => void
}

export default function FlightsHome({ search, onSearch }: Props) {
  return (
    <div className="home-page">
      <section className="hero">
        <h1>Find flights and track prices</h1>
        <p>Explore destinations, compare flights and monitor fares — all with simulated demo data.</p>
      </section>
      <SearchForm onSearch={onSearch} />
      <section className="discovery">
        <div className="section-title"><Compass size={18} /><h2>Explore destinations</h2><Link to="/explore">Explore all</Link></div>
        <div className="destination-grid">
          {destinations.slice(0, 6).map((d) => (
            <article key={d.id} className="destination-card">
              <img src={d.image} alt={`Demo image of ${d.city}`} />
              <div className="card-body">
                <h3>{d.city}</h3>
                <p>{d.dateRange}</p>
                <strong>{currencySymbol(d.currency)}{d.price}</strong>
                <small>{d.stops === 0 ? 'Non-stop' : `${d.stops} stop`} · {d.duration}</small>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="tool-strip">
        <div><Sparkles size={20} /><div><h3>Insightful tools to help you choose dates</h3><p>Start a search, then use Date grid or Price graph with deterministic demo prices.</p></div></div>
      </section>
    </div>
  )
}
