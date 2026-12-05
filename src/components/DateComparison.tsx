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
  const [length, setLength] = useState<number | null>(null);
  const initialLength = round ? Math.max(0, Math.round((Date.parse(back) - Date.parse(depart)) / 86400000)) : 0;
  const duration = length ?? initialLength;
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
  function pick(d: string, r: string) {
    if (tab === 'Date grid') setLength(null);
    setDepart(d);
    setBack(r);
  }
  return <Modal open title="Price insights" panelClassName="flight-insight-modal" onClose={onClose} footer={<><button onClick={onClose}>Cancel</button><button disabled={!depart || round && back < depart || tab === 'Price graph' && !list.some(p => p.departDate === depart && (p.returnDate ?? '') === (round ? back : '') && p.minPrice)} onClick={() => onApply({
      ...search,
      depart,
      returnDate: round ? back : ''
    })}>OK</button></>}>
    <div role="tablist">{(['Date grid', 'Price graph'] as const).map(t => <button role="tab" aria-selected={tab === t} key={t} onKeyDown={e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const next = tab === 'Date grid' ? 'Price graph' : 'Date grid';
          setTab(next);
          document.getElementById('comparison-' + next)?.focus();
        }
      }} id={'comparison-' + t} onClick={() => setTab(t)}>{t}</button>)}</div>
    <button onClick={() => setOffset(offset - 7)}>Earlier departure week</button><button onClick={() => setOffset(offset + 7)}>Later departure week</button>
    {round && tab === 'Date grid' && <><button onClick={() => setReturnOffset(returnOffset - 7)}>Earlier return week</button><button onClick={() => setReturnOffset(returnOffset + 7)}>Later return week</button></>}
    {round && tab === 'Price graph' && <div><button aria-label="Reduce stay by one day" disabled={!duration} onClick={() => {
        setLength(duration - 1);
        setBack(dayOffset(depart, duration - 1));
      }}>−</button> {duration}-day trip <button aria-label="Extend stay by one day" disabled={duration >= 30} onClick={() => {
        setLength(duration + 1);
        setBack(dayOffset(depart, duration + 1));
      }}>+</button></div>}
    <p>Selected departure: {depart} {round ? 'to ' + back : ''}</p>
    {points.error && <p role="alert">{points.error.message} <button onClick={points.retry}>Retry</button></p>}{points.loading && <p role="status">Loading prices…</p>}
    {tab === 'Date grid' ? <table className="flight-matrix" aria-label="Fares by departure and return date"><thead><tr><th>Return</th>{days.map(d => <th key={d}>{d}</th>)}</tr></thead><tbody>{returns.map(r => <tr key={r}><th>{r}</th>{days.map(d => {
            const v = list.find(x => x.departDate === d && (x.returnDate ?? '') === r)?.minPrice;
            return <td key={d}><button disabled={round && r < d} aria-pressed={depart === d && back === r} aria-label={d + ' to ' + r + ', ' + money(v)} onClick={() => pick(d, r)}>{money(v)}</button></td>;
          })}</tr>)}</tbody></table> : <div className="flight-price-graph">{days.map(d => {
        const values = list.filter(x => x.departDate === d && x.minPrice && (!limitDuration || x.returnDate === dayOffset(d, duration))).sort((a, b) => a.minPrice!.amountMinor - b.minPrice!.amountMinor);
        const best = values[0];
        return <button key={d} aria-label={d + ' ' + money(best?.minPrice)} disabled={!best} onClick={() => pick(d, best.returnDate ?? '')}>{d} {money(best?.minPrice)}{best && <meter aria-label="Fare" max={Math.max(1, ...list.map(x => x.minPrice?.amountMinor ?? 0))} value={best.minPrice!.amountMinor} />}</button>;
      })}</div>}
  </Modal>;
}
