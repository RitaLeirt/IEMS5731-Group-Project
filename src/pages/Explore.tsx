import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowLeft, Info, ChevronRight, CalendarDays, Check, ChevronDown, Minus, Plus, SlidersHorizontal, X } from 'lucide-react'
import type { Cabin, Destination } from '../types'
import ExploreMap, {type ViewBounds} from '../components/ExploreMap'
import Modal from '../components/Modal'
import {Link,useSearchParams} from 'react-router-dom'
import {cabinLabels} from '../services/journey'
import {money as formatMoney,useApi,dayOffset,type Groups,type Offer,type Page,type Place,type Money} from '../services/api'
import {paramsFor,readSearch,ref} from '../services/searchState'
import type {StaySummary} from '../services/stays'
import PlaceInput from '../components/PlaceInput'
import './explore.css'

const emptyFilters = {stops:'',budget:'',airline:'',maxHours:'',carryOn:0,alliance:''}
const filterNames = ['Stops','Price','Airlines','Duration','Bags'] as const
type FilterName = typeof filterNames[number]
type ExploreDates = {month:string; depart:string; returnDate:string}
const emptyDates:ExploreDates = {month:'',depart:'',returnDate:''}

const money=(value:number,currency:string)=>formatMoney({amountMinor:Math.round(value*100),currency})
type Card={destinationId:string;place:Place & {countryCode:string};imageUrl:string|null;minPrice:Money;departDate:string;returnDate:string;durationMinutes:number;stops:number}
type Detail={item:Card;flightOffers:Offer[];stays:StaySummary[];visitMonths:{month:number;lowC:number|null;highC:number|null}[]}
function display(c:Card):Destination{return {id:c.destinationId,city:c.place.name,country:c.place.countryCode,...c.place.location,dateRange:c.departDate+' – '+c.returnDate,price:c.minPrice.amountMinor/100,currency:c.minPrice.currency,stops:c.stops,duration:c.durationMinutes+' min',image:c.imageUrl??'',flights:[],hotels:[]}}

