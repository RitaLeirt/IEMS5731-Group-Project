import { useId, useState } from 'react';
import { Check, Info, TrendingUp, X } from 'lucide-react';
import FilterPopover from './FilterPopover';
import { flightQuery, type SearchState } from '../services/searchState';

type PriceTool = 'Date grid' | 'Price graph';

export function PriceToolButtons({onOpen}: {onOpen: (tool: PriceTool) => void}) {
  return <div className="flight-price-tool-actions">
    <button type="button" onClick={() => onOpen('Date grid')}>
      <svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true">
        <rect x="2" y="3" width="28" height="18" rx="3" fill="#fff" stroke="#58718b"/>
        <path d="M3 8h26M12 8v12M21 8v12M3 14h26" stroke="#9db2c7"/>
        <path d="M13 9h7v4h-7z" fill="#92c7f4"/><path d="M22 15h7v5h-7z" fill="#a6d9c2"/>
      </svg>Date grid
    </button>
    <button type="button" onClick={() => onOpen('Price graph')}>
      <svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true">
        <path d="M3 3v17h26" fill="none" stroke="#58718b"/>
        <path d="M7 12h4v7H7zm7-6h4v13h-4zm7 3h4v10h-4z" fill="#92c7f4"/>
        <path d="M21 9h4v10h-4z" fill="#3688ce"/>
      </svg>Price graph
    </button>
  </div>;
}

function storageKey(search: SearchState, fixed: boolean) {
  const query = flightQuery(search);
  const legs = query.legs.map(({ origin, destination, departDate }) => [
    origin.id, destination.id, ...(fixed ? [departDate] : [])
  ]);
  return 'flightdemo:price-watch:' + JSON.stringify([legs, query.cabin, query.travellers]);
}

export function TrackingSwitch({ preference, label, name }: { preference: string; label: string; name: string }) {
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(preference) === 'on';
    } catch {
      return false;
    }
  });
  const [error, setError] = useState(false);

  function toggle() {
    try {
      if (enabled) localStorage.removeItem(preference);
      else localStorage.setItem(preference, 'on');
      setEnabled(!enabled);
      setError(false);
    } catch {
      setError(true);
    }
  }

  return <div className="flight-tracking-choice">
    <button type="button" role="switch" aria-checked={enabled} aria-label={name} onClick={toggle}>
      {label}<span className="flight-tracking-switch" aria-hidden="true">
        <span className="flight-tracking-thumb">{enabled?<Check size={12}/>:<X size={12}/>}</span>
      </span>
    </button>
    {error && <small role="status">Could not save this preference.</small>}
  </div>;
}

export default function FlightPriceTools({ search, onOpen }: { search: SearchState; onOpen: (tool: PriceTool) => void }) {
  const [infoOpen, setInfoOpen] = useState(false);
  const infoId = useId();
  const format = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const departure = new Date(search.depart + 'T00:00:00Z');
  const roundTrip = search.tripType === 'round_trip';
  const returnDay = new Date(search.returnDate + 'T00:00:00Z');
  const sameMonth = departure.getUTCFullYear() === returnDay.getUTCFullYear()
    && departure.getUTCMonth() === returnDay.getUTCMonth();
  const startLabel = departure.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', timeZone: 'UTC'
  });
  const dateLabel = roundTrip
    ? sameMonth
      ? startLabel + ' – ' + returnDay.getUTCDate() + ', ' + returnDay.getUTCFullYear()
      : format.format(departure) + ' – ' + format.format(returnDay)
    : format.format(departure);
  const fixed = storageKey(search, true);
  const flexible = storageKey(search, false);

  return <section className="flight-price-tools" aria-label="Flight price tools">
    <div className="flight-tracking">
      <div className="flight-tracking-heading">
        <TrendingUp size={19} aria-hidden="true" />
        <h2>Track prices</h2>
        <button type="button" aria-label="About price tracking" aria-expanded={infoOpen} aria-controls={infoOpen ? infoId : undefined}
          onMouseDown={event => { if (infoOpen) event.stopPropagation(); }}
          onClick={() => setInfoOpen(!infoOpen)}><Info size={16} aria-hidden="true" /></button>
        <FilterPopover id={infoId} title="Price tracking" open={infoOpen} onClose={() => setInfoOpen(false)}>
          <p><strong>Selected dates.</strong> Save this route and the dates shown in your search.</p>
          <p><strong>Any dates.</strong> Save this route for flexible travel dates.</p>
          <p>FlightDemo saves these preferences in this browser. Email alerts are unavailable.</p>
        </FilterPopover>
      </div>
      <TrackingSwitch key={fixed} preference={fixed} label={dateLabel} name={'Track prices for ' + dateLabel} />
      <TrackingSwitch key={flexible} preference={flexible} label="Any dates" name="Track prices for any dates" />
    </div>
    <PriceToolButtons onOpen={onOpen}/>
  </section>;
}

