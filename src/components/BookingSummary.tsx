import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowLeftRight, ArrowRight, BriefcaseBusiness, Check, ChevronDown, Info, Copy, Luggage, Plane, Share2, Store, UserRound, X } from 'lucide-react';
import { money, useApi, type Leg, type Money, type Offer } from '../services/api';
import { paramsFor, type SearchState } from '../services/searchState';
import { duration, FlightLegDetails, LocalTime } from './FlightResultCard';
import { TrackingSwitch } from './FlightPriceTools';
import Modal from './Modal';
import './booking-summary.css';

type Fare = Offer['fareOptions'][number];
type Quote = {name: string; totalPrice: Money};
type Observation = {date: string; totalPrice: Money};
type Carrier = {code: string; name: string; logoUrl?: string | null};
type Booking = {originName: string; destinationName: string; carriers: Carrier[]; sellers: Quote[]; observations: Observation[]};
const date = (s: string) => new Date(s.slice(0,10) + 'T00:00:00Z').toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric', timeZone:'UTC'});

function SelectedLeg({leg, label, carriers}: {leg: Leg; label: string; carriers: Carrier[]}) {
  const [expanded,setExpanded] = useState(false);
  const first = leg.segments[0], last = leg.segments[leg.segments.length-1];
  const name = (code: string) => carriers.find(c => c.code === code)?.name ?? code;
  const logo = carriers.find(c => c.code === first.marketingAirlineCode)?.logoUrl;
  const emissions = leg.segments.every(s => s.emissionsKg != null) ? leg.segments.reduce((sum,s) => sum + s.emissionsKg!,0) : null;
  const typical = leg.typicalEmissionsKg;
  const difference = emissions != null && typical != null && typical > 0 ? Math.round(100 * (emissions / typical - 1)) : null;
  return <article className="booking-leg">
    <button className="booking-leg-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {logo ? <img src={logo} alt="" width="32" height="32"/> : <Plane size={22}/>}
      <span className="booking-schedule"><b>{date(first.departAt)} · <LocalTime value={first.departAt}/> – <LocalTime value={last.arriveAt} since={first.departAt}/></b>
        <small>{name(first.marketingAirlineCode)}<span className="sr-only"> · {label} · {first.flightNumber}</span></small></span>
      <span className="booking-duration">{duration(leg.durationMinutes)}<small>{first.origin.id} – {last.destination.id}</small></span>
      <span className="booking-stops">{leg.stops === 0 ? 'Nonstop' : leg.stops + (leg.stops === 1 ? ' stop' : ' stops')}</span>
      <span className="booking-emissions">{emissions != null && Math.round(emissions) + ' kg CO₂e'}{difference != null && <small data-lower={difference<0}>{difference===0 ? 'Typical emissions' : (difference>0?'+':'')+difference+'% emissions'}</small>}</span><ChevronDown size={18}/>
    </button>
    {expanded && <div className="flight-result-expanded"><FlightLegDetails leg={leg} carrierName={name}/></div>}
  </article>;
}

