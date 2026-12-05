import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import PlaceInput from '../components/PlaceInput';
import StayMap from '../components/StayMap';
import { StayDetailFrame, StayDetailTabs, StayPropertyPage, StayLocationMap } from '../components/StayDetailFrame';
import Modal from '../components/Modal';
import { useApi, money, type Page, type Groups, type Place } from '../services/api';
import type { StaySummary, StayDetail, StayReview } from '../services/stays';
import { readSearch } from '../services/searchState';
import './stays.css';
type Kind = 'hotel' | 'rental';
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
  const listPane = useRef<HTMLElement>(null);
  const [saved, setSaved] = useState<string[]>([]),
    [dialog, setDialog] = useState(''),
    [photo, setPhoto] = useState(''),
    [nightly, setNightly] = useState(true);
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
    <h3><Link to={href(r, 'Overview', kind === 'hotel')}>{r.name}</Link></h3>{r.coverImageUrl && <Link className="stay-image-link" to={href(r, 'Overview', kind === 'hotel')}>
      <img src={r.coverImageUrl} alt={r.previewPhoto?.alt ?? r.name} loading="lazy" />
      {r.previewPhoto?.isIllustrative && <small className="stay-demo-photo-label">Demo photo</small>}
    </Link>}
    <p>{r.rating ?? '—'} / 5 · {r.reviewCount ?? '—'} reviews · {r.amenityCodes.join(', ')}</p><strong data-testid="nightly-price">{money(r.nightlyPrice)}</strong> / night · <span data-testid="stay-total">{money(r.totalPrice)}</span> for stay · {kind === 'hotel' ? query.rooms + ' room(s)' : 'entire rental'}
    <button aria-label={'Save ' + r.name} aria-pressed={saved.includes(r.id)} onClick={() => toggleSave(r.id)}>Save</button>
    <Link to={href(r, kind === 'hotel' ? 'Prices' : 'Overview')}>{kind === 'hotel' ? 'View prices' : 'View details'}</Link></article>)}
    {list.data && list.data.total > 20 && <nav aria-label="Property pages"><button disabled={query.page <= 1} onClick={() => change('stayPage', String(query.page - 1))}>Previous</button><button disabled={query.page * 20 >= list.data.total} onClick={() => change('stayPage', String(query.page + 1))}>Next</button></nav>}</>}</section>
    <StayMap key={cityId} kind={kind} label={label + ' map'} markers={rows.map(marker)} onSelect={key => {
      const s = rows.find(x => x.id === key);
      if (s) navigate(href(s));
    }} /></div>;
  if (!detail || !item) return <section><Link to={back}>Back to results</Link>{details.error || destinationError ? <p role="alert">{details.error?.message ?? destinationError} <button onClick={() => {location.retry(); details.retry();}}>Retry</button></p> : <p role="status">Loading property…</p>}</section>;
  const tabs = kind === 'hotel' ? ['Overview', 'Prices', 'Reviews', 'Location', 'About', 'Photos'] : ['Overview', 'Prices', 'Reviews', 'Photos', 'About'];
  const requested = params.get('tab') ?? 'Overview',
    tab = tabs.includes(requested) ? requested : 'Overview';
  const nearby = <section><h3>Nearby places</h3>{detail.locationInfo?.neighborhood && <p>{detail.locationInfo.neighborhood}</p>}{detail.locationInfo?.summary && <p>{detail.locationInfo.summary}</p>}<StayLocationMap kind={kind} marker={marker(item)} />{detail.locationInfo?.nearby.length ? detail.locationInfo.nearby.map(p => <p key={p.id}>{p.name} · {p.category}</p>) : <p>No nearby place data.</p>}</section>;
  const content = <article className="stay-detail" aria-label={item.name}><header className="stay-detail-hero"><Link to={back}>Back to results</Link><h1>{item.name}</h1>
    <button aria-pressed={saved.includes(id)} onClick={() => toggleSave(id)}>Save</button><button onClick={() => setDialog('Share property')}>Share</button></header>
    {item.previewPhoto && <figure className="stay-demo-photo">
      <img src={item.previewPhoto.url} alt={item.previewPhoto.alt} />
      {item.previewPhoto.isIllustrative && <figcaption>Demo photo</figcaption>}
    </figure>}
    <StayDetailTabs active={tab} tabs={tabs} onSelect={v => change('tab', v)}><section className="stay-detail-content">
    {tab === 'Overview' && <><h2>At a glance</h2><p>{item.amenityCodes.join(' · ')}</p>{kind === 'rental' && <><p>{item.sleeps ?? '—'} guests · {item.bedrooms ?? '—'} bedrooms · {item.bathrooms ?? '—'} bathrooms</p>{nearby}</>}<button onClick={() => change('tab', 'Prices')}>See rates</button></>}
    {tab === 'Prices' && <><div className="stay-search">{dates}</div><h2>Booking options</h2><p>Prices include simulated taxes for {kind === 'hotel' ? query.rooms + ' room(s)' : 'the entire rental'} and {query.adults + query.children} guest(s).</p><label>Show prices <select value={nightly ? 'night' : 'total'} onChange={e => setNightly(e.target.value === 'night')}><option value="night">Nightly price</option><option value="total">Trip total</option></select></label>
      {!detail.rates.length && <p>No rates available for these dates and guests.</p>}{detail.rates.map(r => <article key={r.id} className="stay-offer"><strong>{r.providerLabel}</strong><p>{money(nightly ? r.nightlyPrice : r.totalPrice)}</p><span data-testid="stay-total">{money(r.totalPrice)}</span> for stay <p>{[r.cancellable != null && (r.cancellable ? 'Cancellable' : 'Non-cancellable'),r.cancellationNote,r.feesNote].filter(Boolean).join(' · ')}</p> <button onClick={() => setDialog(r.providerLabel)}>Visit site</button></article>)}</>}
    {tab === 'Reviews' && <Reviews key={id} id={id} total={detail.reviewTotal} initial={detail.reviews} />}
    {tab === 'Location' && nearby}{tab === 'About' && <p>{detail.description ?? 'No description available.'}</p>}
    {tab === 'Photos' && (!detail.photos.length ? <p>No property photos available.</p> : [...new Set(detail.photos.map(p=>p.category))].map(category=><section key={category}><h3>{category}</h3>{detail.photos.filter(p=>p.category===category).map(p => <button key={p.id} onClick={() => setPhoto(p.id)}><img src={p.url} alt={p.alt} />{p.isIllustrative && <small className="stay-demo-photo-label">Demo photo</small>}</button>)}</section>))}
    </section></StayDetailTabs>
    <Modal open={!!dialog} title={dialog} onClose={() => setDialog('')}>{dialog === 'Share property' ? <input aria-label="Property link" readOnly value={window.location.href} /> : <p>Demo booking ends here.</p>}</Modal>
    <Modal open={!!photo} title="Property photo" onClose={() => setPhoto('')}>{detail.photos.filter(p => p.id === photo).map(p => <img key={p.id} src={p.url} alt={p.alt} />)}</Modal></article>;
  if (params.get('view') === 'property') return <StayPropertyPage name={item.name} price={money(item.nightlyPrice)} action="See rates" onAction={() => change('tab', 'Prices')}>{content}</StayPropertyPage>;
  return <StayDetailFrame kind={kind} label={label} city={city} back={back} items={rows.map(r => ({
    ...marker(r),
    image: r.coverImageUrl ?? '',
    href: href(r, tab)
  }))} property={marker(item)}>{content}</StayDetailFrame>;
}
