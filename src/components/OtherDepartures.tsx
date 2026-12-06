import { useEffect, useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { request, type FlightQuery, type FlightResults, type Offer, type Page } from '../services/api';

export const topDepartures = 3;
export const departurePreviewSize = topDepartures + 12;

export default function OtherDepartures({query, first, renderOffer}: {
  query: FlightQuery; first: Page<Offer>; renderOffer: (offer: Offer) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [extra, setExtra] = useState<Offer[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const listId = useId();
  const key = JSON.stringify(query);
  useEffect(() => {
    if (!open || extra !== null) return;
    const controller = new AbortController();
    async function load() {
      const rows: Offer[] = [];
      const body = JSON.parse(key);
      for (let page = 2; page <= Math.ceil(first.total / first.pageSize); page++) {
        const response = await request<FlightResults>('/flights/search', {...body, page, pageSize:first.pageSize}, controller.signal);
        rows.push(...response.results.items);
      }
      if (!controller.signal.aborted) setExtra(rows);
    }
    load().catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [key, first.total, first.pageSize, open, extra, attempt]);
  if (first.total <= topDepartures) return null;
  return <section className="flight-result-group" aria-label="Other departing flights">
    <h2>Other departing flights</h2>
    <div><div id={listId} className="flight-other-rows">
      {first.items.slice(topDepartures).map(renderOffer)}
      {open && extra?.map(renderOffer)}
    </div>
    {open && extra === null && (error ? <p role="alert">More flights could not load. <button onClick={() => {setError(false); setAttempt(n => n + 1);}}>Retry</button></p> : <p role="status">Loading more flights…</p>)}
    {first.total > first.items.length && <button type="button" className="flight-return-more" aria-expanded={open} aria-controls={listId}
      onClick={() => {setOpen(!open); setError(false);}}>
      <ChevronDown size={18} aria-hidden="true"/>{open ? 'View fewer flights' : 'View more flights'}
    </button>}</div>
  </section>;
}
