import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Filters,FlightQuery,Groups,TimeWindow } from '../services/api';
const events = ['departure','arrival'] as const;
const asTime = (n:number|undefined) => n == null || n === 1440 ? '' : [Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');
const minutes = (s:string) => {const [h,m]=s.split(':').map(Number);return h*60+m;};

export type FlightFilterSection = 'Bags' | 'Price' | 'Times' | 'Connecting airports' | 'Duration';

export default function AdvancedFlightFilters({query,groups,apply,summary,section}:{query:FlightQuery;groups:Groups|undefined;apply:(f:Filters)=>void;summary?:ReactNode;section?:FlightFilterSection}) {
  const hide = (name: FlightFilterSection) => !!section && section !== name;
  const f=query.filters;
  const [open, setOpen] = useState(false);
  return <details name={section || summary ? 'flight-filters' : undefined} onToggle={event => setOpen(event.currentTarget.open)}><summary>{summary ?? section ?? "More flight filters"}{section && <ChevronDown className="flight-filter-chevron" size={13} aria-hidden="true" />}</summary>{open && <form onSubmit={event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const value=(key:string)=>String(data.get(key) ?? '').trim();
    const next:Filters={...f};
    for(const k of ['minPrice','maxPrice'] as const) {
      if(value(k)) next[k]={amountMinor:Math.round(Number(value(k))*100),currency:query.currency}; else delete next[k];
    }
    for(const k of ['maxStops','maxDurationMinutes','minCarryOn'] as const) {
      if(value(k)) next[k]=Number(value(k));else delete next[k];
    }
    const alliances=data.getAll('alliances').map(String);
    if(alliances.length) next.allianceCodes=alliances;else delete next.allianceCodes;
    const airports=value('connections').toUpperCase().split(/[\s,]+/).filter(Boolean);
    if(airports.length) next.connectingAirportIds=airports;else delete next.connectingAirportIds;
    const windows:TimeWindow[]=[];
    query.legs.forEach((_,legIndex)=>events.forEach(event=>{
      const prefix=legIndex+'-'+event, from=value(prefix+'-from'),to=value(prefix+'-to');
      if(from || to) windows.push({legIndex,event,startMinute:from?minutes(from):0,endMinute:to?minutes(to):1440});
    }));
    if(windows.length) next.timeWindows=windows;else delete next.timeWindows;
    apply(next);
  }}>
    <label hidden={!!section}>Stops <select name="maxStops" defaultValue={f.maxStops ?? ''}><option value="">Any</option>{[0,1,2].map(n=><option key={n} value={n}>{n} or fewer</option>)}</select></label>
    <label hidden={hide("Price")}>Minimum total fare <input type="number" name="minPrice" step=".01" min="0" defaultValue={f.minPrice && f.minPrice.amountMinor/100}/></label>
    <label hidden={hide("Price")}>Maximum total fare <input type="number" name="maxPrice" step=".01" min="0" defaultValue={f.maxPrice && f.maxPrice.amountMinor/100}/></label>
    <label hidden={hide("Duration")}>Maximum minutes per flight <input type="number" name="maxDurationMinutes" min="1" defaultValue={f.maxDurationMinutes}/></label>
    <label hidden={hide("Bags")}>Minimum carry-on bags <input type="number" name="minCarryOn" min="0" defaultValue={f.minCarryOn}/></label>
    <label hidden={hide("Connecting airports")}>Connecting airports (codes) <input name="connections" defaultValue={f.connectingAirportIds?.join(', ')}/></label>
    <fieldset hidden={!!section}><legend>Alliances</legend>{groups?.groups.find(g=>g.key==='allianceCodes')?.options.map(a=><label key={a.code}><input type="checkbox" name="alliances" defaultChecked={f.allianceCodes?.includes(a.code)} value={a.code}/>{a.label}</label>)}</fieldset>
    {query.legs.map((l,i)=><fieldset key={i} hidden={hide("Times")}><legend>Flight {i+1} · {l.origin.id} → {l.destination.id} (local time)</legend>
      {events.map(event=>{const w=f.timeWindows?.find(x=>x.legIndex===i && x.event===event);
        return <div key={event}>{(['from','to'] as const).map(k=><label key={k}>Flight {i+1} {event} {k}<input type="time" name={i+'-'+event+'-'+k} defaultValue={asTime(k==='from'?w?.startMinute:w?.endMinute)}/></label>)}</div>;
      })}</fieldset>)}
    <button>Apply flight filters</button>
  </form>}</details>;
}
