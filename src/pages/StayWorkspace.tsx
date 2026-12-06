import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import PlaceInput from '../components/PlaceInput';
import StayMap from '../components/StayMap';
import RentalResults from '../components/RentalResults';
import StayGallery from '../components/StayGallery';
import { ArrowLeft, Baby, Bath, BedDouble, Bookmark, ChefHat, Home, MapPin, Share2, Snowflake, Star, Sun, Users, Waves, Wifi } from 'lucide-react';
import { StayDetailFrame, StayDetailTabs, StayPropertyPage, StayNearby } from '../components/StayDetailFrame';
import Modal from '../components/Modal';
import { useApi, money, type Page, type Groups, type Place } from '../services/api';
import type { StaySummary, StayDetail, StayReview } from '../services/stays';
import { readSearch } from '../services/searchState';
import './stays.css';
type Kind = 'hotel' | 'rental';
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
  kind,onCurrency
}: {
  kind: Kind; onCurrency?:()=>void;
}) {
  const {
      id
    } = useParams(),
    [params, setParams] = useSearchParams(),
    navigate = useNavigate(),
    route = useLocation();
  const label = kind === 'hotel' ? 'Hotels' : 'Vacation rentals',
    base = kind === 'hotel' ? '/hotels' : '/vacation-rentals';
  const exploreEntry=params.get('source')==='explore';
  const standalone=params.get('view')==='property';
  const travel = readSearch(params),
    explicitCity = params.get('cityId');
  const location = useApi<{
    items: Place[];
  }>(explicitCity === null ? '/places?q=' + encodeURIComponent(travel.destination) : null);
  const place = location.data?.items.find(p => p.id === travel.destination);
  const cityId = explicitCity ?? (place?.kind === 'airport' ? place.cityId : place?.id) ?? '';
  const city = params.get('city') ?? cityId;
  const cityLabel=formatCityName(city);
  const listPane = useRef<HTMLElement>(null);
  const [flexible,setFlexible]=useState(false);
  const [saved, setSaved] = useState<string[]>(()=>{
    if(kind!=='rental')return [];
    try {const entries=JSON.parse(sessionStorage.getItem('saved-rentals')??'[]');return Array.isArray(entries)?entries.filter((id:unknown)=>typeof id==='string'):[]}
    catch{return []}
  }),
    [dialog, setDialog] = useState(''),
    [photo, setPhoto] = useState(''),
    [nightly, setNightly] = useState(true),
    [dateDraft,setDateDraft] = useState<{source:string;depart:string;returnDate:string}|null>(null);
  const listParams = new URLSearchParams(params);
  listParams.delete('view');
  listParams.delete('tab');
  const remembered=route.state?.stayBack;
  const back = exploreEntry&&id&&typeof remembered==='string'&&remembered.startsWith(base+'?')?remembered:base+'?'+listParams;
  const entryState={stayBack:back};
  const stayQueryState=id?entryState:undefined;
  const change = (k: string, v: string, keepEmpty = false) => {
    const p = new URLSearchParams(params);
    if (v || keepEmpty) p.set(k, v);else p.delete(k);
    if (k === 'cityId') p.delete('city');
    if (k !== 'stayPage' && k !== 'tab') p.delete('stayPage');
    setParams(p, {
      replace: true,
      state:stayQueryState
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
  const boundsParts=params.get('mapBounds')?.split(',').map(Number);
  const rentalBounds=kind==='rental'&&boundsParts?.length===4&&boundsParts.every(Number.isFinite)
    ? {north:boundsParts[0],south:boundsParts[1],west:boundsParts[2],east:boundsParts[3]} : undefined;
  const query = {
    ...(kind==='rental'?{pageSize:12,bounds:rentalBounds}:{}),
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
  useEffect(()=>{
    if(!exploreEntry||!id||standalone||dialog||photo)return;
    const dismiss=(event:KeyboardEvent)=>{
      if(event.key==='Escape'&&!event.defaultPrevented)navigate(back);
    };
    document.addEventListener('keydown',dismiss);
    return ()=>document.removeEventListener('keydown',dismiss);
  },[exploreEntry,id,standalone,dialog,photo,navigate,back]);
  useLayoutEffect(() => {
    if (!id && list.data && listPane.current) listPane.current.scrollTop = Number(sessionStorage.getItem('stay-list-scroll:' + back) ?? 0);
  }, [back, id, list.data]);
  const toggleSave = (key: string) => setSaved(prev => prev.includes(key) ? prev.filter(v => v !== key) : [...prev, key]);
  useEffect(()=>{if(kind==='rental')sessionStorage.setItem('saved-rentals',JSON.stringify(saved))},[kind,saved]);
  const dateSource=query.checkIn+'|'+query.checkOut;
  const activeDraft=dateDraft?.source===dateSource?dateDraft:null;
  const dateValues=activeDraft??{depart:query.checkIn,returnDate:query.checkOut};
  const setStayDate=(key:'depart'|'returnDate',value:string)=>{
    if(!exploreEntry){change(key,value,true);return;}
    const next={...dateValues,[key]:value};
    if(!next.depart||!next.returnDate||next.returnDate<=next.depart){
      setDateDraft({...next,source:dateSource});
      return;
    }
    setDateDraft(null);
    const p=new URLSearchParams(params);
    p.set('depart',next.depart);
    p.set('returnDate',next.returnDate);
    p.delete('stayPage');
    setParams(p,{replace:true,state:stayQueryState});
  };
  const dates = <><label>Check-in <input type="date" value={dateValues.depart} onChange={e => setStayDate('depart', e.target.value)} /></label><label>Check-out <input type="date" value={dateValues.returnDate} onChange={e => setStayDate('returnDate', e.target.value)} /></label>
    <label>Adults <input type="number" min="1" max="9" value={query.adults} onChange={e => change('adults', e.target.value, true)} /></label>
    <label>Children <input type="number" min="0" max="8" value={query.children} onChange={e => {const p = new URLSearchParams(params); p.set('children', e.target.value); p.delete('infantsInSeat'); p.delete('infantsOnLap'); p.delete('stayPage'); setParams(p,{replace:true,state:stayQueryState});}} /></label>
    {kind === 'hotel' && <label>Rooms <input type="number" min="1" max="9" value={query.rooms} onChange={e => change('rooms', e.target.value, true)} /></label>}
    {activeDraft&&<p role="alert" className="stay-date-error">Choose a check-out date after check-in to update rates.</p>}</>;
  const clear = () => {
    const p = new URLSearchParams(params);
    for (const k of ['amenityCodes', 'hotelClasses', 'propertyTypes', 'minRating', 'minBedrooms', 'minBathrooms', 'minNightlyPrice', 'maxNightlyPrice', 'staySort', 'stayPage']) p.delete(k);
    setParams(p, {
      replace: true
    });
  };
  const unresolved = !cityId && !location.loading;
  const destinationError = location.error?.message ?? (unresolved ? 'Unknown destination. Select a city from the suggestions.' : '');
  if (!id && kind==='rental') return <RentalResults onCurrency={onCurrency} params={params} query={query} city={cityLabel} groups={config.data?.groups??[]} data={list.data} loading={list.loading||location.loading} error={list.error?.message||destinationError||config.error?.message} retry={()=>{list.retry();location.retry();config.retry()}} href={href} back={back} saved={saved} toggleSave={toggleSave} update={values=>{
    const p=new URLSearchParams(params);
    if(!('stayPage' in values))p.delete('stayPage');
    if('cityId' in values)p.delete('mapBounds');
    for(const [key,value] of Object.entries(values)) {if(value)p.set(key,value);else p.delete(key)}
    if(p.toString()!==params.toString())setParams(p,{replace:true});
  }}/>;
  if (!id) return <div className={`results-layout stays-layout${exploreEntry?' stay-explore-results':''}`}><section ref={listPane} onScroll={e => sessionStorage.setItem('stay-list-scroll:' + back, String(e.currentTarget.scrollTop))} className="results-left stays-results"><h1>{kind === 'hotel' ? 'Find a hotel' : label}</h1><div className="stay-search"><PlaceInput label="Destination" value={cityId} kind="city" onSelect={v => change('cityId', v, true)} />{dates}</div>
    <div className="chip-row stay-filters">{config.data?.groups.map(g => <fieldset key={g.key}><legend>{g.label}</legend>{g.options.map(o => <button key={o.code} className="filter-chip" aria-pressed={selected(g.key).includes(o.code)} onClick={() => toggle(g.key, o.code)}>{o.label}</button>)}</fieldset>)}
    <label>Guest rating <input type="number" min="0" max="5" step=".1" value={params.get('minRating') ?? ''} onChange={e => change('minRating', e.target.value)} /></label>
    {['minNightlyPrice', 'maxNightlyPrice', ...(kind === 'rental' ? ['minBedrooms', 'minBathrooms'] : [])].map((k, i) => <label key={k}>{['Minimum nightly price', 'Maximum nightly price', 'Minimum bedrooms', 'Minimum bathrooms'][i]} <input type="number" min="0" value={params.get(k) ?? ''} onChange={e => change(k, e.target.value)} /></label>)}
    <label>Sort by <select value={params.get('staySort') ?? 'relevance'} onChange={e => change('staySort', e.target.value)}>{['relevance', 'price_asc', 'rating_desc', 'reviews_desc'].map(v => <option key={v}>{v}</option>)}</select></label><button onClick={clear}>Clear filters</button></div>
    {list.error || destinationError ? <p role="alert">{list.error?.message ?? destinationError} <button onClick={() => {
          list.retry();
          location.retry();
        }}>Retry</button></p> : list.loading || location.loading ? <p role="status">Loading properties…</p> : <><h2>{city} · {list.data?.total ?? 0} results</h2>{!rows.length && <p>No matching properties.</p>}{rows.map(r => <article key={r.id} className="stay-card" aria-label={r.name}>
    {r.coverImageUrl?<Link className="stay-card-media stay-image-link" to={href(r,'Overview',kind==='hotel'&&!exploreEntry)}
      state={entryState} aria-label={'Photos for '+r.name}><img src={r.coverImageUrl} alt="" /></Link>:<div aria-hidden="true"/>}
    <div className="stay-card-info">
      <h3><Link to={href(r,'Overview',kind==='hotel'&&!exploreEntry)} state={entryState}>{r.name}</Link></h3>
      {r.rating!=null&&<p>{r.rating} / 5{r.reviewCount!=null?' · '+r.reviewCount+' reviews':''}</p>}
      {!!r.amenityCodes.length&&<small>{r.amenityCodes.join(', ')}</small>}
      <button className="stay-save" aria-label={'Save '+r.name} aria-pressed={saved.includes(r.id)} onClick={()=>toggleSave(r.id)}>Save</button>
    </div>
    <div className="stay-card-price">
      <strong data-testid="nightly-price">{money(r.nightlyPrice)}</strong>
      {r.nightlyPrice&&<small>per night</small>}
      <small><span data-testid="stay-total">{money(r.totalPrice)}</span>{r.totalPrice?' for stay':''}</small>
      {kind==='rental'&&exploreEntry&&r.nightlyPrice&&<Link to={href(r,'Prices')} state={entryState} aria-label={'Prices for '+r.name}>Compare prices</Link>}
      <Link to={href(r,kind==='hotel'?'Prices':'Overview')} state={entryState}>{kind==='hotel'?'View prices':'View details'}</Link>
    </div></article>)}
    {list.data && list.data.total > 20 && <nav aria-label="Property pages"><button disabled={query.page <= 1} onClick={() => change('stayPage', String(query.page - 1))}>Previous</button><button disabled={query.page * 20 >= list.data.total} onClick={() => change('stayPage', String(query.page + 1))}>Next</button></nav>}</>}</section>
    <StayMap kind={kind} label={label+' map'} markers={rows.map(marker)} onSelect={key => {
      const s = rows.find(x => x.id === key);
      if (s) navigate(href(s),{state:entryState});
    }} /></div>;
  if (!detail || !item) return <section><Link to={back}>Back to results</Link>{details.error || destinationError ? <p role="alert">{details.error?.message ?? destinationError} <button onClick={() => {location.retry(); details.retry();}}>Retry</button></p> : <p role="status">Loading property…</p>}</section>;
  const tabs = kind==='hotel' ? ['Overview','Prices','Reviews','Location','About','Photos'] : ['Overview','Prices','Reviews','Photos','About'];
  const requested = params.get('tab') ?? 'Overview',
    tab = tabs.includes(requested) ? requested : 'Overview';
  const nearby = <StayNearby kind={kind} marker={marker(item)} location={detail.locationInfo} exploreEntry={exploreEntry}/>;
  const photos=detail.photos;
  const photoIndex=photos.findIndex(p=>p.id===photo);
  const currentPhoto=photos[photoIndex];
  const amenityLabels=config.data?.groups.find(group=>group.key==='amenityCodes')?.options??[];
  const amenities=<div className="stay-amenities">{item.amenityCodes.map(code=><span className="stay-amenity" key={code}>{amenityIcon(code)}{amenityLabels.find(option=>option.code===code)?.label??code}</span>)}</div>;
  const facts=[
    item.bedrooms!=null&&item.bedrooms+' bedrooms',
    item.bathrooms!=null&&item.bathrooms+' bathrooms',
    item.sleeps!=null&&'Sleeps '+item.sleeps,
    item.hotelClass!=null&&item.hotelClass+'-star hotel'
  ].filter(Boolean);
  const gallery=(limit?:number)=> <StayGallery photos={limit?photos.slice(0,limit):photos} onOpen={setPhoto} expanded={!limit}/>;
  const booking=(preview=false)=><>
    <div className="stay-search">{dates}</div>
    <h3>Booking options</h3>
    <p>Prices include simulated taxes for {kind==='hotel'?query.rooms+' room(s)':'the entire rental'} and {query.adults+query.children} guest(s).</p>
    <label>Show prices <select value={nightly?'night':'total'} onChange={e=>setNightly(e.target.value==='night')}><option value="night">Nightly price</option><option value="total">Trip total</option></select></label>
    {!detail.rates.length&&<p>No rates available for these dates and guests.</p>}
    {!preview&&<label><input type="checkbox" checked={flexible} onChange={e=>setFlexible(e.target.checked)}/> Flexible cancellation</label>}
    {!preview&&flexible&&detail.rates.length>0&&!detail.rates.some(rate=>rate.cancellable)&&<p>No flexible rates available.</p>}
    {detail.rates.filter(rate=>preview||!flexible||rate.cancellable).slice(0,preview?2:undefined).map(r=><article key={r.id} className="stay-offer">
      <div><strong>{r.providerLabel}</strong><p>{[r.cancellable!=null&&(r.cancellable?'Cancellable':'Non-cancellable'),r.cancellationNote,r.feesNote].filter(Boolean).join(' · ')}</p></div>
      <div className={nightly?'stay-offer-amount':'stay-offer-amount stay-offer-total-first'}>
        <span>{money(r.nightlyPrice)} per night</span><span><b data-testid="stay-total">{money(r.totalPrice)}</b> for stay</span>
      </div>
      {r.bookingUrl ? <a href={r.bookingUrl} target="_blank" rel="noopener noreferrer">Visit site</a> : <small>Booking link unavailable</small>}
    </article>)}
    {preview&&detail.rates.length>2&&<button type="button" onClick={()=>change('tab','Prices')}>View all prices</button>}
  </>;
  const content = <article className={`stay-detail stay-detail-${kind}`} aria-label={item.name}><header className="stay-detail-header">
    <div className="stay-detail-header-top"><Link className="stay-back" to={back}><ArrowLeft size={16} aria-hidden="true" /> Back to results</Link><div className="stay-detail-actions">{exploreEntry&&!standalone&&<Link to={href(item,tab,true)} target="_blank" rel="noopener">Open in new tab</Link>}
      <button type="button" className="stay-icon-button" aria-pressed={saved.includes(id)} onClick={() => toggleSave(id)}><Bookmark size={17} aria-hidden="true" fill={saved.includes(id) ? 'currentColor' : 'none'} /><span>Save</span></button>
      <button type="button" className="stay-icon-button" onClick={() => setDialog('Share property')}><Share2 size={17} aria-hidden="true" /><span>Share</span></button>
    </div></div>
    <div className="stay-detail-title"><span className="stay-type-label">{kind==='hotel'?'Hotel':item.propertyType?.replace(/_/g,' ')??'Vacation rental'}</span><h1>{item.name}</h1>
      <div className="stay-detail-meta"><span className="stay-rating"><Star size={16} fill="currentColor" aria-hidden="true" /> {item.rating ?? '—'}</span><span>{item.reviewCount ?? '—'} reviews</span><span><MapPin size={15} aria-hidden="true" /> {detail.locationInfo?.neighborhood??cityLabel}</span></div>
    </div>
  </header>
    {tab!=='Photos'&&!!photos.length&&gallery(3)}
    <StayDetailTabs active={tab} tabs={tabs} onSelect={v => change('tab', v)}><section className={`stay-detail-content${exploreEntry&&tab==='Overview'?' stay-overview-content':''}`}>
    {tab==='Overview'&&exploreEntry&&<>
      <section className="stay-overview-section stay-overview-summary">
        <div>
          <h2>At a glance</h2>
          {item.rating!=null&&<button className="stay-overview-text-link" type="button" onClick={()=>change('tab','Reviews')}>{item.rating} / 5{item.reviewCount!=null?' · '+item.reviewCount+' reviews':''}</button>}
          {!!facts.length&&<ul className="stay-overview-facts">{facts.map(fact=><li key={String(fact)}>{fact}</li>)}</ul>}
        </div>
        <button type="button" onClick={()=>change('tab','Prices')}>{item.nightlyPrice?money(item.nightlyPrice)+' / night':'See rates'}</button>
      </section>
      <section className="stay-overview-section"><h2>Check availability</h2>{booking(true)}</section>
      <section className="stay-overview-section">{nearby}</section>
      <section className="stay-overview-section">
        <h2>Guest reviews</h2>
        {detail.reviews.length?<div className="stay-review-previews">{detail.reviews.slice(0,3).map(review=><article key={review.id}>
          <strong>{review.score} / 5</strong><p>{review.body}</p><small>{review.sourceLabel}</small>
        </article>)}</div>:<p>No guest reviews available.</p>}
        {detail.reviewTotal>0&&<button type="button" onClick={()=>change('tab','Reviews')}>View more reviews</button>}
      </section>
      {!!photos.length&&<section className="stay-overview-section">
        <h2>Photos</h2>{gallery(2)}<button type="button" onClick={()=>change('tab','Photos')}>View more photos</button>
      </section>}
      <section className="stay-overview-section">
        <h2>About this property</h2><p>{detail.description??'No description available.'}</p>
        {!!item.amenityCodes.length&&amenities}
        <button type="button" onClick={()=>change('tab','About')}>View property details</button>
      </section>
    </>}
    {tab === 'Overview' && !exploreEntry && <><h2>At a glance</h2>{amenities}
      {kind === 'rental' && <p>{item.sleeps ?? '—'} guests · {item.bedrooms ?? '—'} bedrooms · {item.bathrooms ?? '—'} bathrooms</p>}
      {kind==='rental'&&nearby}<button onClick={()=>change('tab','Prices')}>See rates</button>
    </>}
    {tab === 'Prices'&&booking()}
    {tab === 'Reviews' && <Reviews key={id} id={id} total={detail.reviewTotal} initial={detail.reviews} />}
    {tab === 'Location' && nearby}{tab === 'About' && <><h2>About this property</h2><p>{detail.description ?? 'No description available.'}</p>{!!item.amenityCodes.length&&amenities}</>}
    {tab === 'Photos' && (photos.length?gallery():<p>No property photos available.</p>)}
    </section></StayDetailTabs>
    <Modal open={!!dialog} title={dialog} onClose={() => setDialog('')}>{dialog === 'Share property' ? <input aria-label="Property link" readOnly value={window.location.href} /> : <p>Demo booking ends here.</p>}</Modal>
    <Modal open={!!currentPhoto} title="Property photo" panelClassName="stay-gallery-dialog" onClose={()=>setPhoto('')}
      footer={photos.length>1&&<div className="stay-photo-nav"><button type="button" disabled={photoIndex<=0} onClick={()=>setPhoto(photos[photoIndex-1].id)}>Previous photo</button><output>{photoIndex+1} / {photos.length}</output><button type="button" disabled={photoIndex>=photos.length-1} onClick={()=>setPhoto(photos[photoIndex+1].id)}>Next photo</button></div>}>
      {currentPhoto&&<img key={currentPhoto.id} src={currentPhoto.url} alt={currentPhoto.alt}/>}
    </Modal></article>;
  if (standalone) return <StayPropertyPage name={item.name} price={item.nightlyPrice?money(item.nightlyPrice):''} action="See rates" onAction={() => change('tab', 'Prices')}>{content}</StayPropertyPage>;
  return <StayDetailFrame kind={kind} label={label} city={cityLabel} back={back} items={rows.map(r => ({
    ...marker(r),
    image: r.coverImageUrl ?? '',
    href: href(r, tab)
  }))} property={marker(item)}>{content}</StayDetailFrame>;
}
