import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronDown, MapPin, UsersRound } from 'lucide-react';
import { money, useApi, type Offer, type Leg, type FlightResults, type Groups, type Filters } from '../services/api';
import { flightQuery, paramsFor, type SearchState } from '../services/searchState';
import AdvancedFlightFilters from '../components/AdvancedFlightFilters';
import DateComparison from '../components/DateComparison';
import SearchForm from '../components/SearchForm';
import { cabinLabels } from '../services/journey';
import Modal from '../components/Modal';
import './flights.css';
const tripLabels={round_trip:'Round trip',one_way:'One way',multi_city:'Multi-city'};
function duration(minutes:number) {
  return [Math.floor(minutes/60)?Math.floor(minutes/60)+' hr':'',minutes%60?minutes%60+' min':''].filter(Boolean).join(' ');
}
function LegView({
  leg,
  expand = false
}: {
  leg: Leg;
  expand?: boolean;
}) {
  const first = leg.segments[0],
    last = leg.segments[leg.segments.length - 1];
  return <><div className="flight-leg"><strong>{first.departAt.slice(11, 16)} {first.origin.id}</strong>
    <span>{leg.durationMinutes} min · {leg.stops === 0 ? 'Nonstop' : leg.stops === 1 ? '1 stop' : leg.stops + ' stops'}</span><strong>{last.arriveAt.slice(11, 16)} {last.destination.id}</strong></div>
    {expand && <ol aria-label="Flight segments">{leg.segments.map(s => <li key={s.id}>{s.flightNumber} · {s.origin.id} {s.departAt} → {s.destination.id} {s.arriveAt} · {s.aircraft ?? 'Aircraft not provided'}</li>)}</ol>}</>;
}
export default function FlightJourney({
  search,
  onSearch
}: {
  search: SearchState;
  onSearch: (s: SearchState) => void;
}) {
  const [params, setParams] = useSearchParams(),
    [expanded, setExpanded] = useState(''),
    [more, setMore] = useState(false),
    [provider, setProvider] = useState(''),
    [editing,setEditing] = useState(false);
  const exploreEntry=params.get('source')==='explore';
  const [tool, setTool] = useState<'Date grid' | 'Price graph' | null>(null);
  const out = params.get('out'),
    quote = params.get('quote'),
    id = params.get('offer') ?? quote,
    page = Number(params.get('page') ?? 1);
  const q = flightQuery(search),
    round = q.tripType === 'round_trip';
  const results = useApi<FlightResults>(quote ? null : '/flights/search', {
    ...q,
    page,
    ...(out ? {
      stage: 'return',
      selectedOutboundId: out
    } : {})
  });
  const pinned = useApi<Offer>(quote ? '/flights/offers/' + encodeURIComponent(quote) + '/validate' : null, q);
  const selected = results.data?.results.items.find(o => o.id === id);
  const detail = useApi<Offer>(selected ? '/flights/offers/' + encodeURIComponent(selected.id) + '?currency=' + q.currency : null);
  const options = useApi<Groups>(id ? null : '/filters/flights?search=' + encodeURIComponent(JSON.stringify({
    ...q,
    ...(out ? {
      stage: 'return',
      selectedOutboundId: out
    } : {})
  })));
  const carriers = options.data?.groups.find(g => g.key === 'airlineCodes')?.options ?? [];
  const update = (changes: Record<string, string | null>, reset = false) => {
    const p = reset ? paramsFor(search) : new URLSearchParams(params);
    if (exploreEntry) p.set('source','explore');
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) p.delete(k);else p.set(k, v);
    }
    setExpanded('');
    setMore(false);
    setParams(p);
  };
  const navigateSearch = (next:SearchState, keepOutbound = false) => {
    if (!exploreEntry && !keepOutbound) {
      onSearch(next);
      return;
    }
    const p=paramsFor(next);
    if (exploreEntry) p.set('source','explore');
    if (keepOutbound && out) p.set('out',out);
    setExpanded('');
    setParams(p);
  };
  const applyFilters = (filters: Filters) => navigateSearch({...search,filters},!!out);
  const row = quote ? pinned.data : detail.data;
  const error = pinned.error ?? results.error ?? detail.error;
  const stale = !!(!quote && id && results.data && !selected);
  const offers = results.data?.results.items ?? [];
  const fares = [...(row?.fareOptions ?? [])].sort((a, b) => a.totalPrice.amountMinor - b.totalPrice.amountMinor || a.id.localeCompare(b.id));
  const changeDeparture=()=>update({offer:null,quote:null,out:null,page:null});
  const edit = '/flights?' + paramsFor(search);
  const heading=id?'Review your itinerary':out?'Choose a return flight':search.tripType==='multi_city'?'Choose an itinerary':'Choose a departing flight';
  const travellerCount=Object.values(q.travellers).reduce((a,b)=>a+b,0);
  const showDates=!id&&!out&&search.tripType!=='multi_city';
  const comparisonTools=showDates&&<><Link to={'/calendar?'+paramsFor(search)}>Change dates</Link>{(['Date grid','Price graph'] as const).map(v=><button key={v} onClick={()=>setTool(v)}>{v}</button>)}</>;
  const ranked=exploreEntry&&!out&&round&&q.sort==='best'&&page===1;
  const sortControls=(className?:string)=><div className={className} aria-label="Sort flights">
    {['best','cheapest'].map(s=><button key={s} aria-pressed={q.sort===s} onClick={()=>navigateSearch({...search,sort:s},!!out)}>
      {s==='best'?'Best':'Cheapest'}{exploreEntry&&s==='cheapest'&&results.data?.minPrice&&<small> from {money(results.data.minPrice)}</small>}
    </button>)}
  </div>;
  const renderOffer=(o:Offer)=>{
    const leg=o.legs[out?1:0], first=leg.segments[0], last=leg.segments[leg.segments.length-1];
    const pick=()=>update(out||!round?{offer:o.id,quote:null}:{out:leg.id,page:null,quote:null});
    const toggle=()=>setExpanded(expanded===o.id?'':o.id);
    const legs=search.tripType==='multi_city'?o.legs:[leg];
    if(exploreEntry&&q.tripType!=='multi_city')return <article key={o.id} className="flight-offer flight-result-row" aria-label={first.flightNumber}>
      <div className="flight-result-main">
        <span className="flight-carrier-code" aria-hidden="true">{first.marketingAirlineCode}</span>
        <span className="flight-result-schedule"><strong>{first.departAt.slice(11,16)} – {last.arriveAt.slice(11,16)}</strong>
          <small>{carriers.find(c=>c.code===first.marketingAirlineCode)?.label??first.marketingAirlineCode} · {first.flightNumber}</small>
        </span>
        <span className="flight-result-route">{duration(leg.durationMinutes)}<small>{first.origin.id} → {last.destination.id}</small></span>
        <span className="flight-result-stops">{leg.stops===0?'Nonstop':leg.stops===1?'1 stop':leg.stops+' stops'}</span>
        <span className="flight-result-price"><strong>{money(o.totalPrice)}</strong><small>{round?'Round trip':'Total fare'}</small></span>
        <button type="button" className="flight-primary" onClick={pick}>Select flight</button>
        <button type="button" className="flight-result-disclosure" aria-label="Flight details" title="Flight details" aria-expanded={expanded===o.id} onClick={toggle}><ChevronDown size={19} aria-hidden="true"/></button>
      </div>
      {expanded===o.id&&<div className="flight-result-expanded"><LegView leg={leg} expand/></div>}
    </article>;
    return <article key={o.id} className="flight-offer" aria-label={first.flightNumber}>
      <header>{first.marketingAirlineCode} · {first.flightNumber}</header>
      <div className="flight-offer-body">{legs.map(l=><div key={l.id}><LegView leg={l} expand={expanded===o.id}/></div>)}<strong>{round&&!out?'From ':''}{money(o.totalPrice)}</strong></div>
      <div className="flight-offer-actions"><button aria-expanded={expanded===o.id} onClick={toggle}>Flight details</button><button className="flight-primary" onClick={pick}>Select flight</button></div>
    </article>;
  };
  return <div className={`flight-journey${exploreEntry?' flight-explore-entry':''}`}>
    {exploreEntry&&!id?<header className="flight-journey-header flight-result-query">
      <div className="flight-query-meta"><span>{tripLabels[search.tripType]}</span><span><UsersRound size={15} aria-hidden="true"/>{travellerCount} {travellerCount===1?'traveller':'travellers'}</span><span>{cabinLabels[search.cabin]??search.cabin}</span></div>
      <div className="flight-query-parameters">
        <div><MapPin size={18} aria-hidden="true"/><span><small>From</small><b>{search.origin}</b></span><ArrowRight className="flight-query-direction" size={17} aria-hidden="true"/><span><small>To</small><b>{search.destination}</b></span></div>
        <div><CalendarDays size={18} aria-hidden="true"/><span><small>Departure</small><b>{search.depart}</b></span>{round&&<span><small>Return</small><b>{search.returnDate}</b></span>}</div>
        <button type="button" className="flight-secondary" aria-expanded={editing} onClick={()=>setEditing(!editing)}>{editing?'Close search editor':'Edit search'}</button>
      </div>
      {editing&&<SearchForm search={search} onSearch={next=>{setEditing(false);navigateSearch(next)}}/>}
    </header>:<header className="flight-journey-header"><strong>{search.tripType === 'multi_city' ? q.legs.map(l=>l.origin.id+' → '+l.destination.id+' ('+l.departDate+')').join(' · ') : search.origin+' → '+search.destination}</strong><p>{search.depart} {round ? 'to ' + search.returnDate : ''} · {q.cabin} · {travellerCount} travellers</p><Link to={edit}>Edit search</Link></header>}
    {(!exploreEntry||id)&&<h1>{heading}</h1>}
    {(out || id) && <button className="flight-secondary" onClick={() => update({
      offer: null,
      quote: null,
      out: id && round ? row?.legs[0].id ?? out : null,
      page: null
    })}>{id && round ? 'Change return' : 'Change departure'}</button>}
    {id && round && exploreEntry && <button className="flight-secondary" onClick={changeDeparture}>Change departure</button>}
    {!id && <div className="flight-toolbar">
      {!exploreEntry&&sortControls()}
      <button aria-pressed={q.filters.maxStops === 0} onClick={() => applyFilters({
        ...q.filters,
        maxStops: q.filters.maxStops === 0 ? undefined : 0
      })}>Nonstop only</button>
      <label>Airline <select aria-label="Airline" value={q.filters.airlineCodes?.join(',') ?? ''} onChange={e => applyFilters({
          ...q.filters,
          airlineCodes: e.target.value ? [e.target.value] : []
        })}><option value="">All airlines</option>{(q.filters.airlineCodes?.length ?? 0) > 1 && <option value={q.filters.airlineCodes!.join(',')}>{q.filters.airlineCodes!.join(', ')}</option>}{carriers.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}</select></label>
      <AdvancedFlightFilters key={JSON.stringify(q)} query={q} groups={options.data} apply={applyFilters}/>
      {!!Object.keys(q.filters).length && <button onClick={() => applyFilters({})}>Clear filters</button>}
      {!exploreEntry&&comparisonTools}
    </div>}
    {exploreEntry&&!id&&<>{sortControls('flight-result-sort')}<h1>{heading}</h1></>}
    {error || stale ? <div role="alert">{error?.message ?? 'Selected offer is no longer available for this search.'} <button onClick={() => {
        pinned.retry();
        results.retry();
        detail.retry();
      }}>Retry</button> <button onClick={() => update({
        out: null,
        offer: null,
        page: null
      }, true)}>Reset selection</button></div> : results.loading || detail.loading || pinned.loading ? <p role="status">Loading flights…</p> : row ? <div className="flight-summary-layout">
      <section aria-label="Selected flights">
        {quote && <p className="flight-quote-source">Selected in Explore</p>}
        <div className="flight-total"><h2>Selected flights</h2><strong data-testid="itinerary-total">{money(row.totalPrice)}</strong></div>
        <p>Total for all travellers, including simulated taxes.</p>
        <div className="flight-summary-rows">
          {row.legs.map((leg, i) => <details className="flight-summary-row" key={leg.id}><summary>
            <b>{search.tripType==='multi_city'?'Flight '+(i+1):i?'Return':'Departure'} · {leg.segments[0].flightNumber}</b>
            <small>{leg.segments[0].departAt.slice(0,10)} · {leg.segments[0].origin.id} → {leg.segments[leg.segments.length-1].destination.id}</small>
          </summary><LegView leg={leg} expand /></details>)}
        </div>
      </section>
      <section className="flight-summary-side" aria-label="Booking options">
        <h2>Booking options</h2>{!fares.length && <p>No fare options available.</p>}
        {fares.slice(0,more?undefined:2).map(f=><article className="flight-fare-card" key={f.id}>
          <div><h3>{f.label}</h3><span>{f.providerLabel}</span></div><strong>{money(f.totalPrice)}</strong>
          <p>{[f.carryOnIncluded != null && f.carryOnIncluded + ' carry-on', f.checkedBagsIncluded != null && f.checkedBagsIncluded + ' checked bags', f.baggageNote, f.refundable !== undefined && (f.refundable ? 'Refundable' : 'Non-refundable'), f.changeFee && 'Change fee ' + money(f.changeFee), f.termsNote].filter(Boolean).join(' · ')}</p>
          {!exploreEntry&&<button onClick={()=>setProvider(f.providerLabel)}>Continue</button>}
        </article>)}
        {fares.length>2&&<button className="flight-booking-more" aria-expanded={more} onClick={()=>setMore(!more)}>{more?'Hide additional booking options':fares.length-2+' more booking options'}</button>}
        {exploreEntry&&!!fares.length&&<p className="flight-booking-note">Provider booking links are unavailable in the demo.</p>}
      </section>
    </div> : <><p data-testid="minimum">{results.data?.minPrice ? 'Lowest ' + money(results.data.minPrice) : 'No flights match this search.'}</p><div className="flight-list">
      {offers.length > 0 && <p>Prices are totals for all travellers and flights, including simulated taxes.</p>}
      {ranked&&offers.length>0?<><section className="flight-result-group" aria-label="Top departing flights"><h2>Top departing flights</h2><div>{offers.slice(0,3).map(renderOffer)}</div></section>
        {comparisonTools&&<nav className="flight-result-date-tools" aria-label="Compare travel dates"><span>Compare dates and fares</span><div>{comparisonTools}</div></nav>}
        {offers.length>3&&<section className="flight-result-group" aria-label="Other departing flights"><h2>Other departing flights</h2><div>{offers.slice(3).map(renderOffer)}</div></section>}
      </>:<>
        {exploreEntry&&comparisonTools&&<nav className="flight-result-date-tools" aria-label="Compare travel dates"><span>Compare dates and fares</span><div>{comparisonTools}</div></nav>}
        {offers.map(renderOffer)}
      </>}</div>
      {results.data && results.data.results.total > 20 && <nav aria-label="Flight pages"><button disabled={page <= 1} onClick={() => update({
          page: String(page - 1)
        })}>Previous</button><button disabled={page * 20 >= results.data.results.total} onClick={() => update({
          page: String(page + 1)
        })}>Next</button></nav>}</>}
    {tool && <DateComparison initial={tool} search={search} onClose={() => setTool(null)} onApply={s => {
      setTool(null);
      navigateSearch(s);
    }} />}
    <Modal open={!!provider} title="Booking provider" onClose={() => setProvider('')}>{provider}. Demo booking ends here.</Modal>
  </div>;
}
