import { FlightLocale } from './FlightPreferences';
import FlightClimateImpact from './FlightClimateImpact';
import { useContext, useEffect, useId, useState } from 'react';
import { Armchair, ChevronDown, Clock3, Globe2, Luggage, Plug, TriangleAlert, Tv, Wifi } from 'lucide-react';
import { money, request, type Groups, type Leg, type Money, type Offer, type Place, type Segment } from '../services/api';

type Carrier = Groups['groups'][number]['options'][number];
type Props = {
  leg: Leg;
  carriers: Carrier[];
  price: Money;
  roundTrip: boolean;
  returning: boolean;
  fare?: Pick<Offer, 'id' | 'carryOnIncluded' | 'checkedBagsIncluded' | 'separateTickets'>;
  lowest?: boolean;
  expanded: boolean;
  onToggle: () => void;
  onPick: () => void;
};

const cabinLabels: Record<string, string> = { economy: 'Economy', premium_economy: 'Premium economy', business: 'Business', first: 'First' };
const amenities = {
  usb_power: { label: 'In-seat USB outlet', Icon: Plug },
  wifi_free: { label: 'Free Wi-Fi', Icon: Wifi },
  wifi_paid: { label: 'Wi-Fi for a fee', Icon: Wifi },
  streaming: { label: 'Stream media to your device', Icon: Tv },
};

export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours && hours + ' hr', remainder && remainder + ' min'].filter(Boolean).join(' ') || '0 min';
}

function localTime(value: string, locale:string) {
  return new Intl.DateTimeFormat(locale, {hour:'numeric',minute:'2-digit',timeZone:'UTC'}).format(new Date(value.slice(0,19)+'Z'));
}

export function LocalTime({ value, since }: {value: string; since?: string}) {
  const locale = useContext(FlightLocale);
  const days = since ? (Date.parse(value.slice(0, 10)) - Date.parse(since.slice(0, 10))) / 86400000 : 0;
  return <><time dateTime={value}>{localTime(value, locale)}</time>{days !== 0 && <sup aria-label={Math.abs(days) + (Math.abs(days) === 1 ? ' day ' : ' days ') + (days > 0 ? 'later' : 'earlier')}>{days > 0 ? '+' : ''}{days}</sup>}</>;
}

const minutesBetween = (end: string, start: string) => Math.round((Date.parse(end) - Date.parse(start)) / 60000);
const emissionLabel = (kg: number) => Math.round(kg).toLocaleString('en-US') + ' kg CO2e';

export function FlightLegDetails({ leg, carrierName }: {leg: Leg; carrierName: (code: string) => string}) {
  const [places, setPlaces] = useState<Record<string, string>>({});
  useEffect(() => {
    const controller = new AbortController();
    const ids = [...new Set(leg.segments.flatMap(s => [s.origin.id, s.destination.id]))];
    for (const id of ids) {
      void request<{items: Place[]}>('/places?q=' + encodeURIComponent(id), undefined, controller.signal)
        .then(({items}) => {
          const place = items.find(item => item.kind === 'airport' && item.id === id);
          if (place && !controller.signal.aborted) setPlaces(prev => ({...prev, [id]: place.name}));
        }).catch(() => { /* Airport codes remain available if the catalog lookup fails. */ });
    }
    return () => controller.abort();
  }, [leg.id, leg.segments]);
  const airport = (id: string) => places[id] && places[id] !== id ? places[id] + ' (' + id + ')' : id;
  const meta = (s: Segment) => [
    carrierName(s.marketingAirlineCode),
    s.cabin && (cabinLabels[s.cabin] ?? s.cabin),
    s.aircraft,
    s.flightNumber,
  ].filter(Boolean).join(' · ');
  return <ol className="flight-leg-segments" aria-label="Flight segments">
    {leg.segments.map((s, index) => {
      const next = leg.segments[index + 1];
      const connection = next ? minutesBetween(next.departAt, s.arriveAt) : 0;
      const flightTime = minutesBetween(s.arriveAt, s.departAt);
      const features = (s.amenityCodes ?? []).flatMap(code => {
        const feature = amenities[code as keyof typeof amenities];
        return feature ? [{...feature, code}] : [];
      });
      return <li key={s.id}>
        <div className="flight-segment-detail">
          <div className="flight-segment-itinerary">
            <div className="flight-segment-timeline">
              <div className="flight-segment-point"><LocalTime value={s.departAt}/> <span>·</span> {airport(s.origin.id)}</div>
              {flightTime >= 0 && <div className="flight-segment-duration">Travel time: {duration(flightTime)}</div>}
              <div className="flight-segment-point"><LocalTime value={s.arriveAt} since={s.departAt}/> <span>·</span> {airport(s.destination.id)}</div>
            </div>
            <div className="flight-segment-meta">{meta(s)}</div>
            {s.operatingAirlineCode && s.operatingAirlineCode !== s.marketingAirlineCode &&
              <div className="flight-segment-meta">Operated by {carrierName(s.operatingAirlineCode)}</div>}
          </div>
          <ul className="flight-segment-features" aria-label="Flight features">
            {s.legroomCm != null && <li><Armchair size={16} aria-hidden="true"/> Legroom ({Math.round(s.legroomCm / 2.54)} in)</li>}
            {features.map(({code, label, Icon}) => <li key={code}><Icon size={16} aria-hidden="true"/> {label}</li>)}
            {s.emissionsKg != null && <li><Globe2 size={16} aria-hidden="true"/> Emissions estimate: {emissionLabel(s.emissionsKg)}</li>}
          </ul>
        </div>
        {next && <p className="flight-segment-layover"><Clock3 size={16} aria-hidden="true"/>
          {next.origin.id === s.destination.id
            ? <>{connection >= 0 && duration(connection) + ' '}layover at {airport(s.destination.id)}</>
            : <>{connection >= 0 && duration(connection) + ' '}connection · Change airports from {airport(s.destination.id)} to {airport(next.origin.id)}</>}
        </p>}
      </li>;
    })}
  </ol>;
}

