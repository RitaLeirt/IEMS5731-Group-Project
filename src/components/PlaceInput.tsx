import { useEffect, useId, useRef, useState } from 'react';
import { MapPin, Plane, X } from 'lucide-react';
import { useApi, type Place } from '../services/api';
export default function PlaceInput({
  label,
  value,
  onSelect,
  kind,
  explore = false,
  clearable = false,
  displayName = false
}: {
  label: string;
  value: string;
  kind?: 'city' | 'airport';
  displayName?: boolean;
  clearable?: boolean;
  explore?: boolean;
  onSelect: (id: string) => void;
}) {
  const inputRef=useRef<HTMLInputElement>(null);
  const listId = useId();
  const [draft, setDraft] = useState(value),
    [open, setOpen] = useState(false),
    [index, setIndex] = useState(-1);
  useEffect(() => {
    if (!open) setDraft(value);
  }, [open, value]);
  const result = useApi<{
    items: Place[];
  }>(open || (displayName && value) ? '/places?q=' + encodeURIComponent(open ? draft : value) : null);
  const matches = (result.data?.items ?? []).filter(p => !kind || p.kind === kind);
  const cityIds = new Set(displayName ? matches.filter(place => place.kind === 'city').map(place => place.id) : []);
  const isChild = (place: Place) => place.kind === 'airport' && !!place.cityId && cityIds.has(place.cityId);
  const items = matches.filter(place => !isChild(place)).flatMap(place => place.kind === 'city' && displayName
    ? [place, ...matches.filter(airport => airport.kind === 'airport' && airport.cityId === place.id)]
    : [place]);
  const resolvedName = displayName && !open ? items.find(place => place.id === value)?.name : undefined;
  useEffect(() => {
    if (open && index >= 0) document.getElementById(listId + '-' + index)?.scrollIntoView({block:'nearest'})
  }, [index, listId, open]);
  function pick(p: Place) {
    onSelect(p.id);
    setDraft(p.id);
    setOpen(false);
  }
  return <div className="field-wrap" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setOpen(false);
      if (!displayName && draft !== value) onSelect('');
    }
  }}>
    <input ref={inputRef} placeholder={label} aria-label={label} role={displayName ? "combobox" : undefined} aria-expanded={displayName ? open : undefined} aria-controls={displayName && open ? listId : undefined} aria-autocomplete={displayName ? "list" : undefined} aria-activedescendant={displayName && open && index >= 0 && items[index] ? listId + "-" + index : undefined} value={resolvedName ?? draft} autoComplete="off" onFocus={event => { if (displayName && resolvedName) { setDraft(resolvedName); event.target.select(); } setIndex(-1); setOpen(true); }} onChange={e => {
      setDraft(e.target.value);
      if (!displayName) onSelect('');
      setIndex(-1);
      setOpen(true);
    }} onKeyDown={e => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setIndex(i => Math.min(i + 1, items.length - 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setIndex(i => Math.max(0, i - 1));
      }
      if (e.key === 'Enter' && items[index >= 0 ? index : 0]) {
        e.preventDefault();
        pick(items[index >= 0 ? index : 0]);
      }
    }} />
    {clearable && (resolvedName || draft) && <button type="button" className="rr-clear" aria-label="Clear destination" onMouseDown={e=>e.preventDefault()} onClick={()=>{inputRef.current?.focus();setDraft('');setIndex(-1);setOpen(true)}}><X size={15}/></button>}
    {open && <div id={listId} className={displayName ? "suggestions flight-place-options" : explore ? "suggestions place-suggestions" : "suggestions"} role="listbox" aria-label={label + ' places'}>
      {items.map((place, i) => <button id={listId + '-' + i} role="option" data-child={isChild(place)} aria-selected={index === i} key={place.kind + place.id}
        onMouseDown={e => e.preventDefault()} onClick={() => pick(place)}>
        {displayName ? <>{place.kind === 'airport' ? <Plane size={17} /> : <MapPin size={17} />}
          <span>{place.name}<small>{place.kind === 'airport' ? 'Airport · ' + (place.airportCode ?? place.id) : 'City'}</small></span></> : explore ? <><span className="place-suggestion-icon">{place.kind==='airport'?<Plane size={18}/>:<MapPin size={18}/>}</span><span className="place-suggestion-text"><b>{place.name}</b><small>{place.airportCode ?? place.id}</small></span></> : place.name + ' (' + place.id + ')'}
      </button>)}
      {displayName && !items.length && !result.error && <p role="status">{result.loading ? 'Finding places…' : 'No matching cities or airports.'}</p>}
      {result.error && <span role="alert">{result.error.message}</span>}
    </div>}
  </div>;
}
