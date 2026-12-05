import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { ArrowLeft, ArrowRightLeft, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, Info, MapPin, Minus, Plus, PlaneTakeoff, PlaneLanding, SlidersHorizontal, UsersRound, X } from 'lucide-react'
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
const filterNames = ['Stops','Price','Airlines','Times','Duration','Bags'] as const
type FilterName = typeof filterNames[number]
type ExploreDates = {month:string; depart:string; returnDate:string; durationNights:number}
const emptyDates:ExploreDates = {month:'',depart:'',returnDate:'',durationNights:7}
const monthLabel = (month:string) => new Date(month+'-15').toLocaleDateString('en',{month:'long',year:'numeric'})
const FLEX_MONTHS = ['2026-12','2027-01','2027-02','2027-03','2027-04','2027-05']
const durationLabel = (n:number) => n===2 ? 'Weekend' : n===7 ? '1 week' : n===14 ? '2 weeks' : n+' nights'
const travellerFields = [['adults','Adults'],['children','Children'],['infantsInSeat','Infants in seat'],['infantsOnLap','Infants on lap']] as const

const money=(value:number,currency:string)=>formatMoney({amountMinor:Math.round(value*100),currency})
type Card={destinationId:string;place:Place & {countryCode:string};imageUrl:string|null;minPrice:Money;departDate:string;returnDate:string;durationMinutes:number;stops:number}
type Detail={item:Card;flightOffers:Offer[];stays:StaySummary[];visitMonths:{month:number;lowC:number|null;highC:number|null}[]}
function display(c:Card):Destination{return {id:c.destinationId,city:c.place.name,country:c.place.countryCode,...c.place.location,dateRange:c.departDate+' – '+c.returnDate,price:c.minPrice.amountMinor/100,currency:c.minPrice.currency,stops:c.stops,duration:c.durationMinutes+' min',image:c.imageUrl??'',flights:[],hotels:[]}}

const WEEKDAYS = ['S','M','T','W','T','F','S']
const pad = (n:number)=>String(n).padStart(2,'0')
const isoOf = (y:number,m:number,d:number)=>`${y}-${pad(m+1)}-${pad(d)}`
const fmtTime = (min:number) => `${pad(Math.floor(min/60))}:${pad(min%60)}`
const fmtHours = (h:number) => h===24 ? '24:00' : `${pad(h)}:00`

