import { useEffect, useState } from 'react';
import { MapPin, Plane } from 'lucide-react';
import { useApi, type Place } from '../services/api';
export default function PlaceInput({
  label,
  value,
  onSelect,
  kind
}: {
  label: string;
  value: string;
  kind?: 'city' | 'airport';
  onSelect: (id: string) => void;
}) {
  const [draft, setDraft] = useState(value),
    [open, setOpen] = useState(false),
    [index, setIndex] = useState(-1);
  useEffect(() => {
    if (!open) setDraft(value);
  }, [open, value]);
  const result = useApi<{
    items: Place[];
  }>(open ? '/places?q=' + encodeURIComponent(draft) : null);
  const items = (result.data?.items ?? []).filter(p => !kind || p.kind === kind);
  function pick(p: Place) {
    onSelect(p.id);
    setDraft(p.id);
    setOpen(false);
  }
  return <div className="field-wrap" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setOpen(false);
      if (draft !== value) onSelect('');
    }
  }}>
    <input placeholder={label} aria-label={label} value={draft} autoComplete="off" onFocus={() => setOpen(true)} onChange={e => {
      setDraft(e.target.value);
      onSelect('');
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
    {open && <div className="suggestions place-suggestions" role="listbox" aria-label={label + ' places'}>
      {items.map((p, i) => (
        <button role="option" aria-selected={index === i} key={p.kind + p.id} onMouseDown={e => e.preventDefault()} onClick={() => pick(p)}>
          <span className="place-suggestion-icon">{p.kind === 'airport' ? <Plane size={18}/> : <MapPin size={18}/>}</span>
          <span className="place-suggestion-text"><b>{p.name}</b>{p.kind === 'airport' && <small>{p.airportCode ?? p.id} · airport</small>}</span>
        </button>
      ))}
      {result.error && <span role="alert">{result.error.message}</span>}
    </div>}
  </div>;
}