export default function Explore() {
  const [params,setParams]=useSearchParams()
  const search=readSearch(params),cabin=search.cabin
  function change(values:Record<string,string|null>,keep=false){
    const p=new URLSearchParams(params)
    if(!keep)p.delete('selected')
    for(const [k,v] of Object.entries(values)){if(v===null||v==='')p.delete(k);else p.set(k,v)}
    setParams(p,{replace:!keep})
  }
  const setCabin=(v:Cabin)=>change({cabin:v})
  const selected=params.get('selected')??'',select=(id:string)=>change({selected:id},true)
  const city=params.get('exploreDestination')??'',setCity=(v:string)=>change({exploreDestination:v})
  const f=search.filters
  const filters={stops:f.maxStops?.toString()??'',budget:f.maxPrice?String(f.maxPrice.amountMinor/100):'',maxHours:f.maxDurationMinutes?String(f.maxDurationMinutes/60):'',carryOn:f.minCarryOn??0,airline:f.airlineCodes?.join(',')??'',alliance:f.allianceCodes?.join(',')??''}
  const setFilters=(action:typeof emptyFilters|((p:typeof emptyFilters)=>typeof emptyFilters))=>{
    const v=typeof action==='function'?action(filters):action
    change({maxStops:v.stops,maxPrice:v.budget?String(Number(v.budget)*100):null,maxDurationMinutes:v.maxHours?String(Number(v.maxHours)*60):null,minCarryOn:v.carryOn?String(v.carryOn):null,airlineCodes:v.airline,allianceCodes:v.alliance})
  }
  const clearAllFilters=()=>change(Object.fromEntries(Object.keys(search.filters).map(k=>[k,null])))
  const fixed=params.get('mode')==='fixed'||params.get('mode')!=='flexible'&&params.has('depart')
  const dates={month:params.get('month')??'',depart:fixed?search.depart:'',returnDate:fixed?search.returnDate:''}
  const setDates=(d:ExploreDates)=>change({mode:d.depart?'fixed':'flexible',month:d.month,depart:d.depart,returnDate:d.returnDate})
  const config=useApi<Groups>('/filters/explore')
  const choices=(key:string)=>config.data?.groups.find(g=>g.key===key)?.options.map(x=>({code:x.code,name:x.label,label:x.label}))??[]
  const airlines=choices('airlineCodes'),exploreAlliances=choices('allianceCodes')

  const [cabinOpen,setCabinOpen] = useState(false)
  const [mapCompact,setMapCompact] = useState(false)
  const cabinMenu = useRef<HTMLDivElement>(null)
  const cabinTrigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!cabinOpen) return
    const dismiss = (event:PointerEvent) => {
      if (event.target instanceof Node && !cabinMenu.current?.contains(event.target)) setCabinOpen(false)
    }
    document.addEventListener('pointerdown',dismiss)
    return () => document.removeEventListener('pointerdown',dismiss)
  },[cabinOpen])
  const [filterPanel,setFilterPanel] = useState<FilterName|'All filters'|null>(null)
  const [dateDraft,setDateDraft] = useState(emptyDates)
  const [datePanel,setDatePanel] = useState(false)
  const [dateMode,setDateMode] = useState<'flexible'|'specific'>('flexible')
  const [stayType,setStayType] = useState('all')
  const [insight,setInsight] = useState(false)
  const resultPane = useRef<HTMLElement>(null)
  const listScroll = useRef(0)
  const [choosingAirlines,setChoosingAirlines] = useState(false)
  const airlineFilterActive = !!(filters.airline || filters.alliance)
  const filterActive = [filters.stops,filters.budget,airlineFilterActive,filters.maxHours,filters.carryOn]
  const activeFilters = filterActive.filter(Boolean).length + ['minPrice','connectingAirportIds','timeWindows'].filter(k=>params.has(k)).length
  const clearAirlines = () => {setFilters(current=>({...current,airline:'',alliance:''}));setChoosingAirlines(false)}
  const toggleAirlineFilter = (key:'airline'|'alliance',code:string,checked:boolean) => {
    setFilters(current=>{
      const selected=current[key].split(',').filter(Boolean)
      const value=checked?[...selected,code]:selected.filter(item=>item!==code)
      return {...current,[key]:value.join(',')}
    })
    setChoosingAirlines(false)
  }
  const filterRegion = useRef<HTMLDivElement>(null)
  const filterTrigger = useRef<HTMLButtonElement|null>(null)
  const filterClose = useRef<HTMLButtonElement>(null)
  const [panelHeight,setPanelHeight] = useState(440)
  const closeFilters = (restoreFocus = false) => {
    setFilterPanel(null)
    if(restoreFocus) filterTrigger.current?.focus()
  }
  const openFilters = (panel:FilterName|'All filters',event:MouseEvent<HTMLButtonElement>) => {
    filterTrigger.current = event.currentTarget
    setFilterPanel(current=>current===panel?null:panel)
  }
  useLayoutEffect(()=>{
    if(!filterPanel) return
    const size=()=>setPanelHeight(Math.max(160,window.innerHeight-(filterRegion.current?.getBoundingClientRect().bottom??0)-14))
    size()
    filterClose.current?.focus()
    const outside=(event:PointerEvent)=>{
      if(event.target instanceof Node && !filterRegion.current?.contains(event.target)) closeFilters()
    }
    const keyboard=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();closeFilters(true)}
    }
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',keyboard)
    window.addEventListener('resize',size)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('keydown',keyboard)
      window.removeEventListener('resize',size)
    }
  },[filterPanel])
  const [mobileMap,setMobileMap]=useState(false)
  const [bounds,setBounds]=useState<ViewBounds|null>(null),[follow,setFollow]=useState(true),[info,setInfo]=useState(false)
  const monthValid=/^\d{4}-(0[1-9]|1[012])$/.test(dates.month)
  const start=monthValid?dates.month+'-01':'2026-12-05'
  const end=monthValid?new Date(Date.UTC(Number(dates.month.slice(0,4)),Number(dates.month.slice(5)),0)).toISOString().slice(0,10):dayOffset(start,180)
  const query={origin:ref(search.origin),...(city?{destination:ref(city)}:{}),travellers:search.travellers,currency:search.currency,cabin,filters:search.filters,
    dates:fixed?{mode:'fixed',departDate:dates.depart,returnDate:dates.returnDate}:{mode:'flexible',startDate:start,endDate:end,durationNights:7},...(follow&&bounds?{bounds}:{}),pageSize:50}
  const results=useApi<Page<Card>>(search.origin?'/explore/search':null,query)
  const detail=useApi<Detail>(selected?'/explore/destinations/'+encodeURIComponent(selected)+'/detail':null,query)
  const items=(results.data?.items??[]).map(display),rows=items,active=detail.data?display(detail.data.item):undefined
  const status=results.error||detail.error?'error':results.loading||detail.loading?'loading':'ready'
  useLayoutEffect(() => {
    if (resultPane.current) resultPane.current.scrollTop = active ? 0 : listScroll.current
  }, [active?.id])
  const choose = (id:string) => {
    if (!active) listScroll.current = resultPane.current?.scrollTop || 0
    select(id)
    setInsight(false)
    setStayType('all')
    setMobileMap(false)
  }
  const flightPreview=(detail.data?.flightOffers??[]).map(o=>({id:o.id,airlineCode:o.legs[0].segments[0].marketingAirlineCode,durationMinutes:o.legs[0].durationMinutes,stops:o.legs[0].stops,price:o.totalPrice.amountMinor/100,currency:o.totalPrice.currency}))
  const card=detail.data?.item
  const flightQuery=card?paramsFor({...search,destination:card.place.id,depart:card.departDate,returnDate:card.returnDate,tripType:'round_trip'}):undefined
  const stayParams=new URLSearchParams(flightQuery);if(card){stayParams.set('cityId',card.place.id);stayParams.set('city',card.place.name)}
  const stayQuery='?'+stayParams
  const stays=(detail.data?.stays??[]).filter(r=>stayType==='all'||r.kind===stayType).map(r=>({...r,route:r.kind==='hotel'?'/hotels/':'/vacation-rentals/'}))
  return <div className={'atlas '+(mobileMap?'map-open ':'')+(mapCompact?'atlas-compact':'')}>
    <aside className="atlas-sidebar" aria-label="Explore">
      {!active && <section className="atlas-controls" aria-label="Explore search">
        <div className="atlas-search-heading"><h1 className="sr-only">Explore</h1><span>Round trip</span>
          <div className="atlas-cabin" ref={cabinMenu} onKeyDown={event=>{
            if(event.key==='Escape' && cabinOpen){event.stopPropagation();setCabinOpen(false);cabinTrigger.current?.focus()}
            if(event.key==='ArrowDown' && !cabinOpen){event.preventDefault();setCabinOpen(true)}
          }} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setCabinOpen(false)}}>
            <button className="atlas-cabin-trigger" ref={cabinTrigger} aria-expanded={cabinOpen} aria-controls="explore-cabin-options"
              onClick={()=>setCabinOpen(!cabinOpen)}>{cabinLabels[cabin]} <ChevronDown size={15}/></button>
            {cabinOpen && <div id="explore-cabin-options" className="atlas-cabin-options" role="group" aria-label="Seating class">
              {(Object.keys(cabinLabels) as Cabin[]).map(value=><button key={value} aria-pressed={cabin===value}
                onClick={()=>{setCabin(value);setCabinOpen(false);cabinTrigger.current?.focus()}}><span>{cabin===value && <Check size={16}/>}</span>{cabinLabels[value]}</button>)}
            </div>}
          </div>
        </div>
        <div className="atlas-inputs">
          <PlaceInput label="From" value={search.origin} onSelect={v=>change({origin:v})}/>
          <PlaceInput label="City or country" value={city} onSelect={setCity}/>
          {([['adults','Adults'],['children','Children'],['infantsInSeat','Infants in seat'],['infantsOnLap','Infants on lap']] as const).map(([key,label])=><label key={key}>{label} <input type="number" min={key==='adults'?1:0} max="9" value={search.travellers[key]} onChange={e=>change({[key]:e.target.value})}/></label>)}
        </div>
        <button className="atlas-month" onClick={()=>{setDateDraft(dates);setDateMode(dates.depart?'specific':'flexible');setDatePanel(true)}}><CalendarDays size={17}/>{dates.depart ? dates.depart+' to '+dates.returnDate : dates.month || 'Flexible dates'}</button>
        <div className="atlas-filter-region" ref={filterRegion}><div className="atlas-filters">
          <button aria-expanded={filterPanel==='All filters'} aria-haspopup="dialog" onClick={e=>openFilters('All filters',e)}><SlidersHorizontal size={16}/> All filters{activeFilters>0 && <span> ({activeFilters})</span>}</button>
          {filterNames.map((name,index)=><button key={name} aria-haspopup="dialog"
            aria-expanded={filterPanel===name} data-active={!!filterActive[index]} onClick={e=>openFilters(name,e)}>{name} <span aria-hidden="true">&#9662;</span></button>)}
        </div>
        {filterPanel && <div role="dialog" aria-labelledby="explore-filter-title" className={filterPanel==='Airlines'?'atlas-filter-panel atlas-airline-panel':'atlas-filter-panel'} style={{maxHeight:panelHeight}}>
          <header><h2 id="explore-filter-title">{filterPanel==='All filters'?'Filters':filterPanel}</h2><button ref={filterClose} onClick={()=>closeFilters(true)} aria-label="Close filters"><X size={19}/></button></header>
          <div className="atlas-filter-scroll" key={filterPanel} tabIndex={0}>
            {(filterPanel==='All filters'||filterPanel==='Stops') && <section className="atlas-filter-section" aria-label="Stops">
              {filterPanel==='All filters' && <h3>Stops</h3>}
              <fieldset className="atlas-stop-options">
                <legend className="sr-only">Stops</legend>
                {['Any number of stops','Nonstop only','1 stop or fewer','2 stops or fewer'].map((label,i)=><label key={label}>
                  <input type="radio" name="explore-stops" checked={filters.stops===(i?String(i-1):'')} onChange={()=>setFilters({...filters,stops:i?String(i-1):''})}/> {label}
                </label>)}
              </fieldset>
            </section>}
            {(filterPanel==='All filters'||filterPanel==='Price') && <section className="atlas-filter-section" aria-label="Price">
              {filterPanel==='All filters' && <h3>Price</h3>}
              <label className="atlas-duration">Maximum fare in {search.currency}: {filters.budget?money(Number(filters.budget),search.currency):'Any fare'}
                <input type="range" aria-label="Maximum fare" min={100} max={4000} step={25} value={filters.budget||4000} onChange={e=>setFilters({...filters,budget:e.target.value==='4000'?'':e.target.value})}/>
              </label>
            </section>}
            {(filterPanel==='All filters'||filterPanel==='Airlines') && <section className="atlas-filter-section" aria-label="Airlines">
              {filterPanel==='All filters' && <h3>Airlines</h3>}
              <div className="atlas-airline-all"><span>Select all airlines</span><button type="button" role="switch" aria-label="Select all airlines" aria-checked={!airlineFilterActive&&!choosingAirlines} onClick={()=>{if(airlineFilterActive||choosingAirlines)clearAirlines();else setChoosingAirlines(true)}}><i aria-hidden="true" /></button></div>
              <fieldset className="atlas-stop-options"><legend>Alliances</legend>
                {exploreAlliances.map(a=><label key={a.code}><input type="checkbox" checked={filters.alliance.split(',').includes(a.code)}
                  onChange={e=>toggleAirlineFilter('alliance',a.code,e.target.checked)}/> {a.label}</label>)}
              </fieldset>
              <fieldset className="atlas-stop-options"><legend>Airlines</legend>
                {airlines.map(a=><label key={a.code}><input type="checkbox" checked={filters.airline.split(',').includes(a.code)}
                  onChange={e=>toggleAirlineFilter('airline',a.code,e.target.checked)}/> {a.name}</label>)}
              </fieldset>
            </section>}
            {(filterPanel==='All filters'||filterPanel==='Duration') && <section className="atlas-filter-section" aria-label="Duration">
              {filterPanel==='All filters' && <h3>Duration</h3>}
              <label className="atlas-duration">Maximum flight time: {filters.maxHours?filters.maxHours+' hours':'Any'}
                <input type="range" aria-label="Maximum flight time" min={2} max={24} value={filters.maxHours||24} onChange={e=>setFilters({...filters,maxHours:e.target.value==='24'?'':e.target.value})}/>
              </label>
            </section>}
            {(filterPanel==='All filters'||filterPanel==='Bags') && <section className="atlas-filter-section" aria-label="Bags">
              {filterPanel==='All filters' && <h3>Bags</h3>}
              <div className="atlas-bag-control"><span>Carry-on bag</span>
                <button aria-label="Remove carry-on bag" disabled={!filters.carryOn} onClick={()=>setFilters({...filters,carryOn:0})}><Minus size={16}/></button>
                <output aria-label="Carry-on bag count">{filters.carryOn}</output>
                <button aria-label="Add carry-on bag" disabled={filters.carryOn===1} onClick={()=>setFilters({...filters,carryOn:1})}><Plus size={16}/></button>
              </div>
            </section>}
          </div>
          {filterPanel==='Airlines' && <footer><button aria-label="Clear Airlines" disabled={!airlineFilterActive} onClick={clearAirlines}>Clear</button></footer>}
          {filterPanel==='All filters' && <footer><button disabled={!activeFilters} onClick={()=>{clearAllFilters();setChoosingAirlines(false)}}>Clear all</button></footer>}
        </div>}
        </div>
      </section>}
      <section className="atlas-list" ref={resultPane} tabIndex={0} aria-label="Destination results">
      {status==='loading'?<p role="status">Finding destinations…</p>:status==='error'?<p role="alert">{(detail.error??results.error)?.message} {selected&&<button onClick={()=>select('')}>All destinations</button>} <button onClick={()=>{results.retry();detail.retry()}}>Retry</button></p>:active?
        <article className="atlas-detail"><button className="atlas-back" onClick={()=>select('')}><ArrowLeft size={15}/> All destinations</button>
          <div className="atlas-destination-heading">{active.image&&<img className="atlas-destination-image" src={active.image} alt=""/>}
            <span className="atlas-airport">{active.id.toUpperCase()}</span>
            <h2>{active.city}</h2><p>{active.country}</p>
            <div className="atlas-dates"><CalendarDays size={15}/> {active.dateRange}</div>
          </div>
          <section className="atlas-detail-card">
            <div className="atlas-section-heading"><h3>Flights from {search.origin}</h3><button className="atlas-back" aria-label="About flight results" onClick={()=>setInfo(true)}><Info size={17}/></button></div>
            <button className="atlas-insight" aria-expanded={insight} onClick={()=>setInsight(!insight)}><span>Sample fare comparison</span><ChevronRight size={16}/></button>
            {insight && <p className="atlas-insight-copy">Displayed offers start at {money(active.price,active.currency)}. Prices are simulated for this itinerary.</p>}
            {flightPreview.map(f=><Link className="atlas-row atlas-offer-link" key={f.id} target="_blank" rel="noopener"
              to={'/flights/results?'+flightQuery+'&quote='+encodeURIComponent(f.id)}>
              <span><b>{airlines.find(a=>a.code===f.airlineCode)?.name||f.airlineCode}</b><small>{f.stops?f.stops+' stop':'Nonstop'} &middot; {Math.floor(f.durationMinutes/60)}h {f.durationMinutes%60}m</small></span>
              <b>{money(f.price,f.currency)}</b>
            </Link>)}
            <Link className="primary-btn" target="_blank" rel="noopener" to={'/flights/results?'+flightQuery}>View flights <ChevronRight size={16}/></Link>
          </section>
          <section className="atlas-detail-card">
            <div className="atlas-section-heading"><h3>Stays</h3><span>{active.dateRange}</span></div>
            <fieldset className="atlas-stay-type"><legend>Accommodation type</legend>
              {[['all','All stays'],['hotel','Hotels'],['rental','Vacation rentals']].map(([value,label])=><label key={value}>
                <input type="radio" name="explore-stay-type" value={value} checked={stayType===value} onChange={()=>setStayType(value)}/>{label}
              </label>)}
            </fieldset>
            {stays.map(stay=><Link className="atlas-row atlas-stay-preview" key={stay.route+stay.id}
              to={stay.route+stay.id+stayQuery+'&view=property'} target="_blank" rel="noopener">
              {stay.coverImageUrl&&<img src={stay.coverImageUrl} alt=""/>}<span><b>{stay.name}</b><small>{stay.rating} / 5</small></span>
              <strong>{formatMoney(stay.nightlyPrice)}</strong>
            </Link>)}
            {!stays.length&&<p>No sample properties for this destination.</p>}
            <div className="stay-links">{stayType!=='rental' && <Link target="_blank" rel="noopener" to={'/hotels'+stayQuery}>View hotels</Link>}{stayType!=='hotel' && <Link target="_blank" rel="noopener" to={'/vacation-rentals'+stayQuery}>View rentals</Link>}</div>
          </section>{!!detail.data?.visitMonths.length&&<section className="atlas-detail-card"><h3>When to visit</h3>{detail.data.visitMonths.map(m=><p key={m.month}>{m.month} · {m.lowC??"—"}–{m.highC??"—"} °C</p>)}</section>}</article>:
        <><div className="atlas-count"><h2>Destinations</h2><button className="atlas-back" onClick={()=>setInfo(true)}><Info size={15}/> About these results</button><small>{rows.length} found</small></div>
          {!rows.length && <p>No matching destinations. <button onClick={clearAllFilters}>Clear filters</button></p>}
          <div className="atlas-cards">{rows.map(d=><button key={d.id} className="atlas-card" onClick={()=>choose(d.id)}><span className="atlas-art">{d.image&&<img src={d.image} alt=""/>}<span>{d.id.toUpperCase()}</span></span>
            <span className="atlas-city"><b>{d.city}</b><small>{d.dateRange}</small><small className="atlas-route">{d.stops?d.stops+' stop':'Nonstop'} · {d.duration}</small></span><span className="atlas-fare"><strong>{money(d.price,d.currency)}</strong><small>round trip</small></span><ChevronRight className="atlas-chevron" size={16}/></button>)}</div></>}
      </section>
    </aside>
    <section className="atlas-map" aria-label="Destination map">
      <ExploreMap mapCompact={mapCompact} onToggleMapSize={()=>setMapCompact(value=>!value)} items={items} selected={selected} onSelect={choose} originId={search.origin} onBounds={setBounds}/>
      <label className="geo-follow"><input type="checkbox" checked={follow} onChange={e=>setFollow(e.target.checked)}/> Update list when map moves</label>
    </section>
    <Modal open={datePanel} title="Travel dates" onClose={()=>setDatePanel(false)} footer={<button className="primary-btn"
      disabled={dateMode==='specific' && (!dateDraft.depart || !dateDraft.returnDate || dateDraft.returnDate<dateDraft.depart)}
      onClick={()=>{setDates(dateMode==='flexible'?{...emptyDates,month:dateDraft.month}:{...dateDraft,month:''});setDatePanel(false)}}>Done</button>}>
      <div className="atlas-date-tabs"><button aria-pressed={dateMode==='specific'} onClick={()=>setDateMode('specific')}>Specific dates</button><button aria-pressed={dateMode==='flexible'} onClick={()=>setDateMode('flexible')}>Flexible dates</button></div>
      {dateMode==='flexible' ? <label className="atlas-duration">Departure month
        <select value={dateDraft.month} onChange={e=>setDateDraft({...dateDraft,month:e.target.value})}><option value="">Any available month</option>{['2026-12','2027-01','2027-02','2027-03','2027-05'].map(m=><option key={m} value={m}>{new Date(m+'-15').toLocaleDateString('en',{month:'long',year:'numeric'})}</option>)}</select>
      </label>:<div className="atlas-specific-dates"><label>Departure <input type="date" value={dateDraft.depart} onChange={e=>setDateDraft({...dateDraft,depart:e.target.value})}/></label><label>Return <input type="date" min={dateDraft.depart} value={dateDraft.returnDate} onChange={e=>setDateDraft({...dateDraft,returnDate:e.target.value})}/></label></div>}
    </Modal>
    <Modal open={info} title="About these results" onClose={()=>setInfo(false)}><p>These sample fares are for round trips from {search.origin}. Price and stop filters apply to both the list and the map. With map updates enabled, moving or zooming the map changes which destinations appear.</p></Modal>
    <button className="atlas-mobile" onClick={()=>setMobileMap(!mobileMap)}>{mobileMap?'Show destinations':'Show map'}</button></div>
}
