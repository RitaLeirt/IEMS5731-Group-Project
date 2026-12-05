import {useState} from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Compass } from 'lucide-react'
import SearchForm from '../components/SearchForm'
import {useApi,money,type PlaceRef,type Money} from '../services/api'
import {paramsFor,navigationQuery} from '../services/searchState'
import type { SearchState } from '../App'
import './flights.css'

interface Props {
  search: SearchState
  onSearch: (criteria: SearchState) => void
}

export default function FlightsHome({ search, onSearch }: Props) {
  const [draft,setDraft]=useState(search)
  const query=new URLSearchParams({originId:draft.origin,currency:draft.currency,cabin:draft.cabin,travellers:JSON.stringify(draft.travellers),filters:JSON.stringify(draft.filters)})
  const rec=useApi<{items:{id:string;origin:PlaceRef;destination:PlaceRef;departDate:string;returnDate:string|null;minPrice:Money|null}[]}>(draft.origin&&draft.tripType==='round_trip'?'/flight-recommendations?'+query:null)
  return (
    <div className="flight-home">
      <div className="flight-home-search">
        <header className="flight-home-intro">
          <h1>Find flights</h1>
        </header>
        <SearchForm key={paramsFor(search).toString()} search={search} onSearch={onSearch} onDraft={setDraft} />
      </div>
      <section className="flight-discovery" aria-labelledby="flight-discovery-title">
        <header>
          <h2 id="flight-discovery-title">Popular routes from {draft.origin}</h2>
          <Link to={'/explore?'+navigationQuery(paramsFor(draft).toString(),'/explore')}><Compass size={18} /> Explore on the map</Link>
        </header>
        {rec.error&&<p role="alert">{rec.error.message} <button onClick={rec.retry}>Retry</button></p>}
        <div className="flight-destination-grid">
          {rec.data?.items.slice(0,6).map(d => (
            <button type="button" key={d.id} className="flight-destination" onClick={() => onSearch({
              ...draft, origin:d.origin.id,destination:d.destination.id,depart:d.departDate,returnDate:d.returnDate??'',tripType:d.returnDate?'round_trip':'one_way',
            })}>
              <span className="flight-destination-code">{d.destination.id}</span>
              <span className="flight-destination-info"><strong>{d.destination.id}</strong><small>{d.departDate} – {d.returnDate}</small></span>
              <span className="flight-destination-fare"><small>From</small><b>{money(d.minPrice)}</b></span>
              <ArrowUpRight size={16} aria-hidden />
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
