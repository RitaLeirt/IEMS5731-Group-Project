import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { money, useApi, type Offer, type Leg, type FlightResults, type Groups, type Filters } from '../services/api';
import { flightQuery, paramsFor, type SearchState } from '../services/searchState';
import AdvancedFlightFilters from '../components/AdvancedFlightFilters';
import DateComparison from '../components/DateComparison';
import Modal from '../components/Modal';
import './flights.css';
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
    <span>{leg.durationMinutes} min · {leg.stops ? leg.stops + ' stops' : 'Nonstop'}</span><strong>{last.arriveAt.slice(11, 16)} {last.destination.id}</strong></div>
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
    [provider, setProvider] = useState('');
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
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) p.delete(k);else p.set(k, v);
    }
    setExpanded('');
    setMore(false);
    setParams(p);
  };
  const applyFilters = (filters: Filters) => onSearch({
    ...search,
    filters
  });
  const row = quote ? pinned.data : detail.data;
  const error = pinned.error ?? results.error ?? detail.error;
  const stale = !!(!quote && id && results.data && !selected);
  const offers = results.data?.results.items ?? [];
  const fares = [...(row?.fareOptions ?? [])].sort((a, b) => a.totalPrice.amountMinor - b.totalPrice.amountMinor || a.id.localeCompare(b.id));
  const edit = '/flights?' + paramsFor(search);
  return <div className="flight-journey">
    <header className="flight-journey-header"><strong>{search.tripType === 'multi_city' ? q.legs.map(l=>l.origin.id+' → '+l.destination.id+' ('+l.departDate+')').join(' · ') : search.origin+' → '+search.destination}</strong><p>{search.depart} {round ? 'to ' + search.returnDate : ''} · {q.cabin} · {Object.values(q.travellers).reduce((a, b) => a + b, 0)} travellers</p><Link to={edit}>Edit search</Link></header>
    <h1>{id ? 'Review your itinerary' : out ? 'Choose a return flight' : search.tripType === 'multi_city' ? 'Choose an itinerary' : 'Choose a departing flight'}</h1>
    {(out || id) && <button className="flight-secondary" onClick={() => update({
      offer: null,
      quote: null,
      out: id && round ? row?.legs[0].id ?? out : null,
      page: null
    })}>{id && round ? 'Change return' : 'Change departure'}</button>}
    {!id && <div className="flight-toolbar">
      {['best', 'cheapest'].map(s => <button key={s} aria-pressed={q.sort === s} onClick={() => {
        const p = paramsFor({
          ...search,
          sort: s
        });
        if (out) p.set('out', out);
        setParams(p);
      }}>{s === 'best' ? 'Best' : 'Cheapest'}</button>)}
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
      {!out && search.tripType !== 'multi_city' && <><Link to={'/calendar?' + paramsFor(search)}>Change dates</Link>{(['Date grid', 'Price graph'] as const).map(v => <button key={v} onClick={() => setTool(v)}>{v}</button>)}</>}
    </div>}
    {error || stale ? <div role="alert">{error?.message ?? 'Selected offer is no longer available for this search.'} <button onClick={() => {
        pinned.retry();
        results.retry();
        detail.retry();
      }}>Retry</button> <button onClick={() => update({
        out: null,
        offer: null,
        page: null
      }, true)}>Reset selection</button></div> : results.loading || detail.loading || pinned.loading ? <p role="status">Loading flights…</p> : row ? <section>
      {quote && <p>Selected in Explore · {quote}</p>}
      <h2>Selected flights</h2><strong data-testid="itinerary-total">{money(row.totalPrice)}</strong>
      <p>Total for all travellers, including simulated taxes.</p>
      {row.legs.map((leg, i) => <details className="flight-summary-row" key={leg.id}><summary>{search.tripType === 'multi_city' ? 'Flight ' + (i + 1) : i ? 'Return' : 'Departure'} · {leg.segments[0].flightNumber}</summary><LegView leg={leg} expand /></details>)}
      <h2>Booking options</h2>{!fares.length && <p>No fare options available.</p>}{fares.slice(0, more ? undefined : 2).map(f => <article className="flight-fare-card" key={f.id}>{f.label} · {f.providerLabel} · {money(f.totalPrice)} <p>{[f.carryOnIncluded != null && f.carryOnIncluded + ' carry-on', f.checkedBagsIncluded != null && f.checkedBagsIncluded + ' checked bags', f.baggageNote, f.refundable !== undefined && (f.refundable ? 'Refundable' : 'Non-refundable'), f.changeFee && 'Change fee ' + money(f.changeFee), f.termsNote].filter(Boolean).join(' · ')}</p> <button onClick={() => setProvider(f.providerLabel)}>Continue</button></article>)}
      {fares.length > 2 && <button aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Hide additional booking options' : fares.length - 2 + ' more booking options'}</button>}</section> : <><p data-testid="minimum">{results.data?.minPrice ? 'Lowest ' + money(results.data.minPrice) : 'No flights match this search.'}</p><div className="flight-list">
      {offers.length > 0 && <p>Prices are totals for all travellers and flights, including simulated taxes.</p>}
      {offers.map(o => {
          const leg = o.legs[out ? 1 : 0];
          return <article key={o.id} className="flight-offer" aria-label={leg.segments[0].flightNumber}>
        <header>{leg.segments[0].marketingAirlineCode} · {leg.segments[0].flightNumber}</header>
        <div className="flight-offer-body">{(search.tripType === 'multi_city' ? o.legs : [leg]).map(l => <div key={l.id}><LegView leg={l} expand={expanded === o.id} /></div>)}<strong>{round && !out ? 'From ' : ''}{money(o.totalPrice)}</strong></div>
        <div className="flight-offer-actions"><button aria-expanded={expanded === o.id} onClick={() => setExpanded(expanded === o.id ? '' : o.id)}>Flight details</button>
        <button className="flight-primary" onClick={() => update(out || !round ? {
                offer: o.id,
                quote: null
              } : {
                out: leg.id,
                page: null,
                quote: null
              })}>Select flight</button></div></article>;
        })}</div>
      {results.data && results.data.results.total > 20 && <nav aria-label="Flight pages"><button disabled={page <= 1} onClick={() => update({
          page: String(page - 1)
        })}>Previous</button><button disabled={page * 20 >= results.data.results.total} onClick={() => update({
          page: String(page + 1)
        })}>Next</button></nav>}</>}
    {tool && <DateComparison initial={tool} search={search} onClose={() => setTool(null)} onApply={s => {
      setTool(null);
      onSearch(s);
    }} />}
    <Modal open={!!provider} title="Booking provider" onClose={() => setProvider('')}>{provider}. Demo booking ends here.</Modal>
  </div>;
}