function BookingHistory({points, current}: {points: Observation[]; current: Money}) {
  const [active,setActive] = useState(points.length - 1);
  const index = Math.min(active,points.length-1);
  const selected = points[index];
  const ordered = points.map(p => p.totalPrice.amountMinor).sort((a,b)=>a-b);
  const low = ordered[0], high = ordered[ordered.length-1];
  const lower = ordered[Math.floor((ordered.length-1)*0.25)];
  const upper = ordered[Math.ceil((ordered.length-1)*0.75)];
  const result = current.amountMinor < lower ? 'Below' : current.amountMinor > upper ? 'Above' : 'Within';
  const scaleLow = Math.min(low,current.amountMinor), scaleHigh = Math.max(high,current.amountMinor);
  const percent = (v:number) => scaleHigh === scaleLow ? 50 : 100 * (v-scaleLow) / (scaleHigh-scaleLow);
  const format = (amountMinor:number) => money({...current,amountMinor});
  const shortDate = (s:string) => new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  const first = Date.parse(points[0].date), last = Date.parse(points[points.length-1].date);
  const x = (i:number) => first === last ? 50 : 100 * (Date.parse(points[i].date)-first) / (last-first);
  const roughStep = Math.max(1, (high-low) / 3);
  const unit = 10 ** Math.floor(Math.log10(roughStep));
  const step = ([1,2,5,10].find(n=>n*unit >= roughStep) ?? 10)*unit;
  const floor = Math.floor(low/step)*step;
  const ceiling = Math.max(floor+step, Math.ceil(high/step)*step);
  const y = (v:number) => 100*(ceiling-v)/(ceiling-floor);
  const ticks = Array.from({length:Math.round((ceiling-floor)/step)+1},(_,i)=>floor+i*step);
  const curve = points.map((p,i)=>x(i)+','+y(p.totalPrice.amountMinor)).join(' ');
  const dates = [...new Set([0,Math.floor((points.length-1)/2),points.length-1])];

  return <section className="booking-history" aria-label="Price history">
    <div className="booking-section-head"><h2>Price history</h2><span>Simulated fares · {current.currency}</span></div>
    {points.length >= 4 && <div className="booking-comparison">
      <div><b>{result} the recent price range</b><small>Middle half of recorded fares · {format(lower)} – {format(upper)}</small></div>
      <div className="booking-range" aria-label={'Current total '+money(current)}>
        <span style={{left:percent(lower)+'%',width:(percent(upper)-percent(lower))+'%'}}/>
        <i style={{left:percent(current.amountMinor)+'%'}}/>
      </div>
    </div>}
    <div className="booking-chart">
      <div className="booking-y-axis" aria-hidden="true">{ticks.map(v=><span key={v} style={{top:y(v)+'%'}}>{format(v)}</span>)}</div>
      <div className="booking-plot" role="group" aria-label="Historical fare observations">
        {ticks.map(v=><i className="booking-gridline" key={v} style={{top:y(v)+'%'}}/>)}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points={'0,100 '+curve+' 100,100'} fill="var(--booking-chart-fill)"/>
          <polyline points={curve} fill="none" stroke="var(--booking-accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
        </svg>
        <i className="booking-guide" style={{left:x(index)+'%'}} aria-hidden="true"/>
        {points.map((p,i)=><button type="button" key={p.date} style={{left:x(i)+'%',top:y(p.totalPrice.amountMinor)+'%'}}
          aria-label={p.date+' '+money(p.totalPrice)} aria-pressed={index===i}
          onFocus={()=>setActive(i)} onMouseEnter={()=>setActive(i)} onClick={()=>setActive(i)}/>)}
        <output className="booking-quote-tip" data-side={x(index)<24?'start':x(index)>76?'end':'center'}
          style={{left:x(index)+'%',top:y(selected.totalPrice.amountMinor)+'%'}}>{shortDate(selected.date)} · <b>{money(selected.totalPrice)}</b></output>
      </div>
      <div className="booking-chart-axis">{dates.map(i=><span key={i} style={{left:x(i)+'%'}}>{shortDate(points[i].date)}</span>)}</div>
    </div>
  </section>;
}

function FareCard({fare, select}: {fare: Fare; select: () => void}) {
  return <article className="booking-fare">
    <header><h3>{fare.label}</h3><strong>{money(fare.totalPrice)}</strong></header>
    <div className="booking-rules">
      {fare.changeFee && <p><BriefcaseBusiness/>{fare.changeFee.amountMinor ? 'Change fee '+money(fare.changeFee) : 'No change fee'}</p>}
      {fare.refundable != null && <p>{fare.refundable ? <Check className="included"/> : <X className="restricted"/>}{fare.refundable ? 'Refundable' : 'Non-refundable'}</p>}
      {fare.termsNote && <small>{fare.termsNote}</small>}
    </div>
    <div className="booking-allowance">
      {fare.carryOnIncluded != null && <p><Luggage/>{fare.carryOnIncluded} carry-on included</p>}
      {fare.checkedBagsIncluded != null && <p><Luggage/>{fare.checkedBagsIncluded} checked {fare.checkedBagsIncluded===1?'bag':'bags'} included</p>}
      {fare.baggageNote && <small>{fare.baggageNote}</small>}
    </div>
    <div className="booking-fare-action"><button className="booking-continue" onClick={select}>Continue<ArrowRight size={15}/></button></div>
  </article>;
}

