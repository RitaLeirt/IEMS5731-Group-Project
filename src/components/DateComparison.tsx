import { useState } from 'react';
import Modal from './Modal';
import { dayOffset, money, useApi, type Money } from '../services/api';
import { flightQuery, type SearchState } from '../services/searchState';
export default function DateComparison({
  initial,
  search,
  onClose,
  onApply
}: {
  initial: 'Date grid' | 'Price graph';
  search: SearchState;
  onClose: () => void;
  onApply: (s: SearchState) => void;
}) {
  const [tab, setTab] = useState(initial),
    [depart, setDepart] = useState(search.depart),
    [back, setBack] = useState(search.returnDate),
    [offset, setOffset] = useState(0),
    [returnOffset, setReturnOffset] = useState(0);
  const round = search.tripType === 'round_trip',
    days = Array.from({
      length: 7
    }, (_, i) => dayOffset(search.depart, offset + i - 3)),
    returns = round ? Array.from({
      length: 7
    }, (_, i) => dayOffset(search.returnDate, returnOffset + i - 3)) : [''];
  const duration = round ? Math.max(0, Math.round((Date.parse(back) - Date.parse(depart)) / 86400000)) : 0;
  const limitDuration = tab === 'Price graph' && round;
  const returnFrom = limitDuration ? dayOffset(days[0], duration) : returns[0],
    returnTo = limitDuration ? dayOffset(days[6], duration) : returns[6];
  const points = useApi<{
    points: {
      departDate: string;
      returnDate: string | null;
      minPrice: Money | null;
    }[];
  }>('/flights/date-prices', {
    search: flightQuery(search),
    departFrom: days[0],
    departTo: days[6],
    ...(round ? {
      returnFrom,
      returnTo,
      ...(limitDuration ? {durationNights:duration} : {})
    } : {})
  });
  const list = points.data?.points ?? [];
  const point = (d:string,r:string) => list.find(x=>x.departDate===d && (x.returnDate??'')===r);
  const selected=point(depart,round?back:'');
  const canApply=!!selected && (tab!=='Price graph'||!!selected.minPrice);
  const prices=list.flatMap(x=>x.minPrice?[x.minPrice.amountMinor]:[]);
  const maximum=Math.max(1,...prices), minimum=Math.min(...prices);
  const shortDate=(value:string)=>value?new Date(value+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}):'';
  function pick(d:string,r:string) {
    setDepart(d);
    setBack(r);
  }
  function switchTab(next:typeof tab) {
    if(next==='Date grid' && round && !returns.includes(back)){
      setReturnOffset(Math.round((Date.parse(back)-Date.parse(search.returnDate))/86400000));
    }
    setTab(next);
  }
  return <Modal open title="Price insights" panelClassName="flight-insight-modal" onClose={onClose} footer={<div className="flight-compare-actions"><button onClick={onClose}>Cancel</button><button disabled={!canApply} onClick={() => onApply({
      ...search,
      depart,
      returnDate: round ? back : ''
    })}>OK</button></div>}>
    <div role="tablist" className="flight-compare-tabs" aria-label="Date comparison">{(['Date grid', 'Price graph'] as const).map(t => <button role="tab" aria-selected={tab === t} aria-controls="flight-date-comparison-panel" tabIndex={tab===t?0:-1} key={t} onKeyDown={e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const next = tab === 'Date grid' ? 'Price graph' : 'Date grid';
          switchTab(next);
          document.getElementById('comparison-' + next)?.focus();
        }
      }} id={'comparison-' + t} onClick={() => switchTab(t)}>{t}</button>)}</div>
    <div role="tabpanel" id="flight-date-comparison-panel" aria-labelledby={'comparison-'+tab}>
    <div className="flight-compare-controls">
    <div><button onClick={() => setOffset(offset - 7)}>Earlier departure week</button><button onClick={() => setOffset(offset + 7)}>Later departure week</button></div>
    {round && tab === 'Date grid' && <><button onClick={() => setReturnOffset(returnOffset - 7)}>Earlier return week</button><button onClick={() => setReturnOffset(returnOffset + 7)}>Later return week</button></>}
    {round && tab === 'Price graph' && <div><button aria-label="Reduce stay by one day" disabled={!duration} onClick={() => {
        setBack(dayOffset(depart, duration - 1));
      }}>−</button> {duration}-day trip <button aria-label="Extend stay by one day" disabled={duration >= 30} onClick={() => {
        setBack(dayOffset(depart, duration + 1));
      }}>+</button></div>}
    </div>
    <p className="flight-compare-picked" aria-live="polite">Selected departure: {depart} {round ? 'to ' + back : ''}{selected?' · '+money(selected.minPrice):''}</p>
    {points.error && <p role="alert">{points.error.message} <button onClick={points.retry}>Retry</button></p>}{points.loading && <p role="status">Loading prices…</p>}
    {!points.loading && !points.error && !prices.length && <p>No fare quotes for this date range.</p>}
    {tab === 'Date grid' ? <div className="flight-matrix-scroll" tabIndex={0} aria-label="Scrollable date grid"><table className="flight-matrix" aria-label="Fares by departure and return date"><thead><tr><th>{round?'Return ↓':'Departure'}</th>{days.map(d => <th scope="col" data-axis={d===depart} key={d}>{shortDate(d)}</th>)}</tr></thead><tbody>{returns.map(r => <tr key={r} data-axis={round&&r===back}><th scope="row">{shortDate(r)}</th>{days.map(d => {
            const pair=point(d,r);
            const v=pair?.minPrice;
            return <td key={d}><button disabled={!pair} data-best={v?.amountMinor===minimum} aria-pressed={depart===d&&(!round||back===r)} aria-label={(round?d+' to '+r:d)+', '+money(v)} onClick={() => pick(d,r)}>{money(v)}</button></td>;
          })}</tr>)}</tbody></table></div> : <div className="flight-matrix-scroll" tabIndex={0} aria-label="Scrollable price graph"><div className="flight-price-columns">{days.map(d => {
        const r=round?dayOffset(d,duration):'';
        const best=point(d,r)?.minPrice;
        return <button key={d} aria-label={d+' '+money(best)} aria-pressed={depart===d&&(!round||back===r)} disabled={!best} onClick={()=>pick(d,r)}>
          <span>{money(best)}</span>
          <span className="flight-price-bar">{best&&<meter aria-label="Fare" max={maximum} value={best.amountMinor} />}</span>
          <span>{shortDate(d)}</span>
        </button>;
      })}</div></div>}
    </div>
  </Modal>;
}
