import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronDown, Minus, Plus, SlidersHorizontal } from 'lucide-react'
import FilterPopover from './FilterPopover'
import { money, type Filters, type FlightQuery, type FlightFacets, type Groups, type Offer, type TimeWindow } from '../services/api'

const labels = ['All filters', 'Stops', 'Airlines', 'Bags', 'Price', 'Times', 'Emissions', 'Connecting airports', 'Duration', 'Ticket transfers'] as const
type Section = typeof labels[number]
const sections = labels.slice(1)
const keys: Record<Exclude<Section, 'All filters'>, (keyof Filters)[]> = {
  Stops: ['maxStops'], Airlines: ['airlineCodes', 'allianceCodes'], Bags: ['minCarryOn','minCheckedBags'],
  Price: ['minPrice', 'maxPrice'], Times: ['timeWindows'], Emissions: ['lowerEmissionsOnly'],
  'Connecting airports': ['connectingAirportIds','minLayoverMinutes','maxLayoverMinutes'], Duration: ['maxDurationMinutes'], 'Ticket transfers': [],
}
const hours = (minutes: number) => Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm'
const time = (minutes: number) => [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':')

function RangePair({ label, lowerLabel, upperLabel, min, max, upperBound, onLower, onUpper, disabled }: {
  label: string; lowerLabel: string; upperLabel: string; min: number; max: number;
  upperBound: number; onLower: (value: number) => void; onUpper: (value: number) => void; disabled?: boolean;
}) {
  const start = 100 * min / upperBound;
  const end = 100 * max / upperBound;
  return <div className="flight-range-pair" role="group" aria-label={label} data-disabled={disabled || undefined}
    style={{'--range-start':start+'%', '--range-end':end+'%'} as CSSProperties}>
    <div className="flight-range-track" aria-hidden="true" />
    <input type="range" aria-label={lowerLabel} min={0} max={upperBound} value={min} disabled={disabled}
      onChange={event => onLower(Number(event.target.value))} />
    <input type="range" aria-label={upperLabel} min={0} max={upperBound} value={max} disabled={disabled}
      onChange={event => onUpper(Number(event.target.value))} />
  </div>;
}