export default function FlightResultCard({leg, carriers, price, roundTrip, returning, fare, lowest, expanded, onToggle, onPick}: Props) {
  const panel = useId();
  const first = leg.segments[0], last = leg.segments[leg.segments.length - 1];
  const airlineCodes = [...new Set(leg.segments.map(s => s.marketingAirlineCode))];
  const carrier = carriers.find(c => c.code === first.marketingAirlineCode);
  const carrierName = (code: string) => carriers.find(c => c.code === code)?.label ?? code;
  const connections = leg.segments.slice(0, -1).map((s, i) => {
    const minutes = minutesBetween(leg.segments[i + 1].departAt, s.arriveAt);
    return (minutes >= 0 ? duration(minutes) + ' ' : '') + s.destination.id;
  });
  const hasBags = fare?.carryOnIncluded != null || fare?.checkedBagsIncluded != null;
  const locale = useContext(FlightLocale);
  const date = new Intl.DateTimeFormat(locale, {weekday:"short",month:"short",day:"numeric",timeZone:"UTC"}).format(new Date(first.departAt.slice(0, 10) + 'T00:00:00Z'));

  return <article className="flight-offer flight-result-row" data-offer-id={fare?.id} aria-label={first.flightNumber}>
    <div className="flight-result-main" data-expanded={expanded}>
      <span className="flight-carrier-code" aria-hidden="true">
        {carrier?.logoUrl && <img key={carrier.logoUrl} src={carrier.logoUrl} alt="" width={32} height={32}
          onError={event => {event.currentTarget.hidden = true;}}/>}
        <span>{first.marketingAirlineCode}</span>
      </span>
      {expanded ? <strong className="flight-result-heading">{returning ? 'Return' : 'Departure'} · {date}</strong> : <>
        <span className="flight-result-schedule"><strong><LocalTime value={first.departAt}/> – <LocalTime value={last.arriveAt} since={first.departAt}/></strong>
          <small>{fare?.separateTickets && 'Separate tickets · '}{airlineCodes.map(carrierName).join(', ')}</small>
        </span>
        <span className="flight-result-route">{duration(leg.durationMinutes)}<small>{first.origin.id}–{last.destination.id}</small></span>
        <span className="flight-result-stops">{leg.stops === 0 ? 'Nonstop' : leg.stops + (leg.stops === 1 ? ' stop' : ' stops')}
          {fare?.separateTickets && <TriangleAlert size={14} aria-label="Separate tickets"/>}
          {connections.length > 0 && <small>{connections.join(", ")}</small>}
        </span>
      </>}
      <div className="flight-result-emissions"><FlightClimateImpact leg={leg}/></div>
      <span className="flight-result-price" data-lowest={lowest || undefined}>
        {hasBags && <span className="flight-result-bags">
          {fare?.carryOnIncluded != null && <span aria-label={fare.carryOnIncluded + ' carry-on bags included'}>{fare.carryOnIncluded}<Luggage size={13} aria-hidden="true"/></span>}
          {fare?.checkedBagsIncluded != null && <span aria-label={fare.checkedBagsIncluded + ' checked bags included'}>{fare.checkedBagsIncluded}<Luggage size={15} aria-hidden="true"/></span>}
        </span>}
        <strong>{money(price)}</strong><small>{roundTrip ? 'round trip' : 'one way'}</small></span>
      <button type="button" className="flight-result-select" aria-label={'Select flight ' + first.flightNumber} onClick={onPick}/>
      <button type="button" className="flight-result-disclosure" aria-label="Flight details" aria-expanded={expanded} aria-controls={expanded ? panel : undefined} onClick={onToggle}><ChevronDown size={20} aria-hidden="true"/></button>
    </div>
    {expanded && <div className="flight-result-expanded" id={panel}>
      <FlightLegDetails key={leg.id} leg={leg} carrierName={carrierName}/>
      <div className="flight-result-pick"><button type="button" className="flight-primary" onClick={onPick}>Select flight</button></div>
    </div>}
  </article>;
}