export default function BookingSummary({offer,search,changeReturn,changeDeparture}: {
  offer: Offer; search: SearchState; changeReturn: () => void; changeDeparture: () => void;
}) {
  const {data,error,retry} = useApi<Booking>('/flights/offers/'+encodeURIComponent(offer.id)+'/booking-options?currency='+search.currency);
  const [extra,setExtra] = useState(false);
  const [modal,setModal] = useState<'share'|'ranking'|'tracking'|null>(null);
  const [selected,setSelected] = useState<Quote|null>(null);
  const [copied,setCopied] = useState(false);
  const groups = new Map<string,Fare[]>();
  for (const fare of [...offer.fareOptions].sort((a,b)=>a.totalPrice.amountMinor-b.totalPrice.amountMinor)) {
    const group = groups.get(fare.providerLabel);
    if (group) group.push(fare); else groups.set(fare.providerLabel,[fare]);
  }
  const sellers = data?.sellers ?? [];
  const prices = [...offer.fareOptions,...sellers].map(f=>f.totalPrice);
  const lowest = prices.length ? prices.reduce((a,b)=>a.amountMinor <= b.amountMinor ? a : b) : offer.totalPrice;
  const round = search.tripType === 'round_trip';
  const count = Object.values(search.travellers).reduce((a,b)=>a+b,0);
  const flag = 'flightdemo:itinerary-watch:'+offer.id;
  return <div className="booking-page">
    <div className="booking-nav"><button onClick={round?changeReturn:changeDeparture}><ArrowLeft size={16}/>{round?'Change return':'Change departure'}</button>
      <button onClick={()=>{setCopied(false);setModal('share');}}><Share2 size={15}/>Share</button></div>
    <header className="booking-header">
      <div><h1><span>{data?.originName ?? search.origin}</span> {round?<ArrowLeftRight/>:<ArrowRight/>} <span>{data?.destinationName ?? search.destination}</span></h1>
      <div className="booking-meta">{round?'Round trip':search.tripType==='multi_city'?'Multi-city':'One way'} · {search.cabin.replace(/_/g,' ')} ·
        <details><summary><UserRound size={15}/>{count} {count===1?'passenger':'passengers'}</summary><div>{Object.entries(search.travellers).filter(([,n])=>n).map(([k,n])=><p key={k}>{({adults:'Adults',children:'Children',infantsInSeat:'Infants in seat',infantsOnLap:'Infants on lap'} as Record<string,string>)[k]} · {n}</p>)}</div></details>
      </div></div>
      <div className="booking-lowest"><strong data-testid="itinerary-total">{money(lowest)}</strong><small>{prices.length?'Lowest total price':'Itinerary total'}</small></div>
    </header>
    <section aria-label="Selected flights"><div className="booking-section-head"><h2>Selected flights</h2>
      <div className="booking-watch"><TrackingSwitch key={flag} preference={flag} label="Track prices" name="Track prices for selected flights"/>
        <button className="booking-info" aria-label="About itinerary tracking" onClick={()=>setModal('tracking')}><Info size={16}/></button></div></div>
      <div className="booking-legs">{offer.legs.map((leg,i)=><SelectedLeg key={leg.id} carriers={data?.carriers??[]} leg={leg} label={search.tripType==='multi_city'?'Flight '+(i+1):i?'Return':'Departure'}/>)}</div>
    </section>
    <section aria-label="Booking options"><div className="booking-section-head booking-options-title"><h2>Booking options</h2>
      <button className="booking-info" onClick={()=>setModal('ranking')}>How options are ranked <Info size={15}/></button></div>
      {!groups.size && !sellers.length && <p>No fare options available.</p>}
      {Array.from(groups,([provider,fares])=><details className="booking-provider" key={provider} open>
        <summary><span className="booking-provider-mark"><Store size={19}/></span><strong>{provider}</strong><small>{fares.length} {fares.length===1?'fare':'fares'}</small><span className="booking-disclose"><span className="when-open">Hide fares</span><span className="when-closed">Show fares</span><ChevronDown size={16}/></span></summary>
        <div className="booking-fares" role="region" aria-label={provider+' fare comparison'} tabIndex={0}>{fares.map(f=><FareCard key={f.id} fare={f} select={()=>setSelected({name:provider+' · '+f.label,totalPrice:f.totalPrice})}/>)}</div>
      </details>)}
      {!!sellers.length && <div className="booking-sellers">{(extra?sellers:sellers.slice(0,4)).map(s=><div key={s.name}>
        <span className="booking-seller-mark" aria-hidden="true">{s.name.split(/\s+/).map(word=>word[0]).slice(0,2).join('')}</span><span>{s.name}</span><strong data-lowest={s.totalPrice.amountMinor===lowest.amountMinor}>{money(s.totalPrice)}</strong><button className="booking-continue" onClick={()=>setSelected(s)}>Continue<ArrowRight size={15}/></button>
      </div>)}{sellers.length>4 && <button aria-expanded={extra} onClick={()=>setExtra(!extra)}>{extra?'Show fewer booking options':(sellers.length-4)+' more booking options'}<ChevronDown size={16}/></button>}</div>}
      {error && <p role="alert">Additional booking details are unavailable. <button onClick={retry}>Retry</button></p>}
    </section>
    {!!data?.observations.length && <BookingHistory points={data.observations} current={lowest}/>}
    <footer><span>Simulated prices include taxes for all passengers.</span><Link to={'/settings?'+paramsFor(search)}>Travel settings</Link><Link to={'/flights?'+paramsFor(search)}>Edit search</Link>{round&&<button onClick={changeDeparture}>Change departure</button>}</footer>
    <Modal open={modal!==null || !!selected} title={selected?'Booking provider':modal==='share'?'Share this itinerary':modal==='ranking'?'How options are ranked':'Track prices'} onClose={()=>{setModal(null);setSelected(null);}}>
      {selected ? <><h3>{selected.name}</h3><p>{money(selected.totalPrice)} total for {count} {count===1?'passenger':'passengers'}.</p><p>The course demo ends at provider selection.</p></>
        : modal==='share' ? <div className="booking-share"><input aria-label="Itinerary link" value={window.location.href} readOnly onFocus={e=>e.target.select()}/><button onClick={async()=>{try {await navigator.clipboard.writeText(window.location.href);setCopied(true);} catch {document.querySelector<HTMLInputElement>('.booking-share input')?.select();}}}><Copy size={15}/>{copied?'Copied':'Copy link'}</button></div>
        : <p>{modal==='ranking'?'Fare bundles are grouped by provider and sorted by total price. Additional sellers are listed by price.':'This browser saves your preference for these selected flights. Email notifications are unavailable in the demo.'}</p>}
    </Modal>
  </div>;
}