export default function FlightFilterBar({ query, groups, offers, facets, apply }: {
  query: FlightQuery; groups?: Groups; offers: Offer[]; facets?: FlightFacets; apply: (filters: Filters) => void
}) {
  const [panel, setPanel] = useState<Section | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const [draft, setDraft] = useState<Filters>(query.filters)
  const [legIndex, setLegIndex] = useState(0)
  useLayoutEffect(() => {
    if (!panel) return
    const position = () => {
      const button = trigger.current
      const container = bar.current
      if (!button || !container) return
      const rect = button.getBoundingClientRect()
      const below = window.innerHeight - rect.bottom - 12
      const above = rect.top - 76
      const flip = below < 240 && above > below
      container.dataset.side = flip ? 'above' : 'below'
      container.style.setProperty('--filter-anchor-x', button.offsetLeft + 'px')
      container.style.setProperty('--filter-anchor-y', (button.offsetTop + (flip ? 0 : button.offsetHeight)) + 'px')
      container.style.setProperty('--filter-available', Math.max(140, flip ? above : below) + 'px')
    }
    position()
    const observer = new ResizeObserver(position)
    if (bar.current) observer.observe(bar.current)
    window.addEventListener('scroll', position, {passive:true})
    window.addEventListener('resize', position)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', position)
      window.removeEventListener('resize', position)
    }
  }, [panel])
  const group = (key: string) => groups?.groups.find(item => item.key === key)?.options ?? []
  const connectingIds = [
    ...new Set([...offers.flatMap(offer => offer.legs.flatMap(leg => leg.segments.slice(0, -1).map(segment => segment.destination.id))),
      ...(query.filters.connectingAirportIds ?? []), ...(draft.connectingAirportIds ?? [])]),
  ].sort()
  const airportOptions = new Map((facets?.connectingAirports ?? group('connectingAirportIds')).map(option => [option.code, option]))
  for (const code of connectingIds) if (!airportOptions.has(code)) airportOptions.set(code, {code,label:code})
  const airlineOptions = new Map((facets?.airlines ?? group('airlineCodes')).map(option => [option.code, option]))
  for (const code of draft.airlineCodes ?? []) if (!airlineOptions.has(code)) airlineOptions.set(code, {code,label:code})
  const change = <K extends keyof Filters>(key: K, value: Filters[K]) => setDraft(current => {
    const next = { ...current }
    if (value === undefined || (Array.isArray(value) && !value.length)) delete next[key]
    else next[key] = value
    return next
  })
  const toggle = (key: 'airlineCodes' | 'allianceCodes' | 'connectingAirportIds', code: string) => {
    const selected = draft[key] ?? []
    change(key, selected.includes(code) ? selected.filter(value => value !== code) : [...selected, code])
  }
  const close = () => setPanel(null)
  const clear = () => {
    if (!panel || panel === 'All filters') return setDraft({})
    const next = { ...draft }
    for (const key of keys[panel]) delete next[key]
    setDraft(next)
  }
  const options = (heading: string, key: 'airlineCodes' | 'allianceCodes' | 'connectingAirportIds', values: { code: string; label: string; logoUrl?: string }[]) =>
    <fieldset><legend>{heading}</legend>
      {values.length ? values.map(option => <div className="flight-filter-option" key={option.code}>
        <label className="flight-filter-choice">
          <input type="checkbox" checked={draft[key]?.includes(option.code) ?? false} onChange={() => toggle(key, option.code)} />
          {key==='airlineCodes' && option.logoUrl && <img src={option.logoUrl} key={option.logoUrl}
            width={18} height={18} alt="" style={{objectFit:'contain'}} onError={event=>{event.currentTarget.hidden=true}}/>}
          {option.label}
        </label>
        {key!=='allianceCodes' && <button type="button" aria-label={'Only ' + option.label} onClick={()=>change(key,[option.code])}>Only</button>}
      </div>) : <p className="flight-filter-note">No options for this search.</p>}
    </fieldset>

  const priceLimit = Math.max(100, Math.ceil(Math.max(0, ...offers.map(offer => offer.totalPrice.amountMinor / 100),
    (draft.maxPrice?.amountMinor ?? 0) / 100, (facets?.maxPrice?.amountMinor ?? 0) / 100) / 50) * 50)
  const durationLimit = Math.max(60, Math.ceil(Math.max(0, ...offers.flatMap(offer => offer.legs.map(leg => leg.durationMinutes)),
    draft.maxDurationMinutes ?? 0, facets?.maxDurationMinutes ?? 0) / 30) * 30)
  const timeControls = (event: TimeWindow['event']) => {
    const current = draft.timeWindows?.find(window => window.legIndex === legIndex && window.event === event)
    const minimum = current?.startMinute ?? 0
    const maximum = current?.endMinute ?? 1440
    const update = (startMinute: number, endMinute: number) => {
      const remaining = draft.timeWindows?.filter(window => window.legIndex !== legIndex || window.event !== event) ?? []
      if (startMinute > 0 || endMinute < 1440) remaining.push({ legIndex, event, startMinute, endMinute })
      change('timeWindows', remaining)
    }
    return <fieldset key={event}><legend>{event === 'departure' ? 'Departure' : 'Arrival'} · {minimum === 0 && maximum === 1440 ? 'Any time' : time(minimum) + ' to ' + (maximum === 1440 ? 'end of day' : time(maximum))}</legend>
      <RangePair label={event} lowerLabel={'Earliest ' + event} upperLabel={'Latest ' + event}
        min={minimum} max={maximum} upperBound={1440}
        onLower={value => update(Math.min(value, maximum - 1), maximum)}
        onUpper={value => update(minimum, Math.max(value, minimum + 1))} />
    </fieldset>
  }
  const invalidPriceRange = !!draft.minPrice && !!draft.maxPrice && draft.maxPrice.amountMinor < draft.minPrice.amountMinor
  const layoverLimit = Math.max(1, facets?.maxLayoverMinutes ?? 0, draft.maxLayoverMinutes ?? 0, draft.minLayoverMinutes ?? 0)
  const bagStepper = (key: 'minCarryOn' | 'minCheckedBags', label: string) => {
    const count = draft[key] ?? 0
    return <div className="flight-filter-stepper"><span>{label}</span>
      <button type="button" aria-label={'Remove ' + label.toLowerCase()} disabled={count===0} onClick={()=>change(key,count===1?undefined:count-1)}><Minus size={16} /></button>
      <output>{count}</output>
      <button type="button" aria-label={'Add ' + label.toLowerCase()} onClick={()=>change(key,count+1)}><Plus size={16} /></button>
    </div>
  }
  const render = (section: Exclude<Section, 'All filters'>) => {
    switch (section) {
      case 'Stops': return <fieldset><legend className="flight-sr-only">Stops</legend>
        {['Any number of stops', 'Nonstop only', '1 stop or fewer', '2 stops or fewer'].map((label, i) =>
          <label className="flight-filter-choice" key={label}><input type="radio" name="flight-stops" checked={(draft.maxStops ?? -1) === i - 1} onChange={() => change('maxStops', i ? i - 1 : undefined)} />{label}</label>)}</fieldset>
      case 'Airlines': return <>
        <button className="flight-filter-reset-options" type="button" disabled={!draft.airlineCodes?.length&&!draft.allianceCodes?.length} onClick={()=>setDraft(({airlineCodes,allianceCodes,...remaining})=>remaining)}>All airlines</button>
        {options('Alliances', 'allianceCodes', group('allianceCodes'))}
        {options('Airlines', 'airlineCodes', [...airlineOptions.values()])}
      </>
      case 'Bags': return <>{bagStepper('minCarryOn','Carry-on bag')}{bagStepper('minCheckedBags','Checked bag')}</>
      case 'Price': return <>
        <label>{draft.maxPrice ? 'Maximum ' + money(draft.maxPrice) : 'Any price'}
          <input aria-label="Maximum price" type="range" min={0} max={priceLimit} value={(draft.maxPrice?.amountMinor ?? priceLimit * 100) / 100}
            onChange={e => change('maxPrice', +e.target.value === priceLimit ? undefined : { currency: query.currency, amountMinor: +e.target.value * 100 })} />
        </label>
        {draft.minPrice && <p className="flight-filter-note">Minimum {money(draft.minPrice)}</p>}
        {invalidPriceRange && <p role="alert">Maximum price must be at least the minimum price.</p>}
      </>
      case 'Times': return <>
        {query.legs.length > 1 && <div className="flight-filter-leg-tabs" aria-label="Flight leg">
          {query.legs.map((leg, i) => <button key={i} type="button" aria-pressed={legIndex === i} onClick={() => setLegIndex(i)}>{i === 0 ? 'Outbound' : i === 1 && query.tripType === 'round_trip' ? 'Return' : 'Flight ' + (i + 1)}</button>)}
        </div>}
        <p className="flight-filter-note">{query.legs[legIndex]?.origin.id} to {query.legs[legIndex]?.destination.id} · local time</p>
        {timeControls('departure')}{timeControls('arrival')}
      </>
      case 'Emissions': return <>
        <fieldset><legend className="flight-sr-only">Emissions</legend>
          <label className="flight-filter-choice"><input type="radio" checked={!draft.lowerEmissionsOnly} onChange={() => change('lowerEmissionsOnly', undefined)}/>Any emissions</label>
          <label className="flight-filter-choice"><input type="radio" disabled={!facets?.hasEmissionsComparison} checked={!!draft.lowerEmissionsOnly} onChange={() => change('lowerEmissionsOnly', true)}/>Lower emissions only</label>
        </fieldset>
        {!facets?.hasEmissionsComparison && <p className="flight-filter-note">Emissions comparisons are unavailable for these fares.</p>}
      </>
      case 'Connecting airports': return <>
        <button className="flight-filter-reset-options" type="button" disabled={!draft.connectingAirportIds?.length} onClick={()=>change('connectingAirportIds',undefined)}>All connecting airports</button>
        <fieldset><legend>Layover duration</legend>
          <p className="flight-filter-note">{hours(draft.minLayoverMinutes ?? 0)} to {draft.maxLayoverMinutes === undefined ? 'any maximum' : hours(draft.maxLayoverMinutes)}</p>
          <RangePair label="Layover duration" lowerLabel="Minimum layover duration" upperLabel="Maximum layover duration"
            min={draft.minLayoverMinutes ?? 0} max={draft.maxLayoverMinutes ?? layoverLimit} upperBound={layoverLimit}
            disabled={!facets?.maxLayoverMinutes}
            onLower={value => change('minLayoverMinutes', Math.min(value, draft.maxLayoverMinutes ?? layoverLimit) || undefined)}
            onUpper={raw => {
              const value = Math.max(raw, draft.minLayoverMinutes ?? 0)
              change('maxLayoverMinutes', value === layoverLimit ? undefined : value)
            }} />
        </fieldset>
        {options('Airports', 'connectingAirportIds', [...airportOptions.values()])}
      </>
      case 'Duration': return <label>{draft.maxDurationMinutes ? 'Up to ' + hours(draft.maxDurationMinutes) : 'Any duration'}
        <input aria-label="Maximum flight duration" type="range" min={1} max={durationLimit} value={draft.maxDurationMinutes ?? durationLimit} onChange={e => change('maxDurationMinutes', +e.target.value === durationLimit ? undefined : +e.target.value)} />
      </label>
      case 'Ticket transfers': return <p className="flight-filter-note">Separate and self-transfer ticket filtering is unavailable.</p>
    }
  }
  const stacked = panel === 'Airlines' || panel === 'Connecting airports' || panel === 'All filters'
  const panelWidth = stacked ? 386 : panel === 'Times' ? 352 : 310
  const panelKeys = panel && panel !== 'All filters' ? keys[panel] : Object.keys(draft) as (keyof Filters)[]
  const canClear = panelKeys.some(key => draft[key] !== undefined)
  const changed = Object.keys({...query.filters,...draft}).some(key =>
    JSON.stringify(query.filters[key as keyof Filters]) !== JSON.stringify(draft[key as keyof Filters]))
  return <div ref={bar} className="flight-filter-bar" data-density={stacked ? "list" : "compact"} style={{'--filter-panel-width':panelWidth+'px'} as CSSProperties}>
    {labels.filter(label => label !== 'Ticket transfers').map(label => <button key={label} type="button" data-filtered={(label === 'All filters' ? Object.keys(query.filters) : keys[label]).some(key => query.filters[key as keyof Filters] !== undefined)} aria-haspopup="dialog" aria-expanded={panel === label} onMouseDown={event => event.stopPropagation()} onClick={event => {
      if (panel === label) return close()
      trigger.current = event.currentTarget
      setDraft(query.filters)
      setLegIndex(0)
      setPanel(label)
    }}>{label === 'All filters' && <SlidersHorizontal size={16} />}{label}{label !== 'All filters' && <ChevronDown className="flight-filter-caret" size={14} aria-hidden="true" />}</button>)}
    {panel && <FilterPopover title={panel === 'All filters' ? 'Filters' : panel} open onClose={close}>
      <div className="flight-filter-body">
        {(panel === 'All filters' ? sections : [panel]).map(section => <section key={section}>
          {panel === 'All filters' && <h3>{section}</h3>}{render(section as Exclude<Section, 'All filters'>)}
        </section>)}
      </div>
      <div className="flight-filter-actions">
        <button type="button" disabled={!canClear} onClick={clear}>{panel === 'All filters' ? 'Clear all' : 'Clear'}</button>
        <button type="button" disabled={invalidPriceRange || !changed} onClick={() => { apply(draft); close() }}>Apply filters</button>
      </div>
    </FilterPopover>}
  </div>
}
