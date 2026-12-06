import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Minus, Plus, Sparkles } from 'lucide-react';
import Modal from './Modal';
import { dayOffset, money, useApi, type Money } from '../services/api';
import { flightQuery, type SearchState } from '../services/searchState';

type Tool = 'Date grid' | 'Price graph';
type Point = {departDate:string;returnDate:string|null;minPrice:Money|null};
type PricedPoint = Point & {minPrice:Money};
const gridSize = 7;
const date = (value: string) => new Date(value + 'T00:00:00Z');
const weekday = new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'});
const monthDay = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const yearDate = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const nights = (from:string,to:string) => Math.round((+date(to) - +date(from)) / 86400000);
const pairKey = (depart:string,back:string|null) => depart + '/' + (back ?? '');
const displayFare = (fare:Money) => money(fare).replace(/^US\$/, '$');

function axisStart(days:string[],anchor:string,offset:number) {
  const next = days.findIndex(day=>day>=anchor);
  const middle = next<0 ? days.length-1 : next;
  const end = Math.max(0,days.length-gridSize);
  const start = Math.min(end,Math.max(0,middle-3));
  return Math.min(end,Math.max(0,start+offset));
}

function DateHeading({value}:{value:string}) {
  return <><span>{weekday.format(date(value))}</span><span>{monthDay.format(date(value))}</span></>;
}

