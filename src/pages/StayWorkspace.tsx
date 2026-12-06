import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Baby, Bath, BedDouble, Bookmark, ChefHat, Home, MapPin, Share2, Snowflake, Star, Sun, Users, Waves, Wifi } from 'lucide-react';
import PlaceInput from '../components/PlaceInput';
import MapPanel from '../components/MapPanel';
import { StayDetailFrame, StayDetailTabs, StayPropertyPage, StayLocationMap } from '../components/StayDetailFrame';
import Modal from '../components/Modal';
import StayGallery from '../components/StayGallery';
import StayPricePanel from '../components/StayPricePanel';
import { useStaySearch } from '../components/StaySearch';
import { useApi, money, type Page, type Groups, type Place } from '../services/api';
import type { StaySummary, StayDetail, StayReview } from '../services/stays';
import { getStayCoverImage, getStayImages } from '../services/stayImages';
import { readSearch } from '../services/searchState';
import './stays.css';
type Kind = 'hotel' | 'rental';
const amenityLabels: Record<string, string> = {
  air_conditioning: 'Air conditioning',
  wifi: 'Wi-Fi',
  pool: 'Pool',
  kitchen: 'Kitchen',
  patio_or_deck: 'Patio or deck',
  child_friendly: 'Child-friendly'
};
function formatCityName(value: string) {
  return value.split('-').filter(Boolean).map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}
