import FlightPreferences from '../components/FlightPreferences';
import OtherDepartures, {departurePreviewSize, topDepartures} from '../components/OtherDepartures';
import BookingSummary from '../components/BookingSummary';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, Check, ChevronDown, ChevronRight, Info } from 'lucide-react';
import { money, useApi, type Offer, type Leg, type FlightResults, type Groups, type Filters, type Place } from '../services/api';
import { flightQuery, paramsFor, type SearchState } from '../services/searchState';
import AdvancedFlightFilters from '../components/AdvancedFlightFilters';
import DateComparison from '../components/DateComparison';
import FlightPriceTools, {PriceToolButtons} from '../components/FlightPriceTools';
import SearchForm from '../components/SearchForm';
import FlightFilterBar from '../components/FlightFilterBar';
import FlightResultCard from '../components/FlightResultCard';
import FilterPopover from '../components/FilterPopover';
import Modal from '../components/Modal';
import './flights.css';

const resultSorts = [
  ['best', 'Top flights'],
  ['cheapest', 'Price'],
  ['departure_time', 'Departure time'],
  ['arrival_time', 'Arrival time'],
  ['duration', 'Duration'],
  ['emissions', 'Emissions'],
] as const;

function ResultSort({sort, onSelect}: {sort:string; onSelect:(value:string)=>void}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const label = resultSorts.find(([value]) => value === sort)?.[1] ?? resultSorts[0][1];
  useEffect(() => {
    const closeOutside = (event:PointerEvent) => {
      if (menu.current && event.target instanceof Node && !menu.current.contains(event.target)) menu.current.open = false;
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);
  const close = () => {
    if (!menu.current) return;
    menu.current.open = false;
    menu.current.querySelector('summary')?.focus();
  };
  return <details ref={menu} className="flight-result-order" onKeyDown={event => {
    if (event.key === 'Escape' && menu.current?.open) {
      event.stopPropagation();
      close();
    }
  }}>
    <summary><span>Sorted by {label.toLowerCase()}</span><ArrowDownUp size={16} aria-hidden="true"/></summary>
    <div className="flight-result-order-options" role="group" aria-label="Flight sort order">
      {resultSorts.map(([value, option]) => <button type="button" key={value}
        aria-pressed={value === sort} onClick={() => {
          close();
          if (value !== sort) onSelect(value);
        }}>
        <Check size={16} aria-hidden="true"/><span>{option}</span>
      </button>)}
    </div>
  </details>;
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
  onSearch, onCurrency
}: {
  search: SearchState;
  onCurrency: (currency:string) => void;
  onSearch: (s: SearchState) => void;
}) {
  const [params, setParams] = useSearchParams(),
    [expanded, setExpanded] = useState(''),
    [more, setMore] = useState(false);
  const [fareHelp, setFareHelp] = useState<'bags' | 'assistance' | null>(null);
  const [sortInfo, setSortInfo] = useState<'best' | 'cheapest' | null>(null);
  const sortInfoId = useId();
  const source=params.get('source');
  const exploreEntry=source==='explore';
  const sharedEntry=exploreEntry||source==='flights';
  const [tool, setTool] = useState<'Date grid' | 'Price graph' | null>(null);
  const out = params.get('out'),
    quote = params.get('quote'),
    id = params.get('offer') ?? quote,
    page = Number(params.get('page') ?? 1);
  const choosingReturn = !!out && !id;
  const q = flightQuery(search),
    round = q.tripType === 'round_trip';
  const ranked = !id && !out && round && q.sort === 'best' && page === 1;
  const results = useApi<FlightResults>(quote ? null : '/flights/search', {
    ...q,
    ...(sharedEntry || choosingReturn ? {includeFacets:true} : {}),
    page,
    ...(ranked ? {pageSize:departurePreviewSize} : {}),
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
    if (source) p.set('source',source);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) p.delete(k);else p.set(k, v);
    }
    setExpanded('');
    setMore(false);
    setParams(p);
  };
  const navigateSearch = (next:SearchState, keepOutbound = false) => {
    if (!sharedEntry && !keepOutbound) {
      onSearch(next);
      return;
    }
    const p=paramsFor(next);
    if (source) p.set('source',source);
    if (keepOutbound && out) p.set('out',out);
    setExpanded('');
    setMore(false);
    setParams(p);
  };
  const applyFilters = (filters: Filters) => navigateSearch({...search,filters},!!out);
  const row = quote ? pinned.data : detail.data;
  const error = pinned.error ?? results.error ?? detail.error;
  const stale = !!(!quote && id && results.data && !selected);
  const offers = results.data?.results.items ?? [];
  const changeDeparture=()=>update({offer:null,quote:null,out:null,page:null});
  const edit = '/flights?' + paramsFor(search);
  const heading=id?'Review your itinerary':out?'Choose a return flight':search.tripType==='multi_city'?'Choose an itinerary':'Choose a departing flight';
  const travellerCount=Object.values(q.travellers).reduce((a,b)=>a+b,0);
  const compactResults = !id && search.tripType !== 'multi_city';
  const outbound = choosingReturn ? offers[0]?.legs[0] : undefined;
  const outboundCarrier = carriers.find(c => c.code === outbound?.segments[0].marketingAirlineCode);
  const originInfo = useApi<{items: Place[]}>(choosingReturn ? '/places?q=' + encodeURIComponent(search.origin) : null);
  const originPlace = originInfo.data?.items.find(p => p.id === search.origin);
  const originCity = useApi<{items: Place[]}>(originPlace?.cityId ? '/places?q=' + encodeURIComponent(originPlace.cityId) : null);
  const returnDestination = originCity.data?.items.find(p => p.id === originPlace?.cityId)?.name ?? originPlace?.name ?? search.origin;
  const topReturns = choosingReturn && q.sort === 'best' && page === 1;
  const otherReturns = topReturns ? offers.slice(1) : offers;
  const showDates=!id&&!out&&search.tripType!=='multi_city';
  const comparisonTools=showDates&&<PriceToolButtons onOpen={setTool}/>;
  const listHeader = (ranked || sharedEntry || choosingReturn) && compactResults && offers.length > 0;
  const lowestLabel = results.data?.minPrice ? 'Lowest ' + money(results.data.minPrice) : 'No flights match this search.';
  const sortControls=(className?:string)=><div className={className} role="group" aria-label="Sort flights">
    {(['best','cheapest'] as const).map(sort => {
      const label = sort === 'best' ? 'Best' : 'Cheapest';
      const infoTitle = 'About ' + label;
      const panelId = sortInfoId + '-' + sort;
      const infoOpen = sortInfo === sort;
      const selectedTab = sort === 'cheapest' ? q.sort === sort : q.sort !== 'cheapest';
      const sortButton = <button type="button" className={className ? 'flight-sort-select' : undefined} aria-pressed={selectedTab}
        onClick={() => navigateSearch({...search,sort},!!out)}>
        {label}{className&&sort==='cheapest'&&results.data?.minPrice&&<small>from <strong>{money(results.data.minPrice)}</strong></small>}
      </button>;
      if (!className) return <span key={sort}>{sortButton}</span>;
      return <div className="flight-sort-option" key={sort} data-selected={selectedTab}>
        {sortButton}
        <button type="button" className="flight-sort-info" aria-label={infoTitle} aria-expanded={infoOpen}
          aria-controls={infoOpen ? panelId : undefined} onMouseDown={event => event.stopPropagation()}
          onClick={() => setSortInfo(infoOpen ? null : sort)}><Info size={15} aria-hidden="true" /></button>
        <FilterPopover id={panelId} title={infoTitle} open={infoOpen} onClose={() => setSortInfo(null)}>
          <p>{sort === 'best'
            ? 'Best weighs airfare against travel time and stops to surface convenient options.'
            : 'Cheapest puts the lowest total fares first. Check the travel time and number of stops before choosing.'}</p>
        </FilterPopover>
      </div>;
    })}
  </div>;
  const renderOffer=(o:Offer)=>{
    const leg=o.legs[out?1:0], first=leg.segments[0];
    const pick=()=>update(out||!round?{offer:o.id,quote:null}:{out:leg.id,page:null,quote:null});
    const toggle=()=>setExpanded(expanded===o.id?'':o.id);
    const legs=search.tripType==='multi_city'?o.legs:[leg];
    if(q.tripType!=='multi_city') return <FlightResultCard key={o.id}
      leg={leg} carriers={carriers} price={o.totalPrice} roundTrip={round} returning={!!out}
      fare={o} lowest={choosingReturn && o.totalPrice.amountMinor === results.data?.minPrice?.amountMinor}
      expanded={expanded===o.id} onToggle={toggle} onPick={pick}/>;
    return <article key={o.id} className="flight-offer" aria-label={first.flightNumber}>
      <header>{first.marketingAirlineCode} · {first.flightNumber}</header>
      <div className="flight-offer-body">{legs.map(l=><div key={l.id}><LegView leg={l} expand={expanded===o.id}/></div>)}<strong>{round&&!out?'From ':''}{money(o.totalPrice)}</strong></div>
      <div className="flight-offer-actions"><button aria-expanded={expanded===o.id} onClick={toggle}>Flight details</button><button className="flight-primary" onClick={pick}>Select flight</button></div>
    </article>;
  };
  return <div className={`flight-journey${sharedEntry || choosingReturn?' flight-explore-entry':''}${compactResults?' flight-results-page':''}`}>
    {id ? null : compactResults?<header className="flight-result-query" aria-label="Flight search">
      <SearchForm compact results key={paramsFor(search).toString()} search={search} onSearch={navigateSearch}/>
      {!sharedEntry&&<Link className="flight-edit-link" to={edit}>Edit search</Link>}
    </header>:<header className="flight-journey-header"><strong>{search.tripType === 'multi_city' ? q.legs.map(l=>l.origin.id+' → '+l.destination.id+' ('+l.departDate+')').join(' · ') : search.origin+' → '+search.destination}</strong><p>{search.depart} {round ? 'to ' + search.returnDate : ''} · {q.cabin} · {travellerCount} travellers</p><Link to={edit}>Edit search</Link></header>}
    {!id&&!compactResults&&<h1>{heading}</h1>}
    {!id && ((sharedEntry || choosingReturn) && compactResults ? <FlightFilterBar query={q} groups={options.data} offers={offers} facets={results.data?.facets} apply={applyFilters}/> : <div className="flight-toolbar">
      {!compactResults&&sortControls()}
      <AdvancedFlightFilters key={JSON.stringify(q)} query={q} groups={options.data} apply={applyFilters}/>
      {<button aria-pressed={q.filters.maxStops === 0} onClick={() => applyFilters({
        ...q.filters,
        maxStops: q.filters.maxStops === 0 ? undefined : 0
      })}>Nonstop only</button>}
      <label>Airline <select aria-label="Airline" value={q.filters.airlineCodes?.join(',') ?? ''} onChange={e => applyFilters({
          ...q.filters,
          airlineCodes: e.target.value ? [e.target.value] : []
        })}><option value="">All airlines</option>{(q.filters.airlineCodes?.length ?? 0) > 1 && <option value={q.filters.airlineCodes!.join(',')}>{q.filters.airlineCodes!.join(', ')}</option>}{carriers.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}</select></label>
      {!!Object.keys(q.filters).length && <button onClick={() => applyFilters({})}>Clear filters</button>}
      {!sharedEntry&&(!ranked||offers.length===0)&&comparisonTools}
    </div>)}
    {compactResults&&<>{!choosingReturn && sortControls('flight-result-sort')}<h1 className={listHeader?'flight-sr-only':undefined}>{heading}</h1></>}
    {choosingReturn && <nav className="flight-return-crumb" aria-label="Selected departure">
      <button type="button" onClick={changeDeparture} aria-label="Change departure">
        {outboundCarrier?.logoUrl && <img src={outboundCarrier.logoUrl} alt="" width={24} height={24} onError={event => {event.currentTarget.hidden = true;}}/>}
        {outbound ? outbound.segments[0].origin.id + '–' + outbound.segments[outbound.segments.length - 1].destination.id : search.origin + '–' + search.destination}
      </button>
      <ChevronRight size={17} aria-hidden="true"/>
      <span>Choose return to {returnDestination}</span>
    </nav>}
    {error || stale ? <div role="alert">{error?.message ?? 'Selected offer is no longer available for this search.'} <button onClick={() => {
        pinned.retry();
        results.retry();
        detail.retry();
      }}>Retry</button> <button onClick={() => update({
        out: null,
        offer: null,
        page: null
      }, true)}>Reset selection</button></div> : results.loading || detail.loading || pinned.loading ? <p role="status">Loading flights…</p> : row ? <BookingSummary key={row.id} offer={row} search={search} changeDeparture={changeDeparture}
      changeReturn={()=>update({offer:null,quote:null,out:row.legs[0].id,page:null})}/> : <><p data-testid="minimum" className={listHeader?'flight-sr-only':undefined}>{lowestLabel}</p><div className="flight-list">
      {listHeader&&<header className="flight-results-heading">
        <div className="flight-results-intro">
          <h2>{choosingReturn ? topReturns ? 'Top returning flights' : 'Returning flights' : ranked ? 'Top departing flights' : 'Departing flights'}</h2>
          <p>
            {(ranked || topReturns) && <span className="flight-results-ranking">
              Ranked based on price and convenience
              <Info size={14} role="img" aria-label="Ranking considers airfare and travel convenience" />
            </span>}
            Prices include simulated taxes and fees for {travellerCount} {travellerCount===1?'traveller':'travellers'}.
            {' '}Optional charges and <button type="button" className="flight-results-help-link" onClick={() => setFareHelp('bags')}>bag fees</button> may apply.
          </p>
          <p><button type="button" className="flight-results-help-link" onClick={() => setFareHelp('assistance')}>Passenger assistance</button> info.</p>
          {q.sort==='emissions' && <p>Flights with an emissions estimate appear first. Flights without an estimate are ordered by price.</p>}
        </div>
        <ResultSort sort={q.sort} onSelect={sort=> { setMore(false); navigateSearch({...search,sort}, choosingReturn); }}/>
      </header>}
      {!listHeader && offers.length > 0 && <p>Prices are totals for all travellers and flights, including simulated taxes.</p>}
      {choosingReturn ? <>
        {topReturns && offers.length > 0 && <section className="flight-result-group" aria-label="Top returning flights"><div>{renderOffer(offers[0])}</div></section>}
        {otherReturns.length > 0 && <section className="flight-result-group" aria-label={topReturns ? 'Other returning flights' : 'Returning flights'}>
          {topReturns && <h2>Other returning flights</h2>}
          <div>{(more ? otherReturns : otherReturns.slice(0, 4)).map(renderOffer)}
            {otherReturns.length > 4 && <button type="button" className="flight-return-more" aria-expanded={more} onClick={()=>setMore(!more)}>
              <ChevronDown size={18} aria-hidden="true"/>{more ? 'Show fewer flights' : 'View more flights'}
            </button>}
          </div>
        </section>}
      </> : ranked&&offers.length>0?<><section className="flight-result-group" aria-label="Top departing flights"><div>{offers.slice(0,topDepartures).map(renderOffer)}</div></section>
        {comparisonTools&&<FlightPriceTools search={search} onOpen={setTool} />}
        {results.data && <OtherDepartures key={JSON.stringify(q)} query={q} first={results.data.results} renderOffer={renderOffer}/>}
      </>:<>
        {listHeader
          ? <section className="flight-result-group" aria-label="Departing flights"><div>{offers.map(renderOffer)}</div></section>
          : offers.map(renderOffer)}
        {sharedEntry&&comparisonTools&&<FlightPriceTools search={search} onOpen={setTool} />}
      </>}</div>
      {!ranked && results.data && results.data.results.total > 20 && <nav aria-label="Flight pages"><button disabled={page <= 1} onClick={() => update({
          page: String(page - 1)
        })}>Previous</button><button disabled={page * 20 >= results.data.results.total} onClick={() => update({
          page: String(page + 1)
        })}>Next</button></nav>}</>}
    {(compactResults || !!row) && <FlightPreferences currency={search.currency} onCurrency={onCurrency}/>}
    {tool && <DateComparison initial={tool} search={search} onClose={() => setTool(null)} onApply={s => {
      setTool(null);
      navigateSearch(s);
    }} />}
    <Modal open={fareHelp !== null} title={fareHelp === 'bags' ? 'Bag fees' : 'Passenger assistance'} onClose={() => setFareHelp(null)}>
      <p>{fareHelp === 'bags' ? 'Open a fare to see its baggage allowance.' : 'Contact the operating airline to arrange passenger assistance.'}</p>
    </Modal>
  </div>;
}