function TimeSlider({ label, icon, from, to, onChange }: { label:string; icon:React.ReactNode; from:number; to:number; onChange:(from:number,to:number)=>void }) {
  const [hover, setHover] = useState<number|null>(null)
  const active = from>0 || to<24
  return (
    <div className="atlas-time-slider">
      <div className="atlas-time-slider-head">
        <span className="atlas-time-slider-label">{icon} {label}</span>
        <span className="atlas-time-slider-value">{active ? `${fmtHours(from)} – ${fmtHours(to)}` : 'At any time'}</span>
      </div>
      <div className="atlas-time-track" onMouseLeave={()=>setHover(null)}>
        <div className="atlas-time-fill" style={{left:`${from/24*100}%`, width:`${(to-from)/24*100}%`}} />
        <input type="range" min={0} max={24} value={from} aria-label={`${label} from`}
          onChange={e=>onChange(Math.min(Number(e.target.value),to-1),to)} />
        <input type="range" min={0} max={24} value={to} aria-label={`${label} to`}
          onChange={e=>onChange(from,Math.max(Number(e.target.value),from+1))} />
        {[0,1].map(i=>{
          const v=i===0?from:to
          return <button key={i} type="button" className="atlas-time-thumb" style={{left:`${v/24*100}%`}}
            onMouseEnter={()=>setHover(v)} onMouseLeave={()=>setHover(null)} tabIndex={-1}
            onFocus={()=>setHover(v)} onBlur={()=>setHover(null)}>
            {hover===v && <span className="atlas-time-tip">{fmtHours(v)}</span>}
          </button>
        })}
      </div>
    </div>
  )
}
function DateCalendar({ draft, onDraft }: { draft: ExploreDates; onDraft: (d:ExploreDates)=>void }) {
  const base = draft.depart ? new Date(draft.depart+'T12:00:00') : new Date('2026-12-05T12:00:00')
  const [monthOffset, setMonthOffset] = useState(0)
  const [hover, setHover] = useState('')
  const months = [0,1].map(off => {
    const d = new Date(base.getFullYear(), base.getMonth() + monthOffset + off, 1)
    return { year: d.getFullYear(), month: d.getMonth() }
  })
  const pick = (iso:string) => {
    if (!draft.depart || draft.returnDate || iso < draft.depart) onDraft({ ...draft, depart: iso, returnDate: '' })
    else onDraft({ ...draft, returnDate: iso })
  }
  const inRange = (iso:string) => draft.depart && draft.returnDate && iso > draft.depart && iso < draft.returnDate
  const isHoverRange = (iso:string) => draft.depart && !draft.returnDate && hover && iso > draft.depart && iso <= hover
  return (
    <div className="atlas-calendar">
      <div className="atlas-calendar-months">
        {months.map(({year,month}) => {
          const days = new Date(year, month+1, 0).getDate()
          const leading = new Date(year, month, 1).getDay()
          return (
            <div className="atlas-calendar-month" key={`${year}-${month}`}>
              <h4>{new Date(year, month, 1).toLocaleString('en-US',{month:'long'})} {year !== 2026 ? year : ''}</h4>
              <div className="atlas-calendar-weekdays">{WEEKDAYS.map((w,i)=><span key={i}>{w}</span>)}</div>
              <div className="atlas-calendar-grid">
                {Array.from({length: leading + days}, (_, i) => {
                  const day = i - leading + 1
                  if (day < 1) return <span key={i} />
                  const iso = isoOf(year, month, day)
                  const disabled = iso < '2026-12-05'
                  const isStart = iso === draft.depart
                  const isEnd = iso === draft.returnDate
                  return <button type="button" key={i} disabled={disabled}
                    className={`${isStart?'start ':''}${isEnd?'end ':''}${inRange(iso)||isHoverRange(iso)?'in-range ':''}`}
                    onMouseEnter={()=>setHover(iso)} onMouseLeave={()=>setHover('')}
                    onClick={()=>pick(iso)}>{day}</button>
                })}
              </div>
            </div>
          )
        })}
      </div>
      <div className="atlas-calendar-nav">
        <button type="button" aria-label="Previous months" onClick={()=>setMonthOffset(o=>o-1)}><ChevronLeft size={18}/></button>
        <button type="button" aria-label="Next months" onClick={()=>setMonthOffset(o=>o+1)}><ChevronRight size={18}/></button>
      </div>
    </div>
  )
}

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
  const browse=!selected
  const city=params.get('exploreDestination')??'',setCity=(v:string)=>change({exploreDestination:v})
  const f=search.filters
  const filters={stops:f.maxStops?.toString()??'',budget:f.maxPrice?String(f.maxPrice.amountMinor/100):'',maxHours:f.maxDurationMinutes?String(f.maxDurationMinutes/60):'',carryOn:f.minCarryOn??0,airline:f.airlineCodes?.join(',')??'',alliance:f.allianceCodes?.join(',')??''}
  const setFilters=(action:typeof emptyFilters|((p:typeof emptyFilters)=>typeof emptyFilters))=>{
    const v=typeof action==='function'?action(filters):action
    change({maxStops:v.stops,maxPrice:v.budget?String(Number(v.budget)*100):null,maxDurationMinutes:v.maxHours?String(Number(v.maxHours)*60):null,minCarryOn:v.carryOn?String(v.carryOn):null,airlineCodes:v.airline,allianceCodes:v.alliance})
  }
  const clearAllFilters=()=>change(Object.fromEntries(Object.keys(search.filters).map(k=>[k,null])))
  const fixed=params.get('mode')==='fixed'||params.get('mode')!=='flexible'&&params.has('depart')
  const dates:ExploreDates={month:params.get('month')??'',depart:fixed?search.depart:'',returnDate:fixed?search.returnDate:'',
    durationNights:Number(params.get('durationNights'))||7}
  const setDates=(d:ExploreDates)=>change({mode:d.depart?'fixed':'flexible',month:d.month,depart:d.depart,returnDate:d.returnDate,
    durationNights:!d.depart&&d.durationNights!==7?String(d.durationNights):null})
  const config=useApi<Groups>('/filters/explore')
  const choices=(key:string)=>config.data?.groups.find(g=>g.key===key)?.options.map(x=>({code:x.code,name:x.label,label:x.label}))??[]
  const airlines=choices('airlineCodes'),exploreAlliances=choices('allianceCodes')

  const [searchMenu,setSearchMenu] = useState<'cabin'|'travellers'|null>(null)
  const [mapCompact,setMapCompact] = useState(false)
  const searchHeading = useRef<HTMLDivElement>(null)
  const cabinTrigger = useRef<HTMLButtonElement>(null)
  const travellersTrigger = useRef<HTMLButtonElement>(null)
  const travellerCount = travellerFields.reduce((count,[key])=>count+search.travellers[key],0)
  function closeSearchMenu(restoreFocus = false) {
    if (restoreFocus) (searchMenu==='cabin' ? cabinTrigger : travellersTrigger).current?.focus()
    setSearchMenu(null)
  }
  useEffect(() => {
    if (!searchMenu) return
    const dismiss = (event:PointerEvent) => {
      if (event.target instanceof Node && !searchHeading.current?.contains(event.target)) setSearchMenu(null)
    }
    document.addEventListener('pointerdown',dismiss)
    return () => document.removeEventListener('pointerdown',dismiss)
  },[searchMenu])
  const [filterPanel,setFilterPanel] = useState<FilterName|'All filters'|null>(null)
  const [dateDraft,setDateDraft] = useState(emptyDates)
  const [datePanel,setDatePanel] = useState(false)
  const [dateMode,setDateMode] = useState<'flexible'|'specific'>('flexible')
  const [stayType,setStayType] = useState('all')
  const [insight,setInsight] = useState(false)
  const resultPane = useRef<HTMLElement>(null)
  const listScroll = useRef(0)
  const [highlighted,setHighlighted] = useState('')
  const [choosingAirlines,setChoosingAirlines] = useState(false)
  const [timeTab,setTimeTab] = useState<'outbound'|'return'>('outbound')
  const [times,setTimes] = useState({departFrom:0,departTo:24,arriveFrom:0,arriveTo:24})
  const timesActive = times.departFrom>0||times.departTo<24||times.arriveFrom>0||times.arriveTo<24
  const airlineFilterActive = !!(filters.airline || filters.alliance)
  const filterActive = [filters.stops,filters.budget,airlineFilterActive,timesActive,filters.maxHours,filters.carryOn]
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
  const filterScroll = useRef<HTMLDivElement>(null)
  const scrollFilters = (dir:number) => {
    filterScroll.current?.scrollBy({ left: dir * 220, behavior: 'smooth' })
  }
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
  const dateLabel=dates.depart ? new Date(dates.depart+'T12:00:00').toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'})+' – '+new Date(dates.returnDate+'T12:00:00').toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'}) :
    durationLabel(dates.durationNights)+'-trip in '+(monthValid?monthLabel(dates.month):'the next 6 months')
  const start=monthValid?dates.month+'-01':'2026-12-05'
  const end=monthValid?new Date(Date.UTC(Number(dates.month.slice(0,4)),Number(dates.month.slice(5)),0)).toISOString().slice(0,10):dayOffset(start,180)
  const query={origin:ref(search.origin),...(city?{destination:ref(city)}:{}),travellers:search.travellers,currency:search.currency,cabin,filters:search.filters,
    dates:fixed?{mode:'fixed',departDate:dates.depart,returnDate:dates.returnDate}:{mode:'flexible',startDate:start,endDate:end,durationNights:dates.durationNights},...((!selected||follow)&&bounds?{bounds}:{}),pageSize:50}
  const results=useApi<Page<Card>>(search.origin?'/explore/search':null,query)
  const detail=useApi<Detail>(selected?'/explore/destinations/'+encodeURIComponent(selected)+'/detail':null,query)
  const rows=useMemo(()=>(results.data?.items??[]).map(display),[results.data])
  const active=detail.data?display(detail.data.item):undefined
  const status=results.error||detail.error?'error':results.loading||detail.loading?'loading':'ready'
  useLayoutEffect(() => {
    if (!resultPane.current) return
    if (active) resultPane.current.scrollTop = 0
    else if (browse && !results.loading) resultPane.current.scrollTop = listScroll.current
  }, [active?.id,browse,results.loading])
  const choose = (id:string) => {
    if (!active) listScroll.current = resultPane.current?.scrollTop || 0
    select(id)
    setHighlighted('')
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
  return <div className={'atlas '+(browse?'atlas-browse ':'')+(mobileMap?'map-open ':'')+(mapCompact?'atlas-compact':'')}>
    <aside className="atlas-sidebar" aria-label="Explore">
      {!active && <section className="atlas-controls" aria-label="Explore search">
        <div className="atlas-search-heading" ref={searchHeading} onKeyDown={event=>{
          if (event.key==='Escape' && searchMenu) {
            event.stopPropagation()
            closeSearchMenu(true)
          }
        }} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))closeSearchMenu()}}>
          <h1 className="sr-only">Explore</h1>
          <span className="atlas-trip-type"><ArrowRightLeft size={16} aria-hidden="true"/> Round trip</span>
          <div className="atlas-travellers">
            <button type="button" className="atlas-cabin-trigger" ref={travellersTrigger}
              aria-expanded={searchMenu==='travellers'} aria-controls="explore-traveller-options"
              onClick={()=>setSearchMenu(searchMenu==='travellers'?null:'travellers')}>
              <UsersRound size={16} aria-hidden="true"/> {travellerCount} {travellerCount===1?'traveller':'travellers'} <ChevronDown size={14} aria-hidden="true"/>
            </button>
            {searchMenu==='travellers' && <div id="explore-traveller-options" className="atlas-traveller-options" role="group" aria-label="Travellers">
              {travellerFields.map(([key,label])=><label key={key}>{label}
                <input type="number" min={key==='adults'?1:0} max="9" value={search.travellers[key]} onChange={event=>change({[key]:event.target.value})}/>
              </label>)}
              <button type="button" className="atlas-back" onClick={()=>closeSearchMenu(true)}>Done</button>
            </div>}
          </div>
          <div className="atlas-cabin">
            <button type="button" className="atlas-cabin-trigger" ref={cabinTrigger} aria-expanded={searchMenu==='cabin'} aria-controls="explore-cabin-options"
              onKeyDown={event=>{if(event.key==='ArrowDown' && searchMenu!=='cabin'){event.preventDefault();setSearchMenu('cabin')}}}
              onClick={()=>setSearchMenu(searchMenu==='cabin'?null:'cabin')}>{cabinLabels[cabin]} <ChevronDown size={14} aria-hidden="true"/></button>
            {searchMenu==='cabin' && <div id="explore-cabin-options" className="atlas-cabin-options" role="group" aria-label="Seating class">
              {(Object.keys(cabinLabels) as Cabin[]).map(value=><button key={value} aria-pressed={cabin===value}
                onClick={()=>{setCabin(value);closeSearchMenu(true)}}><span>{cabin===value && <Check size={16}/>}</span>{cabinLabels[value]}</button>)}
            </div>}
          </div>
        </div>
        <div className="atlas-inputs">
          <div className="atlas-place-field">
            <Circle size={15} aria-hidden="true"/>
            <PlaceInput label="From" value={search.origin} onSelect={v=>change({origin:v})}/>
          </div>
          <div className="atlas-place-field">
            <MapPin size={16} aria-hidden="true"/>
            <PlaceInput label="Destination" value={city} onSelect={setCity}/>
          </div>
        </div>
        <button className="atlas-month" onClick={()=>{setDateDraft(dates);setDateMode(dates.depart?'specific':'flexible');setDatePanel(true)}}><CalendarDays size={17}/>{dateLabel}</button>
        <div className="atlas-filter-region" ref={filterRegion}>
          <div className="atlas-filters-wrap">
            <div className="atlas-filters" ref={filterScroll}>
              <button aria-expanded={filterPanel==='All filters'} aria-haspopup="dialog" onClick={e=>openFilters('All filters',e)}><SlidersHorizontal size={16}/> All filters{activeFilters>0 && <span> ({activeFilters})</span>}</button>
              {filterNames.map((name,index)=><button key={name} aria-haspopup="dialog"
                aria-expanded={filterPanel===name} data-active={!!filterActive[index]} onClick={e=>openFilters(name,e)}>{name} <span aria-hidden="true">&#9662;</span></button>)}
            </div>
            <button type="button" className="atlas-filter-scroll-btn" aria-label="Scroll filters right" onClick={()=>scrollFilters(1)}><ChevronRight size={18}/></button>
            <button type="button" className="atlas-filter-scroll-btn left" aria-label="Scroll filters left" onClick={()=>scrollFilters(-1)}><ChevronLeft size={18}/></button>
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
            {(filterPanel==='All filters'||filterPanel==='Times') && <section className="atlas-filter-section" aria-label="Times">
              {filterPanel==='All filters' && <h3>Times</h3>}
              <div className="atlas-time-tabs" role="tablist" aria-label="Trip direction">
                <button role="tab" aria-selected={timeTab==='outbound'} onClick={()=>setTimeTab('outbound')}>Outbound</button>
                <button role="tab" aria-selected={timeTab==='return'} onClick={()=>setTimeTab('return')}>Return</button>
              </div>
              {timeTab==='outbound' ? <>
                <TimeSlider label="Departure" icon={<PlaneTakeoff size={15} aria-hidden="true"/>} from={times.departFrom} to={times.departTo} onChange={(from,to)=>setTimes(t=>({...t,departFrom:from,departTo:to}))}/>
                <TimeSlider label="Arrival" icon={<PlaneLanding size={15} aria-hidden="true"/>} from={times.arriveFrom} to={times.arriveTo} onChange={(from,to)=>setTimes(t=>({...t,arriveFrom:from,arriveTo:to}))}/>
              </>:<>
                <TimeSlider label="Departure" icon={<PlaneTakeoff size={15} aria-hidden="true"/>} from={times.departFrom} to={times.departTo} onChange={(from,to)=>setTimes(t=>({...t,departFrom:from,departTo:to}))}/>
                <TimeSlider label="Arrival" icon={<PlaneLanding size={15} aria-hidden="true"/>} from={times.arriveFrom} to={times.arriveTo} onChange={(from,to)=>setTimes(t=>({...t,arriveFrom:from,arriveTo:to}))}/>
              </>}
              {timesActive && <button className="atlas-time-clear" onClick={()=>setTimes({departFrom:0,departTo:24,arriveFrom:0,arriveTo:24})}>Clear times</button>}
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
              <a className="atlas-filter-link" href="https://support.google.com/travel/answer/9074247?hl=en-GB" target="_blank" rel="noopener noreferrer">Learn more about bag selection</a>
            </section>}
          </div>
          {filterPanel==='Airlines' && <footer><button aria-label="Clear Airlines" disabled={!airlineFilterActive} onClick={clearAirlines}>Clear</button></footer>}
          {filterPanel==='All filters' && <footer><button disabled={!activeFilters} onClick={()=>{clearAllFilters();setChoosingAirlines(false)}}>Clear all</button></footer>}
        </div>}
        </div>
      </section>}
      <section className="atlas-list" ref={resultPane} tabIndex={0} aria-label="Destination results"
        onScroll={event=>{if(browse && rows.length)listScroll.current=event.currentTarget.scrollTop}}>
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
          <div className="atlas-cards">
            {rows.map(d=><button key={d.id} className="atlas-card" data-highlighted={highlighted===d.id}
              onMouseEnter={()=>setHighlighted(d.id)} onMouseLeave={()=>setHighlighted('')}
              onFocus={()=>setHighlighted(d.id)} onBlur={()=>setHighlighted('')}
              onClick={()=>choose(d.id)}>
              <span className="atlas-art" aria-hidden="true">
                <MapPin size={24}/>
                {d.image && <img key={d.image} src={d.image} alt="" onError={event=>{event.currentTarget.hidden=true}}/>}
              </span>
              <span className="atlas-card-summary">
                <span className="atlas-city"><b>{d.city}</b><small>{d.dateRange}</small></span>
                <span className="atlas-card-footer">
                  <small className="atlas-route">{d.stops===0?'Nonstop':d.stops===1?'1 stop':d.stops+' stops'} · {d.duration}</small>
                  <span className="atlas-fare"><strong>{money(d.price,d.currency)}</strong><small>round trip</small></span>
                </span>
              </span>
              <ChevronRight className="atlas-chevron" size={16} aria-hidden="true"/>
            </button>)}
          </div></>}
      </section>
    </aside>
    <section className="atlas-map" aria-label="Destination map">
      <ExploreMap browse={browse} mapCompact={mapCompact} onToggleMapSize={()=>setMapCompact(value=>!value)} items={rows}
        selected={selected} highlighted={highlighted} onHighlight={setHighlighted} onSelect={choose} originId={search.origin} onBounds={setBounds}/>
      {active && <label className="geo-follow"><input type="checkbox" checked={follow} onChange={e=>setFollow(e.target.checked)}/> Update list when map moves</label>}
    </section>
    <Modal open={datePanel} title="Travel dates" panelClassName="atlas-date-modal" onClose={()=>setDatePanel(false)} footer={<>
      <button className="atlas-text-reset" onClick={()=>setDateDraft(emptyDates)}>Reset</button>
      <button className="primary-btn"
      disabled={dateMode==='specific' && (!dateDraft.depart || !dateDraft.returnDate || dateDraft.returnDate<dateDraft.depart)}
      onClick={()=>{setDates(dateMode==='flexible'?{...dateDraft,depart:'',returnDate:''}:{...dateDraft,month:''});setDatePanel(false)}}>Done</button>
    </>}>
      <div className="atlas-date-tabs" role="tablist" aria-label="Date mode">
        <button role="tab" aria-selected={dateMode==='specific'} onClick={()=>setDateMode('specific')}>Specific dates</button>
        <button role="tab" aria-selected={dateMode==='flexible'} onClick={()=>setDateMode('flexible')}>Flexible dates</button>
      </div>
      {dateMode==='flexible' ? <>
        <p className="atlas-date-summary"><CalendarDays size={16}/> {dateDraft.depart ? dateDraft.depart+' – '+dateDraft.returnDate : durationLabel(dateDraft.durationNights)+'-trip in '+(dateDraft.month?monthLabel(dateDraft.month):'the next 6 months')}</p>
        <div className="atlas-flex-section">
          <h3>When</h3>
          <div className="atlas-flex-options">
            {['',...FLEX_MONTHS].map(m=><button key={m||'any'} aria-pressed={dateDraft.month===m} className={dateDraft.month===m?'active':''} onClick={()=>setDateDraft({...dateDraft,month:m})}>{m?monthLabel(m):'Next 6 months'}</button>)}
          </div>
        </div>
        <div className="atlas-flex-section">
          <h3>How long</h3>
          <div className="atlas-flex-options">
            {[2,7,14].map(n=><button key={n} aria-pressed={dateDraft.durationNights===n} className={dateDraft.durationNights===n?'active':''} onClick={()=>setDateDraft({...dateDraft,durationNights:n})}>{durationLabel(n)}</button>)}
          </div>
        </div>
      </>:<>
        <div className="atlas-specific-dates">
          <label><CalendarDays size={16}/> <span>Departure</span><input type="text" readOnly value={dateDraft.depart?new Date(dateDraft.depart+'T12:00:00').toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'}):''} placeholder="Select date"/></label>
          <label><CalendarDays size={16}/> <span>Return</span><input type="text" readOnly value={dateDraft.returnDate?new Date(dateDraft.returnDate+'T12:00:00').toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'}):''} placeholder="Select date"/></label>
        </div>
        <DateCalendar draft={dateDraft} onDraft={setDateDraft}/>
      </>}
    </Modal>
    <Modal open={info} title="About these results" onClose={()=>setInfo(false)}><p>These sample fares are for round trips from {search.origin}. Price and stop filters apply to both the list and the map. With map updates enabled, moving or zooming the map changes which destinations appear.</p></Modal>
    <button className="atlas-mobile" onClick={()=>setMobileMap(!mobileMap)}>{mobileMap?'Show destinations':'Show map'}</button></div>
}