function amenityIcon(code: string) {
  if (code === 'wifi') return <Wifi size={17} aria-hidden="true" />;
  if (code === 'air_conditioning') return <Snowflake size={17} aria-hidden="true" />;
  if (code === 'pool') return <Waves size={17} aria-hidden="true" />;
  if (code === 'kitchen') return <ChefHat size={17} aria-hidden="true" />;
  if (code === 'patio_or_deck') return <Sun size={17} aria-hidden="true" />;
  if (code === 'child_friendly') return <Baby size={17} aria-hidden="true" />;
  return <Home size={17} aria-hidden="true" />;
}
function Reviews({
  id,
  total, initial
}: {
  id: string;
  total: number;
  initial:StayReview[];
}) {
  const [topic, setTopic] = useState(''),
    [page, setPage] = useState(1),
    [previous, setPrevious] = useState<StayReview[]>([]);
  const first = page === 1 && !topic;
  const reviews = useApi<Page<StayReview>>(first ? null : '/stays/' + encodeURIComponent(id) + '/reviews?' + new URLSearchParams({
    page: String(page),
    pageSize: '5',
    topicCode: topic
  }));
  const rows = [...previous, ...(first ? initial : reviews.data?.items ?? [])];
  return <><label>Review topic <input value={topic} onChange={e => {
        setTopic(e.target.value);
        setPage(1);
        setPrevious([]);
      }} /></label>
    {reviews.error ? <p role="alert">{reviews.error.message} <button onClick={reviews.retry}>Retry</button></p> : reviews.loading ? <p role="status">Loading reviews…</p> : !rows.length ? <p>No demo reviews available.</p> : rows.map(r => <p key={r.id}>{r.score}/5 · {r.body} · {r.sourceLabel}</p>)}
    {(first || reviews.data) && rows.length < (reviews.data?.total ?? total) && <button onClick={() => {
      setPrevious(rows);
      setPage(page + 1);
    }}>More reviews</button>}</>;
}
function marker(s: StaySummary) {
  return {
    id: s.id,
    label: s.name,
    price: money(s.nightlyPrice),
    ...s.location
  };
}
export default function StayWorkspace({
  kind
}: {
  kind: Kind;
}) {
  const {
      id
    } = useParams(),
    [params, setParams] = useSearchParams(),
    navigate = useNavigate();
  const label = kind === 'hotel' ? 'Hotels' : 'Vacation rentals',
    base = kind === 'hotel' ? '/hotels' : '/vacation-rentals';
  const travel = readSearch(params),
    explicitCity = params.get('cityId');
  const location = useApi<{
    items: Place[];
  }>(explicitCity === null ? '/places?q=' + encodeURIComponent(travel.destination) : null);
  const place = location.data?.items.find(p => p.id === travel.destination);
  const cityId = explicitCity ?? (place?.kind === 'airport' ? place.cityId : place?.id) ?? '';
  const city = params.get('city') ?? cityId;
  const cityLabel = formatCityName(city);
  const listPane = useRef<HTMLElement>(null);
  const [saved, setSaved] = useState<string[]>([]),
    [dialog, setDialog] = useState('');
  const priceSearch = useStaySearch();
  const listParams = new URLSearchParams(params);
  listParams.delete('view');
  listParams.delete('tab');
  const back = base + '?' + listParams;
  const change = (k: string, v: string, keepEmpty = false) => {
    const p = new URLSearchParams(params);
    if (v || keepEmpty) p.set(k, v);else p.delete(k);
    if (k === 'cityId') p.delete('city');
    if (k !== 'stayPage' && k !== 'tab') p.delete('stayPage');
    setParams(p, {
      replace: true
    });
  };
  const selected = (k: string) => (params.get(k) ?? '').split(',').filter(Boolean);
  const toggle = (k: string, v: string) => change(k, (selected(k).includes(v) ? selected(k).filter(s => s !== v) : [...selected(k), v]).join(','));
  const filters: Record<string, unknown> = {};
  for (const k of ['amenityCodes', 'hotelClasses', 'propertyTypes']) if (params.has(k)) filters[k] = k === 'hotelClasses' ? selected(k).map(Number) : selected(k);
  for (const k of ['minRating', 'minBedrooms', 'minBathrooms']) if (params.has(k)) filters[k] = Number(params.get(k));
  for (const k of ['minNightlyPrice', 'maxNightlyPrice']) if (params.has(k)) filters[k] = {
    amountMinor: Math.round(Number(params.get(k)) * 100),
    currency: travel.currency
  };
  if (params.has('staySort')) filters.sort = params.get('staySort');
  const pax = travel.travellers;
  const query = {
    kind,
    cityId,
    checkIn: travel.depart,
    checkOut: travel.returnDate,
    adults: pax.adults,
    children: pax.children + pax.infantsInSeat + pax.infantsOnLap,
    ...(kind === 'hotel' ? {
      rooms: Number(params.get('rooms') ?? 1)
    } : {}),
    currency: travel.currency,
    filters,
    page: Number(params.get('stayPage') ?? 1)
  };
  const list = useApi<Page<StaySummary>>(cityId ? '/stays/search' : null, query);
  const details = useApi<StayDetail>(id && cityId ? '/stays/' + encodeURIComponent(id) + '/detail' : null, query);
  const config = useApi<Groups>('/filters/' + (kind === 'hotel' ? 'hotels' : 'rentals'));
  const rows = list.data?.items ?? [],
    detail = details.data,
    item = detail?.item;
  const href = (s: StaySummary, tab = 'Overview', standalone = false) => {
    const p = new URLSearchParams(listParams);
    p.set('tab', tab);
    if (standalone) p.set('view', 'property');
    return base + '/' + encodeURIComponent(s.id) + '?' + p;
  };
  useLayoutEffect(() => {
    if (!id && list.data && listPane.current) listPane.current.scrollTop = Number(sessionStorage.getItem('stay-list-scroll:' + back) ?? 0);
  }, [back, id, list.data]);
  const toggleSave = (key: string) => setSaved(prev => prev.includes(key) ? prev.filter(v => v !== key) : [...prev, key]);
  const dates = <><label>Check-in <input type="date" value={query.checkIn} onChange={e => change('depart', e.target.value, true)} /></label><label>Check-out <input type="date" value={query.checkOut} onChange={e => change('returnDate', e.target.value, true)} /></label>
    <label>Adults <input type="number" min="1" max="9" value={query.adults} onChange={e => change('adults', e.target.value, true)} /></label>
    <label>Children <input type="number" min="0" max="8" value={query.children} onChange={e => {const p = new URLSearchParams(params); p.set('children', e.target.value); p.delete('infantsInSeat'); p.delete('infantsOnLap'); p.delete('stayPage'); setParams(p,{replace:true});}} /></label>
    {kind === 'hotel' && <label>Rooms <input type="number" min="1" max="9" value={query.rooms} onChange={e => change('rooms', e.target.value, true)} /></label>}</>;
  const clear = () => {
    const p = new URLSearchParams(params);
    for (const k of ['amenityCodes', 'hotelClasses', 'propertyTypes', 'minRating', 'minBedrooms', 'minBathrooms', 'minNightlyPrice', 'maxNightlyPrice', 'staySort', 'stayPage']) p.delete(k);
    setParams(p, {
      replace: true
    });
  };
  const unresolved = !cityId && !location.loading;
  const destinationError = location.error?.message ?? (unresolved ? 'Unknown destination. Select a city from the suggestions.' : '');
  if (!id) return <div className="results-layout stays-layout"><section ref={listPane} onScroll={e => sessionStorage.setItem('stay-list-scroll:' + back, String(e.currentTarget.scrollTop))} className="results-left stays-results"><h1>{kind === 'hotel' ? 'Find a hotel' : label}</h1><div className="stay-search"><PlaceInput label="Destination" value={cityId} kind="city" onSelect={v => change('cityId', v, true)} />{dates}</div>
    <div className="chip-row stay-filters">{config.data?.groups.map(g => <fieldset key={g.key}><legend>{g.label}</legend>{g.options.map(o => <button key={o.code} className="filter-chip" aria-pressed={selected(g.key).includes(o.code)} onClick={() => toggle(g.key, o.code)}>{o.label}</button>)}</fieldset>)}
    <label>Guest rating <input type="number" min="0" max="5" step=".1" value={params.get('minRating') ?? ''} onChange={e => change('minRating', e.target.value)} /></label>
    {['minNightlyPrice', 'maxNightlyPrice', ...(kind === 'rental' ? ['minBedrooms', 'minBathrooms'] : [])].map((k, i) => <label key={k}>{['Minimum nightly price', 'Maximum nightly price', 'Minimum bedrooms', 'Minimum bathrooms'][i]} <input type="number" min="0" value={params.get(k) ?? ''} onChange={e => change(k, e.target.value)} /></label>)}
    <label>Sort by <select value={params.get('staySort') ?? 'relevance'} onChange={e => change('staySort', e.target.value)}>{['relevance', 'price_asc', 'rating_desc', 'reviews_desc'].map(v => <option key={v}>{v}</option>)}</select></label><button onClick={clear}>Clear filters</button></div>
    {list.error || destinationError ? <p role="alert">{list.error?.message ?? destinationError} <button onClick={() => {
          list.retry();
          location.retry();
        }}>Retry</button></p> : list.loading || location.loading ? <p role="status">Loading properties…</p> : <><h2>{city} · {list.data?.total ?? 0} results</h2>{!rows.length && <p>No matching properties.</p>}{rows.map(r => <article key={r.id} className="stay-card" aria-label={r.name}>
    <div className="stay-card-media"><Link to={href(r, 'Overview', kind === 'hotel')}><img src={getStayCoverImage(kind, r.id, r.name, r.coverImageUrl)} alt={r.name} /></Link></div>
    <div className="stay-card-info"><h3><Link to={href(r, 'Overview', kind === 'hotel')}>{r.name}</Link></h3><p>{r.rating ?? '—'} / 5 · {r.reviewCount ?? '—'} reviews · {r.amenityCodes.join(', ')}</p></div>
    <div className="stay-card-price"><div><strong data-testid="nightly-price">{money(r.nightlyPrice)}</strong> / night</div><span data-testid="stay-total">{money(r.totalPrice)} for stay · {kind === 'hotel' ? query.rooms + ' room(s)' : 'entire rental'}</span><div className="stay-card-actions"><button aria-label={'Save ' + r.name} aria-pressed={saved.includes(r.id)} onClick={() => toggleSave(r.id)}>Save</button><Link to={href(r, kind === 'hotel' ? 'Prices' : 'Overview')}>{kind === 'hotel' ? 'View prices' : 'View details'}</Link></div></div></article>)}
    {list.data && list.data.total > 20 && <nav aria-label="Property pages"><button disabled={query.page <= 1} onClick={() => change('stayPage', String(query.page - 1))}>Previous</button><button disabled={query.page * 20 >= list.data.total} onClick={() => change('stayPage', String(query.page + 1))}>Next</button></nav>}</>}</section>
    <MapPanel markers={rows.map(marker)} onSelect={key => {
      const s = rows.find(x => x.id === key);
      if (s) navigate(href(s));
    }} /></div>;
  if (!detail || !item) return <section><Link to={back}>Back to results</Link>{details.error || destinationError ? <p role="alert">{details.error?.message ?? destinationError} <button onClick={() => {location.retry(); details.retry();}}>Retry</button></p> : <p role="status">Loading property…</p>}</section>;
  const tabs = kind === 'hotel' ? ['Overview', 'Prices', 'Reviews', 'Location', 'About', 'Photos'] : ['Overview', 'Prices', 'Reviews', 'Photos', 'About'];
  const requested = params.get('tab') ?? 'Overview',
    tab = tabs.includes(requested) ? requested : 'Overview';
  const nearbyPlaces=detail.locationInfo?.nearby ?? [];
  const nearbyMarkers=kind === 'rental' ? nearbyPlaces.flatMap(p => p.location ? [{id:p.id,lat:p.location.lat,lng:p.location.lng,label:p.name,role:'nearby' as const,category:p.category,distanceMeters:p.distanceMeters ?? undefined}] : []) : [];
  const nearby = <section className="stay-rental-nearby"><h3>Nearby places</h3>{detail.locationInfo?.neighborhood && <p>{detail.locationInfo.neighborhood}</p>}{detail.locationInfo?.summary && <p>{detail.locationInfo.summary}</p>}{nearbyPlaces.length ? <StayLocationMap kind={kind} marker={marker(item)} nearby={nearbyMarkers} /> : null}{nearbyPlaces.length ? <ul className="stay-nearby-list">{nearbyPlaces.map(p => <li key={p.id}>{p.name} · {p.category}{p.distanceMeters != null ? ` · ${p.distanceMeters} m` : ''}</li>)}</ul> : <p>No nearby place data.</p>}</section>;
  const trustedPhotos = detail.photos.filter(photo => !photo.url.startsWith('data:image/svg+xml'));
  const photos = trustedPhotos.length ? trustedPhotos : getStayImages(kind, id, item.name);
  const amenityCodes = item.amenityCodes.filter(code => amenityLabels[code] || code),
    locationLabel = detail.locationInfo?.neighborhood ?? cityLabel,
    propertyType = kind === 'hotel' ? 'Hotel' : (item.propertyType ? item.propertyType.replace(/_/g, ' ') : 'Vacation rental');
  const facts = kind === 'rental' ? [
    item.sleeps != null ? { label: 'Guests', value: String(item.sleeps), icon: <Users size={15} aria-hidden="true" /> } : null,
    item.bedrooms != null ? { label: 'Bedrooms', value: String(item.bedrooms), icon: <BedDouble size={15} aria-hidden="true" /> } : null,
    item.bathrooms != null ? { label: 'Bathrooms', value: String(item.bathrooms), icon: <Bath size={15} aria-hidden="true" /> } : null
  ].filter(Boolean) : item.hotelClass != null ? [{ label: 'Hotel class', value: `${item.hotelClass}-star`, icon: <Star size={15} aria-hidden="true" /> }] : [];
  const content = <article className={`stay-detail stay-detail-${kind}`} aria-label={item.name}><header className="stay-detail-header">
    <div className="stay-detail-header-top"><Link className="stay-back" to={back}><ArrowLeft size={16} aria-hidden="true" /> Back to results</Link><div className="stay-detail-actions">
      <button type="button" className="stay-icon-button" aria-pressed={saved.includes(id)} onClick={() => toggleSave(id)}><Bookmark size={17} aria-hidden="true" fill={saved.includes(id) ? 'currentColor' : 'none'} /><span>Save</span></button>
      <button type="button" className="stay-icon-button" onClick={() => setDialog('Share property')}><Share2 size={17} aria-hidden="true" /><span>Share</span></button>
    </div></div>
    <div className="stay-detail-title"><span className="stay-type-label">{propertyType}</span><h1>{item.name}</h1>
      <div className="stay-detail-meta"><span className="stay-rating"><Star size={16} fill="currentColor" aria-hidden="true" /> {item.rating ?? '—'}</span><span>{item.reviewCount ?? '—'} reviews</span><span><MapPin size={15} aria-hidden="true" /> {locationLabel}</span></div>
    </div>
  </header>
    <StayGallery photos={photos} name={item.name} />
    <StayDetailTabs active={tab} tabs={tabs} onSelect={v => change('tab', v)}><section className="stay-detail-content">
    {tab === 'Overview' && <><div className="stay-overview-heading"><div><span className="stay-section-kicker">Property details</span><h2>At a glance</h2></div><button type="button" className="outline-btn" onClick={() => change('tab', 'Prices')}>See rates</button></div><div className="stay-amenities">{amenityCodes.map(code => <span className="stay-amenity" key={code}>{amenityIcon(code)}<span>{amenityLabels[code] ?? code.replace(/_/g, ' ')}</span></span>)}</div>{facts.length > 0 && <dl className={`stay-facts stay-facts-${kind}`}>{facts.map(fact => fact && <div key={fact.label}><dt>{fact.icon} {fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>}{kind === 'rental' && nearby}</>}
    {tab === 'Prices' && <><p className="stay-price-context">Prices for {kind === 'hotel' ? query.rooms + ' room(s)' : 'the entire rental'} and {query.adults + query.children} guest(s).</p><StayPricePanel search={priceSearch} offers={detail.rates.map(rate => ({name: rate.providerLabel, detail: [rate.cancellable != null && (rate.cancellable ? 'Cancellable' : 'Non-cancellable'), rate.cancellationNote, rate.feesNote].filter(Boolean).join(' · ') || 'Provider rate', rate: rate.nightlyPrice.amountMinor / 100, flexible: rate.cancellable === true}))} formatPrice={value => money({amountMinor: Math.round(value * 100), currency: travel.currency})} onVisit={provider => setDialog(provider)} /></>}
    {tab === 'Reviews' && <Reviews key={id} id={id} total={detail.reviewTotal} initial={detail.reviews} />}
    {tab === 'Location' && nearby}{tab === 'About' && <p>{detail.description ?? 'No description available.'}</p>}
    {tab === 'Photos' && <StayGallery photos={photos} name={item.name} expanded />}
    </section></StayDetailTabs>
    <Modal open={!!dialog} title={dialog} onClose={() => setDialog('')}>{dialog === 'Share property' ? <input aria-label="Property link" readOnly value={window.location.href} /> : <p>Demo booking ends here.</p>}</Modal>
    </article>;
  if (params.get('view') === 'property') return <StayPropertyPage name={item.name} price={money(item.nightlyPrice)} action="See rates" onAction={() => change('tab', 'Prices')}>{content}</StayPropertyPage>;
  return <StayDetailFrame kind={kind} label={label} city={cityLabel} back={back} items={rows.map(r => ({
    ...marker(r),
    image: getStayCoverImage(kind, r.id, r.name, r.coverImageUrl),
    href: href(r, tab)
  }))} property={marker(item)}>{content}</StayDetailFrame>;
}