export default function DateComparison({initial,search,onClose,onApply}: {
  initial: Tool; search: SearchState; onClose: () => void; onApply: (s: SearchState) => void;
}) {
  const [tab,setTab] = useState(initial);
  const [depart,setDepart] = useState(search.depart);
  const [back,setBack] = useState(search.returnDate);
  const [gridDates,setGridDates] = useState({depart:search.depart,back:search.returnDate});
  const [duration,setDuration] = useState(Math.min(30,Math.max(0,nights(search.depart,search.returnDate)||0)));
  const [offset,setOffset] = useState(0);
  const [returnOffset,setReturnOffset] = useState(0);
  const graph = tab==='Price graph';
  const round = search.tripType==='round_trip';
  const from = graph?dayOffset(search.depart,-3):dayOffset(gridDates.depart,-15);
  const to = graph?dayOffset(search.depart,24):dayOffset(gridDates.depart,15);
  const points = useApi<{points:Point[]}>('/flights/date-prices',{
    search:flightQuery(search),
    departFrom:from,
    departTo:to,
    ...(round && (graph
      ? {returnFrom:dayOffset(from,duration),returnTo:dayOffset(to,duration),durationNights:duration}
      : {returnFrom:dayOffset(gridDates.back,-15),returnTo:dayOffset(gridDates.back,15)}))
  });
  const priced = (points.data?.points ?? []).filter((p):p is PricedPoint=>p.minPrice!==null);
  const byPair = new Map(priced.map(p=>[pairKey(p.departDate,p.returnDate),p]));
  const departureDays = [...new Set(priced.map(p=>p.departDate))].sort();
  const returnDays = round ? [...new Set(priced.map(p=>p.returnDate ?? ''))].sort() : [''];
  const start = axisStart(departureDays,gridDates.depart,offset);
  const returnStart = axisStart(returnDays,gridDates.back,returnOffset);
  const columns = departureDays.slice(start,start+gridSize);
  const rows = returnDays.slice(returnStart,returnStart+gridSize);
  const days = graph ? departureDays : columns;
  const selectedReturn = round ? graph ? dayOffset(depart,duration) : back : '';
  const selected = days.includes(depart) && (graph||rows.includes(selectedReturn)) ? byPair.get(pairKey(depart,selectedReturn)) : undefined;
  const visible = graph ? priced : priced.filter(p=>columns.includes(p.departDate)&&rows.includes(p.returnDate??''));
  const amounts = visible.map(p=>p.minPrice.amountMinor);
  const min = Math.min(...amounts);
  const max = Math.max(...amounts);
  const spread = max-min;
  const graphMax = Math.max(100,...amounts);
  const axisStep = 10 ** Math.floor(Math.log10(graphMax / 3));
  const ceiling = Math.ceil(graphMax / (3 * axisStep)) * 3 * axisStep;
  const currency = visible[0]?.minPrice.currency;
  const history = round && selectedReturn
    ? (date(depart).getUTCFullYear()===date(selectedReturn).getUTCFullYear()?monthDay.format(date(depart)):yearDate.format(date(depart))) + ' – ' + yearDate.format(date(selectedReturn))
    : yearDate.format(date(depart));

  function pick(p:PricedPoint) {
    setDepart(p.departDate);
    setBack(p.returnDate??'');
    if (round && p.returnDate) setDuration(nights(p.departDate,p.returnDate));
  }

  function move(axis:'departure'|'return',delta:number) {
    if(axis==='departure') setOffset(current=>current+delta);
    else setReturnOffset(current=>current+delta);
  }

  function chooseTab(next:Tool) {
    if(next==='Date grid' && graph){
      const gridReturn=round&&selected ? selectedReturn : back;
      setBack(gridReturn);
      setGridDates({depart,back:gridReturn});
      setOffset(0);
      setReturnOffset(0);
    }
    setTab(next);
  }

  function canMove(axis:'departure'|'return',delta:number) {
    const records = axis==='departure'?departureDays:returnDays;
    const next = (axis==='departure'?start:returnStart)+delta;
    if(next<0 || next+gridSize>records.length) return false;
    const slice = records.slice(next,next+gridSize);
    return priced.some(p=>axis==='departure'
      ? slice.includes(p.departDate)&&rows.includes(p.returnDate??'')
      : columns.includes(p.departDate)&&slice.includes(p.returnDate??''));
  }

  return <Modal open title="Compare flight dates" hideHeader panelClassName="flight-insight-modal" onClose={onClose}
    footer={<div className="flight-compare-actions"><button type="button" onClick={onClose}>Cancel</button>
      <button type="button" disabled={!selected} onClick={() => onApply({...search,depart,returnDate:selectedReturn})}>OK</button>
    </div>}>
    <div role="tablist" className="flight-compare-tabs" aria-label="Date comparison">
      {(['Date grid','Price graph'] as const).map((t,index)=><button type="button" role="tab"
        aria-selected={tab===t} aria-controls="flight-date-comparison-panel" tabIndex={tab===t?0:-1} key={t}
        id={'flight-compare-tab-'+index} onClick={()=>chooseTab(t)} onKeyDown={event=>{
          if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight') return;
          event.preventDefault();
          chooseTab(t==='Date grid'?'Price graph':'Date grid');
          document.getElementById('flight-compare-tab-'+(1-index))?.focus();
        }}>{t==='Date grid'?'Dates':t}</button>)}
    </div>
    <div className="flight-compare-content" role="tabpanel" id="flight-date-comparison-panel"
      aria-labelledby={'flight-compare-tab-'+(graph?1:0)}>
      <div className="flight-compare-controls">
        {!graph && <div className="flight-compare-week">
          <span>Departure</span>
          <button aria-label="Earlier departure date" disabled={!canMove('departure',-1)} onClick={()=>move('departure',-1)}><ChevronLeft size={18}/></button>
          <button aria-label="Later departure date" disabled={!canMove('departure',1)} onClick={()=>move('departure',1)}><ChevronRight size={18}/></button>
        </div>}
        {graph && round && <div className="flight-compare-week">
          <button aria-label="Reduce stay by one day" disabled={duration===0} onClick={()=>setDuration(duration-1)}><Minus size={17}/></button>
          <span>{duration}-day trip</span>
          <button aria-label="Extend stay by one day" disabled={duration>=30} onClick={()=>setDuration(duration+1)}><Plus size={17}/></button>
        </div>}
        {!graph && !!visible.length && <p className="flight-compare-legend">
          <span><Sparkles size={14} aria-hidden="true"/> Lowest fare</span>
          <small>Compared with other prices shown</small>
        </p>}
      </div>
      {points.error && <p role="alert">{points.error.message} <button onClick={points.retry}>Retry</button></p>}
      {points.loading && <p role="status">Loading prices…</p>}
      {!points.loading && !points.error && !priced.length && <p>No fare quotes for this date range.</p>}
      {!!visible.length && (!graph ? <div className="flight-matrix-layout">
        <div className="flight-matrix-scroll" tabIndex={0} aria-label="Scrollable date grid">
          <table className="flight-matrix" aria-label="Fares by departure and return date"><thead><tr>
            {columns.map(d=><th scope="col" data-axis={d===depart} key={d}><DateHeading value={d}/></th>)}
            {round&&<th scope="col" aria-label="Return date"/>}
          </tr></thead><tbody>{rows.map(r=><tr key={r} data-axis={round&&r===back}>
            {columns.map(d=>{
              const fare=byPair.get(pairKey(d,r));
              const amount=fare?.minPrice.amountMinor;
              const tone=amount===min?'best':amount!==undefined&&spread>0
                ? amount<=min+spread*.25?'low':amount>=min+spread*.8?'high':undefined : undefined;
              return <td key={d} data-axis={d===depart}>{fare?
                <button type="button" data-tone={tone} aria-pressed={depart===d&&(!round||back===r)}
                  aria-label={(round?d+' to '+r:d)+', '+money(fare.minPrice)} onClick={()=>pick(fare)}>
                  {tone==='best'&&<Sparkles size={13} aria-hidden="true"/>}{displayFare(fare.minPrice)}
                </button>:<span className="flight-fare-missing" aria-label="Unavailable">–</span>}</td>;
            })}
            {round&&<th scope="row"><DateHeading value={r}/></th>}
          </tr>)}</tbody></table>
        </div>
        {round && <div className="flight-return-rail" role="group" aria-label="Return date navigation">
          <span>Return</span>
          <button aria-label="Earlier return date" disabled={!canMove('return',-1)} onClick={()=>move('return',-1)}><ChevronUp size={18}/></button>
          <button aria-label="Later return date" disabled={!canMove('return',1)} onClick={()=>move('return',1)}><ChevronDown size={18}/></button>
        </div>}
      </div> : <div className="flight-matrix-scroll" tabIndex={0} aria-label="Scrollable price graph">
        <div className="flight-price-chart">
          <div className="flight-price-axis" aria-hidden="true">{[1,2/3,1/3,0].map(fraction=><span key={fraction}>
            {currency?displayFare({currency,amountMinor:Math.round(ceiling*fraction)}):'–'}
          </span>)}</div>
          <div className="flight-price-columns" style={{gridTemplateColumns:'repeat('+days.length+', minmax(0, 1fr))'}}
            role="group" aria-label="Fares by departure date">
            {days.map((d,index)=>{
              const r=round?dayOffset(d,duration):'';
              const fare=byPair.get(pairKey(d,r));
              if(!fare) return null;
              return <button key={d} aria-label={d+' '+money(fare.minPrice)} aria-pressed={depart===d}
                title={monthDay.format(date(d))+' · '+displayFare(fare.minPrice)} onClick={()=>pick(fare)}>
                <span className="flight-price-bar"><span style={{height:(100*fare.minPrice.amountMinor/ceiling)+'%'}}/></span>
                <span className="flight-price-date">{days.length<=7||index%4===0?monthDay.format(date(d)):''}</span>
              </button>;
            })}
          </div>
        </div>
      </div>)}
      <p className="flight-compare-picked" aria-live="polite">
        <span>{history}</span>{selected&&<span>{displayFare(selected.minPrice)} · {round?'Round trip':'One way'}</span>}
      </p>
    </div>
  </Modal>;
}
