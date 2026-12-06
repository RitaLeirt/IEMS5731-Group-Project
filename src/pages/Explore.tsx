import {googleTravelLinks} from '../services/travelLinks';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type RefObject } from 'react'
import { ArrowLeft, ArrowRightLeft, Banknote, BedDouble, ChevronLeft, CircleHelp, Globe, Plane, PlaneTakeoff, PlaneLanding, CalendarDays, ChartNoAxesColumn, Check, ChevronDown, ChevronRight, ChevronUp, Circle, House, Info, MapPin, Minus, Plus, SlidersHorizontal, Star, UsersRound, X } from 'lucide-react'
import type { Cabin, Destination } from '../types'
import ExploreMap, {type MapDestination,type ViewBounds} from '../components/ExploreMap'
import {Link,useSearchParams} from 'react-router-dom'
import {cabinLabels} from '../services/journey'
import {money as formatMoney,useApi,dayOffset,type Groups,type Offer,type Page,type Place,type Money} from '../services/api'
import {defaults,paramsFor,readSearch,ref} from '../services/searchState'
import type {StaySummary} from '../services/stays'
import PlaceInput from '../components/PlaceInput'
import './explore.css'

const emptyFilters = {stops:'',budget:'',airline:'',maxHours:'',carryOn:0,alliance:''}
const featuredDestinations=new Set(['hong-kong','tokyo','seoul','osaka','taipei'])
const initialDestinationCount=12
const filterNames = ['Stops','Price','Airlines','Times','Duration','Bags'] as const
type FilterName = typeof filterNames[number]
type ExploreDates = {month:string; depart:string; returnDate:string; durationNights:number}
const emptyDates:ExploreDates = {month:'',depart:'',returnDate:'',durationNights:7}
const monthLabel = (month:string) => new Date(month+'-15').toLocaleDateString('en',{month:'long',year:'numeric'})
const FLEX_MONTHS = ['2026-12','2027-01','2027-02','2027-03','2027-04','2027-05']
const durationLabel = (n:number) => n===2 ? 'Weekend' : n===7 ? '1 week' : n===14 ? '2 weeks' : n+' nights'
const travellerFields = [['adults','Adults',''],['children','Children','Aged 2-11'],['infantsInSeat','Infants','In seat'],['infantsOnLap','Infants','On lap']] as const

const money=(value:number,currency:string)=>formatMoney({amountMinor:Math.round(value*100),currency})
const flightPreviewMoney=(value:Money)=>formatMoney(value).replace(/^US\$/, '$')
type Card={destinationId:string;place:Place & {countryCode:string};imageUrl:string|null;minPrice:Money;departDate:string;returnDate:string;durationMinutes:number;stops:number}
type ExploreResults=Page<Card> & {mapItems?:MapDestination[]}
type VisitMonth={month:number;lowC:number|null;highC:number|null;popularity:number|null}
type ExploreCarrier={code:string;name:string;logoUrl:string|null}
type StayPhoto = {url:string;sourceUrl:string;author:string;licenseUrl:string;licenseName:string}
type ExploreStay = StaySummary & {previewPhoto?:StayPhoto|null}
type DestinationFaq={id:string;categoryCode:string;question:string;answer:string;isSimulated:true;source?:{label:string;url:string}}
type Detail={item:Card;flightOffers:Offer[];carriers?:ExploreCarrier[];stays:ExploreStay[];stayTotals?:Record<StaySummary['kind'],number>;visitMonths:VisitMonth[];faqs:DestinationFaq[]}
const googleFlightHelp='https://support.google.com/travel/answer/7664728?ref_topic=2475360&hl=en-US'
const googleStaysHelp='https://support.google.com/travel/answer/6276008?hl=en'
const googleCurrencyHelp='https://www.google.com/googlefinance/disclaimer?hl=en-US&gl=US'

function display(c:Card):Destination{return {id:c.destinationId,city:c.place.name,country:c.place.countryCode,...c.place.location,dateRange:c.departDate+' – '+c.returnDate,price:c.minPrice.amountMinor/100,currency:c.minPrice.currency,stops:c.stops,duration:c.durationMinutes+' min',image:c.imageUrl??'',flights:[],hotels:[]}}

const destinationDate = new Intl.DateTimeFormat('en-US', {
  weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
})
const stayDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
})
const stayDateWithoutYear = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', timeZone: 'UTC',
})
function stayDateRange(checkIn:string,checkOut:string) {
  const start = checkIn.slice(0,4) === checkOut.slice(0,4) ? stayDateWithoutYear : stayDate
  return `${start.format(new Date(checkIn))} – ${stayDate.format(new Date(checkOut))}`
}
const stayTypes = [
  { value: 'hotel', label: 'Hotels', Icon: BedDouble },
  { value: 'rental', label: 'Vacation rentals', Icon: House },
] as const

const stayCountFormat = new Intl.NumberFormat('en-US')
const stayScoreFormat = new Intl.NumberFormat('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 1})
const compactReviewCount = new Intl.NumberFormat('en-US', {notation: 'compact', maximumFractionDigits: 1})

function StayRating({rating,reviewCount}:{rating:number;reviewCount:number|null}) {
  return <small className="atlas-stay-rating">
    <span aria-label={rating+' out of 5'}>{stayScoreFormat.format(rating)}</span>
    <span className="atlas-stay-stars" aria-hidden="true">
      {[0,1,2,3,4].map(index=>{
        const fill=Math.min(1,Math.max(0,rating-index))
        return <span className="atlas-stay-star" key={index}>
          <Star size={12}/>
          <Star size={12} style={{clipPath:`inset(0 ${(1-fill)*100}% 0 0)`}}/>
        </span>
      })}
    </span>
    {reviewCount!=null && <span aria-label={stayCountFormat.format(reviewCount)+' reviews'}>
      ({compactReviewCount.format(reviewCount)})
    </span>}
  </small>
}

function ResultsInfoTrigger({label,panelId,open,buttonRef,onToggle}:{
  label:string;panelId:string;open:boolean;buttonRef:RefObject<HTMLButtonElement>;onToggle:()=>void
}) {
  return <div className="atlas-results-info-anchor">
    <button type="button" className="atlas-results-info-trigger" ref={buttonRef} aria-label={label}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open?panelId:undefined} onClick={onToggle}>
      <Info size={16} aria-hidden="true"/>
    </button>
    {!open && <div className="atlas-results-info-tooltip" role="tooltip">About these results</div>}
  </div>
}

function StayResultsHeading({dateLabel,stays}:{dateLabel?:string;stays:ExploreStay[]}) {
  const [open,setOpen] = useState(false)
  const heading = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (!open || !heading.current || !trigger.current) return
    const anchor = heading.current
    const button = trigger.current
    const pane = anchor.closest<HTMLElement>('.atlas-list')
    if (!pane) return
    const appHeader = document.querySelector('.app-header')

    const scrollsWithinPane = () => pane.scrollHeight > pane.clientHeight &&
      ['auto','scroll'].includes(getComputedStyle(pane).overflowY)
    pane.scrollTop = 0
    if (!scrollsWithinPane()) window.scrollTo({top:0,behavior:'instant'})
    const fit = () => {
      const visibleBottom = Math.min(pane.getBoundingClientRect().bottom,window.innerHeight)
      const overflow = button.getBoundingClientRect().bottom - visibleBottom + 8
      if (overflow > 0) {
        if (scrollsWithinPane()) pane.scrollTop += overflow
        else window.scrollBy({top:overflow,behavior:'instant'})
      }
      const visibleTop = Math.max(appHeader?.getBoundingClientRect().bottom ?? 0,pane.getBoundingClientRect().top)
      anchor.style.setProperty('--stay-info-height', `${Math.max(0,anchor.getBoundingClientRect().top - visibleTop - 22)}px`)
    }
    fit()
    closeButton.current?.focus({preventScroll:true})
    const observer = new ResizeObserver(fit)
    observer.observe(pane)
    return () => observer.disconnect()
  }, [open])

  useEffect(() => {
    if (!open) return
    const dismissOutside = (event:PointerEvent) => {
      const target = event.target as Node
      if (!panel.current?.contains(target) && !trigger.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('pointerdown',dismissOutside)
    return () => document.removeEventListener('pointerdown',dismissOutside)
  }, [open])

  const close = () => {
    setOpen(false)
    trigger.current?.focus({preventScroll:true})
  }

  return <div className="atlas-stay-heading-block" onKeyDown={event=>{
    if (open && event.key==='Escape') {
      event.stopPropagation()
      close()
    }
  }}>
    <div className="atlas-stay-heading" ref={heading}>
      <h3 id="atlas-stay-heading">Stays</h3>
      <ResultsInfoTrigger label="About these results" panelId="atlas-stay-info" open={open}
        buttonRef={trigger} onToggle={()=>setOpen(!open)}/>
      {open && <div id="atlas-stay-info" className="atlas-stay-info" ref={panel} role="dialog" aria-label="About these results">
        <button type="button" ref={closeButton} className="atlas-stay-info-close" aria-label="Close stay information" onClick={close}>
          <X size={16} aria-hidden="true"/>
        </button>
        <div className="atlas-stay-info-copy">
          <p>The Stays preview shows sample hotels and vacation rentals for your selected destination and travel dates. Switch between the two types to see what is available in this demo.</p>
          <p>Prices are shown per night in your selected currency. Open a property to see details for the full stay. <a href={googleStaysHelp} target="_blank" rel="noopener noreferrer">Learn more</a></p>
          <p>Ratings and review counts come from the demo dataset. Some properties may have limited review information.</p>
          <p>Use the link below the preview to browse the full list of properties for the selected accommodation type.</p>
          {stays.some(stay=>stay.previewPhoto) && <div className="atlas-stay-photo-credits">
            <strong>Photo credits</strong>
            <ul>{stays.map(stay=>stay.previewPhoto && <li key={stay.id}>
              <a href={stay.previewPhoto.sourceUrl} target="_blank" rel="noopener noreferrer">{stay.name}</a>
              {' · '}{stay.previewPhoto.author}{' · '}
              <a href={stay.previewPhoto.licenseUrl} target="_blank" rel="noopener noreferrer">{stay.previewPhoto.licenseName}</a>
            </li>)}</ul>
          </div>}
        </div>
      </div>}
    </div>
    {dateLabel && <p className="atlas-stay-dates">{dateLabel}</p>}
  </div>
}

function FlightResultsHeading({origin}:{origin:string}) {
  const [open,setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (!open) return
    panel.current?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
    closeButton.current?.focus({preventScroll:true})
  }, [open])

  useEffect(() => {
    if (!open) return
    const dismissOutside = (event:PointerEvent) => {
      if (event.target instanceof Node && !panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown',dismissOutside)
    return () => document.removeEventListener('pointerdown',dismissOutside)
  }, [open])

  const close = () => {
    setOpen(false)
    trigger.current?.focus({preventScroll:true})
  }

  return <div className="atlas-section-heading">
    <h3 id="atlas-flight-heading">Flights from {origin}</h3>
    <ResultsInfoTrigger label="About flight results" panelId="atlas-flight-info" open={open}
      buttonRef={trigger} onToggle={()=>setOpen(!open)}/>
    {open && <div id="atlas-flight-info" className="atlas-flight-info" ref={panel} role="dialog" aria-label="About these results"
      onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();close()}}}>
      <button type="button" ref={closeButton} className="atlas-flight-info-close" aria-label="Close flight information" onClick={close}>
        <X size={16} aria-hidden="true"/>
      </button>
      <div className="atlas-flight-info-copy">
        <p>Sample round-trip fares are shown from lowest to highest. The preview shows the outbound flight duration, number of stops, and airports.{' '}
          <a href={googleFlightHelp} target="_blank" rel="noopener noreferrer">Learn more</a>
        </p>
      </div>
    </div>}
  </div>
}

const visitLabel=(month:number,style:'short'|'long')=>new Date(Date.UTC(2027,month-1,15)).toLocaleDateString('en',{month:style,timeZone:'UTC'})

function visitMonthRanges(months:number[]) {
  const ranges:{start:number;end:number}[]=[]
  for (const month of [...months].sort((a,b)=>a-b)) {
    const last=ranges[ranges.length-1]
    if (last && last.end+1===month) last.end=month
    else ranges.push({start:month,end:month})
  }
  return ranges.map(({start,end})=>start===end ? visitLabel(start,'short') :
    `${visitLabel(start,'short')} – ${visitLabel(end,'short')}`).join(', ')
}

const visitSeasons=[
  {title:'Peak season',caption:'Usually busier at this time of year',score:5},
  {title:'Off-season',caption:'Usually quieter at this time of year',score:1},
]
const visitPopularity:Record<number,{label:string;level:number}>={
  5:{label:'High',level:3},3:{label:'Moderate',level:2},1:{label:'Low',level:1},
}

function formatVisitTemperature(celsius:number|null) {
  return celsius===null ? '—' : Math.round(celsius*9/5+32)+'°'
}

type MonthStep=-1|1

function DestinationHeading({city,country,image,departDate,returnDate,onBack}:{
  city:string;country?:string;image?:string|null;departDate?:string;returnDate?:string;onBack:()=>void
}) {
  return <div className="atlas-destination-heading">
    {image && <img key={image} className="atlas-destination-image" src={image} alt=""
      onError={event=>{event.currentTarget.hidden=true}}/>}
    <button type="button" className="atlas-back atlas-destination-back" aria-label="All destinations"
      title="All destinations" onClick={onBack}><ArrowLeft size={20} aria-hidden="true"/></button>
    <h2>{city}</h2>
    <div className="atlas-destination-meta">
      {country && <p>{country}</p>}
      {departDate && returnDate && <div className="atlas-dates">
        <time dateTime={departDate} title={departDate}>{destinationDate.format(new Date(departDate))}</time>
        {' – '}
        <time dateTime={returnDate} title={returnDate}>{destinationDate.format(new Date(returnDate))}</time>
      </div>}
    </div>
  </div>
}
function DestinationLoading({origin}: {origin:string}) {
  return <div className="atlas-destination-sections">
    <p className="atlas-sr-only" role="status">Loading destination details…</p>
    <div className="atlas-flight-preview atlas-loading-preview" aria-busy="true">
      <h3>Flights from {origin}</h3>
      <div aria-hidden="true">{[0,1,2].map(row=><div className="atlas-placeholder-row" key={row}>
        <span className="atlas-placeholder-mark"/>
        <span className="atlas-placeholder-label"><i/><i/></span>
        <span className="atlas-placeholder-price"><i/><i/></span>
      </div>)}</div>
    </div>
    <div className="atlas-detail-card atlas-stay-section atlas-loading-preview" aria-busy="true">
      <h3>Stays</h3>
      <div aria-hidden="true">{[0,1,2].map(row=><div className="atlas-placeholder-row" key={row}>
        <span className="atlas-placeholder-mark atlas-placeholder-photo"/>
        <span className="atlas-placeholder-label"><i/><i/></span>
        <span className="atlas-placeholder-price"><i/><i/></span>
      </div>)}</div>
    </div>
  </div>
}

function VisitMonths({months,departure}:{months:VisitMonth[];departure:number}) {
  const [{offset,direction},setMonthWindow]=useState<{
    offset:number;direction:MonthStep|null;pending:MonthStep[]
  }>({offset:0,direction:null,pending:[]})
  const ordered=[...months].sort((a,b)=>(a.month-departure+12)%12-(b.month-departure+12)%12)
  const monthCount=ordered.length
  const wrap=(index:number)=>(index+monthCount)%monthCount
  // Keep the outgoing row in the animated track until it has slid out of view.
  const windowStart=direction===1 ? offset-1 : offset
  const renderedMonths=Array.from({length:Math.min(direction?4:3,monthCount)},(_,index)=>ordered[wrap(windowStart+index)])
  const moveMonth=(step:MonthStep)=>{
    const animate=!window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setMonthWindow(current=>current.direction ? {...current,pending:[...current.pending,step]} :
      {offset:wrap(current.offset+step),direction:animate?step:null,pending:[]})
  }
  const finishSlide=()=>setMonthWindow(current=>{
    const [next,...rest]=current.pending
    return next===undefined ? {offset:current.offset,direction:null,pending:[]} :
      {offset:wrap(current.offset+next),direction:next,pending:rest}
  })
  const groups=visitSeasons.map(season=>({...season,range:visitMonthRanges(months.filter(m=>m.popularity===season.score).map(m=>m.month))}))
  return <section className="atlas-detail-card atlas-visit" aria-label="When to visit">
    <h3>When to visit</h3>
    <p className="atlas-visit-intro">Explore seasonal temperatures and popularity</p>
    {groups.some(group=>group.range)&&<div className="atlas-visit-seasons">{groups.map(({score,title,range,caption})=>range&&
      <div key={score} className="atlas-visit-season" data-score={score}>
        <span className="atlas-visit-season-icon" aria-hidden="true">
          <span className="atlas-visit-parasol"/>
        </span>
        <span>{title}</span>
        <strong>{range}</strong>
        <small>{caption}</small>
      </div>)}</div>}
    <table aria-label="Climate and popularity by month" data-sliding={direction!==null||undefined}>
      <colgroup><col className="atlas-visit-month-col"/><col className="atlas-visit-temp-col"/><col/></colgroup>
      <thead><tr><th scope="col" aria-label="Month"/><th scope="col">Hi / Lo °F</th><th scope="col">Popularity</th></tr></thead>
      <tbody id="atlas-visit-months" key={offset} data-direction={direction===1?'next':direction===-1?'previous':undefined}
        onAnimationEnd={event=>{if(event.target===event.currentTarget.firstElementChild)finishSlide()}}>
        {renderedMonths.map((month,index)=>{
        const popularity=month.popularity===null ? undefined : visitPopularity[month.popularity]
        const outgoing=direction===1&&index===0 || direction===-1&&index===renderedMonths.length-1
        return <tr key={month.month} aria-hidden={outgoing||undefined}>
          <th scope="row">{visitLabel(month.month,'long')}</th>
          <td><span className="atlas-visit-temp">
            <span className="atlas-visit-weather" aria-hidden="true"/>
            <span>{formatVisitTemperature(month.highC)} / {formatVisitTemperature(month.lowC)}</span>
          </span></td>
          <td>{popularity ? <span className="atlas-visit-popularity" role="img" aria-label={popularity.label}>
            {[1,2,3].map(level=><i key={level} data-filled={level<=popularity.level}/>)}
          </span> : '—'}</td>
        </tr>
      })}</tbody>
    </table>
    {monthCount>3&&<div className="atlas-visit-month-controls" role="group" aria-label="Browse climate months">
      <button type="button" aria-label="Next month" aria-controls="atlas-visit-months" onClick={()=>moveMonth(1)}>
        <ChevronDown size={17} aria-hidden="true"/>
      </button>
      <button type="button" aria-label="Previous month" aria-controls="atlas-visit-months" onClick={()=>moveMonth(-1)}>
        <ChevronUp size={17} aria-hidden="true"/>
      </button>
    </div>}
  </section>
}

const questionCategories:Record<string,string>={getting_around:'Getting around',trip_planning:'Trip planning'}

function DestinationQuestions({city,faqs}:{city:string;faqs:DestinationFaq[]}) {
  const [category,setCategory]=useState('')
  const categories=['',...new Set(faqs.map(faq=>faq.categoryCode))]
  const selected=categories.includes(category)?category:''
  const questions=selected?faqs.filter(faq=>faq.categoryCode===selected):faqs
  return <section className="atlas-detail-card atlas-destination-faq" aria-labelledby="atlas-destination-faq-heading">
    <h3 id="atlas-destination-faq-heading">What people ask</h3>
    <p className="atlas-faq-intro">Sample travel questions for {city}</p>
    <div className="atlas-faq-filters" role="group" aria-label="Question categories">
      {categories.map(code=><button type="button" key={code} aria-pressed={code===selected} onClick={()=>setCategory(code)}>
        {code?(questionCategories[code]??code.replace(/_/g,' ')):'All'}
      </button>)}
    </div>
    <div className="atlas-faq-questions" key={selected}>
      {questions.map(faq=>{
        const query=faq.question.toLowerCase().includes(city.toLowerCase())?faq.question:`${faq.question} ${city}`
        const searchUrl='https://www.google.com/search?'+new URLSearchParams({q:query})
        return <details key={faq.id}>
          <summary>{faq.question}<ChevronDown size={16} aria-hidden="true"/></summary>
          <div className="atlas-faq-answer">
            <p>{faq.answer}</p>
            {faq.source&&<a href={faq.source.url} target="_blank" rel="noopener noreferrer">{faq.source.label}</a>}
            <a href={searchUrl} target="_blank" rel="noopener noreferrer">Search on Google</a>
          </div>
        </details>
      })}
    </div>
  </section>
}

function DestinationFooter() {
  return <footer className="atlas-destination-footer">
    <nav aria-label="Google Travel resources">
      {googleTravelLinks.map(([label,url])=><a key={label} className={label==='Help Center'?'atlas-footer-help':undefined}
        href={url} target="_blank" rel="noopener noreferrer">{label}</a>)}
    </nav>
    <p>The currency shown may differ from the currency used at booking.{' '}
      <a href={googleCurrencyHelp} target="_blank" rel="noopener noreferrer" aria-label="Learn more about currencies">Learn more</a>
    </p>
  </footer>
}

const WEEKDAYS = ['S','M','T','W','T','F','S']
const pad = (n:number)=>String(n).padStart(2,'0')
const isoOf = (y:number,m:number,d:number)=>`${y}-${pad(m+1)}-${pad(d)}`
const fmtHours = (h:number) => h===24 ? '24:00' : `${pad(h)}:00`

function TimeSlider({ label, icon, from, to, onChange }: { label:string; icon:React.ReactNode; from:number; to:number; onChange:(from:number,to:number)=>void }) {
  const [dragging, setDragging] = useState<'from'|'to'|null>(null)
  const active = from>0 || to<24
  const set = (side:'from'|'to', raw:number) => {
    const v = Math.max(0, Math.min(24, raw))
    if (side==='from') onChange(Math.min(v, to-1), to)
    else onChange(from, Math.max(v, from+1))
  }
  return (
    <div className="atlas-time-slider">
      <div className="atlas-time-slider-head">
        <span className="atlas-time-slider-label">{icon} {label}</span>
        <span className="atlas-time-slider-value">{active ? `${fmtHours(from)} – ${fmtHours(to)}` : 'At any time'}</span>
      </div>
      <div className="atlas-time-track">
        <div className="atlas-time-rail" />
        <div className="atlas-time-fill" style={{left:`${from/24*100}%`, width:`${(to-from)/24*100}%`}} />
        <input type="range" className="atlas-time-range atlas-time-from" min={0} max={24} step={1} value={from} aria-label={`${label} from`}
          onPointerDown={()=>setDragging('from')} onPointerUp={()=>setDragging(null)} onPointerCancel={()=>setDragging(null)}
          onChange={e=>set('from', Number(e.target.value))} />
        <input type="range" className="atlas-time-range atlas-time-to" min={0} max={24} step={1} value={to} aria-label={`${label} to`}
          onPointerDown={()=>setDragging('to')} onPointerUp={()=>setDragging(null)} onPointerCancel={()=>setDragging(null)}
          onChange={e=>set('to', Number(e.target.value))} />
        <span className="atlas-time-dot" style={{left:`${from/24*100}%`}} />
        <span className="atlas-time-dot" style={{left:`${to/24*100}%`}} />
        <span className="atlas-time-tip" data-visible={dragging!==null} style={{left: dragging==='from'?`${from/24*100}%`:dragging==='to'?`${to/24*100}%`:'50%'}}>{dragging==='from'?fmtHours(from):dragging==='to'?fmtHours(to):''}</span>
      </div>
    </div>
  )
}
function DateCalendar({ draft, onDraft }: { draft: ExploreDates; onDraft: (d:ExploreDates)=>void }) {
  const [base] = useState(() => new Date((draft.depart || '2026-12-05')+'T12:00:00'))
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
              <h4>{new Date(year, month, 1).toLocaleString('en-US',{month:'long', year:'numeric'})}</h4>
              <div className="atlas-calendar-weekdays">{WEEKDAYS.map((w,i)=><span key={i}>{w}</span>)}</div>
              <div className="atlas-calendar-grid">
                {Array.from({length: leading + days}, (_, i) => {
                  const day = i - leading + 1
                  if (day < 1) return <span key={i} />
                  const iso = isoOf(year, month, day)
                  const disabled = iso < '2026-12-05'
                  const isStart = iso === draft.depart
                  const isEnd = iso === draft.returnDate
                  return <button type="button" key={i} disabled={disabled} aria-label={iso} aria-pressed={isStart || isEnd}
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

export default function Explore({ currency = 'USD', onCurrency, onLanguage, languageLabel = 'English (United Kingdom)' }: {
  currency?: string
  onCurrency?: () => void
  onLanguage?: () => void
  languageLabel?: string
}) {
  const [params,setParams]=useSearchParams()
  const search=readSearch(params,'explore'),cabin=search.cabin
  function change(values:Record<string,string|null>,keep=false){
    const p=new URLSearchParams(params)
    if(!keep)p.delete('selected')
    for(const [k,v] of Object.entries(values)){if(v===null||(v===''&&k!=='exploreDestination'))p.delete(k);else p.set(k,v)}
    setParams(p,{replace:!keep})
  }
  const setCabin=(v:Cabin)=>change({cabin:v})
  const selected=params.get('selected')??''
  const browse=!selected
  const city=params.get('exploreDestination')??(!params.has('origin')&&!params.has('destination')&&browse?defaults.destination:'')
  const setCity=(v:string)=>change({exploreDestination:v})
  const select=(id:string)=>change({selected:id,...(id&&city?{exploreDestination:city}:{})},true)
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
  const [travellerDraft,setTravellerDraft] = useState(search.travellers)
  const travellerCount = travellerFields.reduce((count,[key])=>count+search.travellers[key],0)
  const openTravellers = () => {
    if (searchMenu==='travellers') setSearchMenu(null)
    else { setTravellerDraft({...search.travellers}); setSearchMenu('travellers') }
  }
  const commitTravellers = () => {
    change(Object.fromEntries(travellerFields.map(([k])=>[k,String(travellerDraft[k])])))
    closeSearchMenu(true)
  }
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
  const dateTrigger = useRef<HTMLButtonElement>(null)
  const [dateRect,setDateRect] = useState<{top:number;left:number;width:number}|null>(null)
  const openDates = () => {
    const r = dateTrigger.current?.getBoundingClientRect()
    if (r) setDateRect({ top: r.bottom + 6, left: Math.min(r.left,window.innerWidth - Math.min(680,window.innerWidth - 16) - 8), width: Math.min(680,window.innerWidth - 16) })
    setDateDraft(dates)
    setDateMode(dates.depart?'specific':'flexible')
    setDatePanel(true)
  }
  useEffect(() => {
    if (!datePanel) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setDatePanel(false) }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [datePanel])
  const [stayType,setStayType] = useState<(typeof stayTypes)[number]['value']>('hotel')
  const [insight,setInsight] = useState(false)
  const resultPane = useRef<HTMLElement>(null)
  const listScroll = useRef(0)
  const [highlighted,setHighlighted] = useState('')
  const [choosingAirlines,setChoosingAirlines] = useState(false)
  const [timeTab,setTimeTab] = useState<'outbound'|'return'>('outbound')
  const windows = f.timeWindows ?? []
  const legIndex = timeTab === 'outbound' ? 0 : 1
  const departure = windows.find(w => w.legIndex === legIndex && w.event === 'departure')
  const arrival = windows.find(w => w.legIndex === legIndex && w.event === 'arrival')
  const timesActive = windows.length > 0
  function setTimeRange(event: 'departure'|'arrival', from:number, to:number) {
    const next = windows.filter(w => w.legIndex !== legIndex || w.event !== event)
    if (from > 0 || to < 24) next.push({legIndex,event,startMinute:from*60,endMinute:to*60})
    change({timeWindows:next.length ? JSON.stringify(next) : null})
  }
  const airlineFilterActive = !!(filters.airline || filters.alliance)
  const filterActive = [filters.stops,filters.budget,airlineFilterActive,timesActive,filters.maxHours,filters.carryOn]
  const activeFilters = filterActive.filter(Boolean).length + ['minPrice','connectingAirportIds'].filter(k=>params.has(k)).length
  const airlinePicks = [...filters.alliance.split(',').filter(Boolean), ...filters.airline.split(',').filter(Boolean)]
  const rangeBg = (value:number,min:number,max:number) => ({ background: `linear-gradient(to right, var(--atlas-accent) 0%, var(--atlas-accent) ${(value-min)/(max-min)*100}%, #d2e3fc ${(value-min)/(max-min)*100}%, #d2e3fc 100%)` })
  const filterLabels: Record<FilterName,string> = {
    Stops: filters.stops===''?'Stops':filters.stops==='0'?'Nonstop':filters.stops==='1'?'1 stop or fewer':'2 stops or fewer',
    Price: filters.budget?'up to '+money(Number(filters.budget),search.currency):'Price',
    Airlines: airlinePicks.length===0?'Airlines':airlinePicks.length===1?airlinePicks[0]:airlinePicks[0]+' +'+(airlinePicks.length-1),
    Times: 'Times',
    Duration: filters.maxHours?'Under '+filters.maxHours+' hr':'Duration',
    Bags: filters.carryOn?filters.carryOn+' carry-on bag':'Bags',
  }
  const clearAirlines = () => {setFilters(current=>({...current,airline:'',alliance:''}));setChoosingAirlines(false)}
  const toggleAirlineFilter = (key:'airline'|'alliance',code:string,checked:boolean) => {
    setFilters(current=>{
      const selected=current[key].split(',').filter(Boolean)
      const value=checked?[...selected,code]:selected.filter(item=>item!==code)
      return {...current,[key]:value.join(',')}
    })
    setChoosingAirlines(false)
  }
  const clearOneFilter = (name:FilterName) => {
    if (name==='Stops') setFilters(current=>({...current,stops:''}))
    else if (name==='Price') setFilters(current=>({...current,budget:''}))
    else if (name==='Airlines') clearAirlines()
    else if (name==='Times') change({timeWindows:null})
    else if (name==='Duration') setFilters(current=>({...current,maxHours:''}))
    else if (name==='Bags') setFilters(current=>({...current,carryOn:0}))
  }
  const filterRegion = useRef<HTMLDivElement>(null)
  const filterScroll = useRef<HTMLDivElement>(null)
  const [canScrollLeft,setCanScrollLeft] = useState(false)
  const scrollFilters = (dir:number) => {
    filterScroll.current?.scrollBy({ left: dir * 220, behavior: 'smooth' })
  }
  const onFilterScroll = () => setCanScrollLeft((filterScroll.current?.scrollLeft??0) > 0)
  const filterTrigger = useRef<HTMLButtonElement|null>(null)
  const filterClose = useRef<HTMLButtonElement>(null)
  const [panelHeight,setPanelHeight] = useState(440)
  const [filterRect,setFilterRect] = useState<{left:number;top:number}|null>(null)
  const closeFilters = (restoreFocus = false) => {
    setFilterPanel(null)
    if(restoreFocus) filterTrigger.current?.focus()
  }
  const openFilters = (panel:FilterName|'All filters',event:MouseEvent<HTMLButtonElement>) => {
    filterTrigger.current = event.currentTarget
    const btn = event.currentTarget.getBoundingClientRect()
    const reg = filterRegion.current!.getBoundingClientRect()
    setFilterRect({ left: btn.left - reg.left, top: btn.bottom - reg.top + 6 })
    setFilterPanel(current=>current===panel?null:panel)
  }
  useLayoutEffect(()=>{
    if(!filterPanel) return
    const size=()=>setPanelHeight(Math.max(160,window.innerHeight-(filterRegion.current?.getBoundingClientRect().bottom??0)-14))
    size()
    const btn = filterTrigger.current?.getBoundingClientRect()
    const reg = filterRegion.current?.getBoundingClientRect()
    if (btn && reg) setFilterRect({ left: btn.left - reg.left, top: btn.bottom - reg.top + 6 })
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
  const [bounds,setBounds]=useState<ViewBounds|null>(null)
  const [info,setInfo]=useState(false)
  const [showAllDestinations,setShowAllDestinations]=useState(false)
  const [infoRect,setInfoRect] = useState<{left:number;top:number;width:number}|null>(null)
  useEffect(() => {
    if (!info) return
    const close = (event:KeyboardEvent) => {if (event.key === 'Escape') setInfo(false)}
    document.addEventListener('keydown',close)
    return () => document.removeEventListener('keydown',close)
  },[info])
  const openInfo = (event: MouseEvent<HTMLButtonElement>) => {
    const r = event.currentTarget.getBoundingClientRect()
    setInfoRect({ left: r.left, top: r.bottom + 6, width: Math.min(360, r.width + 80) })
    setInfo(true)
  }
  const monthValid=/^\d{4}-(0[1-9]|1[012])$/.test(dates.month)
  const fmtShort = (iso:string) => new Date(iso+'T12:00:00').toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'})
  const departLabel = dates.depart ? fmtShort(dates.depart) : ''
  const returnLabel = dates.returnDate ? fmtShort(dates.returnDate) : ''
  const dateLabel=dates.depart ? fmtShort(dates.depart)+' – '+fmtShort(dates.returnDate) :
    durationLabel(dates.durationNights)+'-trip in '+(monthValid?monthLabel(dates.month):'the next 6 months')
  const start=monthValid?dates.month+'-01':'2026-12-05'
  const end=monthValid?new Date(Date.UTC(Number(dates.month.slice(0,4)),Number(dates.month.slice(5)),0)).toISOString().slice(0,10):dayOffset(start,180)
  const query={origin:ref(search.origin),...(city?{destination:ref(city)}:{}),travellers:search.travellers,currency:search.currency,cabin,filters:search.filters,
    dates:fixed?{mode:'fixed',departDate:dates.depart,returnDate:dates.returnDate}:{mode:'flexible',startDate:start,endDate:end,durationNights:dates.durationNights},pageSize:50}
  const mapReady=bounds || window.matchMedia('(max-width: 760px)').matches
  const results=useApi<ExploreResults>(search.origin&&mapReady?'/explore/search':null,
    {...query,includeMap:true,...(bounds?{bounds}:{})},JSON.stringify(query))
  const detail=useApi<Detail>(selected?'/explore/destinations/'+encodeURIComponent(selected)+'/detail':null,query)
  const rows=useMemo(()=>(results.data?.items??[]).map(display),[results.data])
  const condensed=!showAllDestinations&&!city&&!fixed&&!monthValid&&!activeFilters&&rows.length>initialDestinationCount
  const displayedRows=useMemo(()=>{
    if(!condensed)return rows
    return [...rows.filter(d=>featuredDestinations.has(d.id)),...rows.filter(d=>!featuredDestinations.has(d.id))].slice(0,initialDestinationCount)
  },[condensed,rows])
  const mapItems=useMemo(()=>{
    const allItems=results.data?.mapItems?.length ? results.data.mapItems :
      (results.data?.items??[]).map(({destinationId,place,minPrice})=>({destinationId,place,minPrice,priority:0}))
    const items=condensed?allItems.filter(item=>displayedRows.some(row=>row.id===item.destinationId)):allItems
    const item=detail.data?.item
    return item && !items.some(p=>p.destinationId===item.destinationId)
      ? [...items,{destinationId:item.destinationId,place:item.place,minPrice:item.minPrice,priority:0}]
      : items
  },[condensed,displayedRows,results.data,detail.data])
  const active=detail.data?display(detail.data.item):undefined
  const previewCard=results.data?.items.find(item=>item.destinationId===selected)
  const previewPlace=previewCard?.place ?? mapItems.find(item=>item.destinationId===selected)?.place
  const paneRequest=browse?results:detail
  const status=paneRequest.error && !(browse && results.data)?'error':paneRequest.loading&&!paneRequest.data?'loading':'ready'
  useLayoutEffect(() => {
    if (!resultPane.current) return
    if (selected) resultPane.current.scrollTop = 0
    else if (browse) resultPane.current.scrollTop = listScroll.current
  }, [selected,browse])
  const choose = (id:string) => {
    if (!active) listScroll.current = resultPane.current?.scrollTop || 0
    select(id)
    setHighlighted('')
    setInsight(false)
    setStayType('hotel')
    setMobileMap(false)
  }
  const flightPreview=detail.data?.flightOffers.slice(0,3)??[]
  const previewAmounts=flightPreview.map(offer=>offer.totalPrice.amountMinor)
  const lowestPreviewFare=Math.min(...previewAmounts)
  const hasDifferentPreviewFares=previewAmounts.some(amount=>amount>lowestPreviewFare)
  const card=detail.data?.item
  const flightQuery=card?paramsFor({...search,destination:city||card.place.id,depart:card.departDate,returnDate:card.returnDate,tripType:'round_trip'}):undefined
  flightQuery?.set('source','explore')
  const stayParams=new URLSearchParams(flightQuery);if(card){stayParams.set('cityId',card.place.id);stayParams.set('city',card.place.name)}
  const stayQuery='?'+stayParams
  const stayPath=stayType==='hotel'?'/hotels':'/vacation-rentals'
  const stays=(detail.data?.stays??[]).filter(r=>r.kind===stayType)
  const previewTotal=detail.data?.stayTotals?.[stayType]
  const pax=search.travellers
  const countPage=useApi<Page<StaySummary>>(card && card.returnDate>card.departDate && previewTotal==null ? '/stays/search' : null,
    card && {kind:stayType,cityId:card.place.id,checkIn:card.departDate,checkOut:card.returnDate,
      adults:pax.adults,children:pax.children+pax.infantsInSeat+pax.infantsOnLap,
      ...(stayType==='hotel'?{rooms:1}:{}),currency:search.currency,pageSize:1})
  const stayTotal=previewTotal ?? countPage.data?.total
  const stayListName=stayType==='hotel'?(stayTotal===1?'hotel':'hotels'):(stayTotal===1?'vacation rental':'vacation rentals')
  const stayNights=card?Math.round((Date.parse(card.returnDate)-Date.parse(card.departDate))/86400000):0
  return <div className={'atlas '+(browse?'atlas-browse ':'')+(mobileMap?'map-open ':'')+(mapCompact?'atlas-compact':'')}>
    <aside className="atlas-sidebar" aria-label="Explore">
      {browse && <section className="atlas-controls" aria-label="Explore search">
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
              onClick={openTravellers}>
              <UsersRound size={16} aria-hidden="true"/> {travellerCount} <ChevronDown size={14} aria-hidden="true"/>
            </button>
            {searchMenu==='travellers' && <div id="explore-traveller-options" className="atlas-traveller-options" role="group" aria-label="Travellers">
              {travellerFields.map(([key,label,sub])=><div className="atlas-traveller-row" key={key}>
                <span className="atlas-traveller-label">{label}{sub&&<small>{sub}</small>}</span>
                <span className="atlas-stepper">
                  <button type="button" aria-label={`Remove ${(key.startsWith('infants') ? label+' '+sub : label).toLowerCase()}`} disabled={travellerDraft[key]<=(key==='adults'?1:0)} onClick={()=>setTravellerDraft(d=>({...d,[key]:Math.max(key==='adults'?1:0,d[key]-1)}))}><Minus size={16}/></button>
                  <output aria-label={`${label} count`}>{travellerDraft[key]}</output>
                  <button type="button" aria-label={`Add ${(key.startsWith('infants') ? label+' '+sub : label).toLowerCase()}`} disabled={travellerDraft[key]>=9} onClick={()=>setTravellerDraft(d=>({...d,[key]:Math.min(9,d[key]+1)}))}><Plus size={16}/></button>
                </span>
              </div>)}
              <div className="atlas-traveller-actions">
                <button type="button" className="atlas-back" onClick={()=>closeSearchMenu(true)}>Cancel</button>
                <button type="button" className="atlas-done" onClick={commitTravellers}>Done</button>
              </div>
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
            <PlaceInput explore label="From" value={search.origin} onSelect={v=>change({origin:v})}/>
          </div>
          <div className="atlas-place-field">
            <MapPin size={16} aria-hidden="true"/>
            <PlaceInput explore label="Destination" value={city} onSelect={setCity}/>
          </div>
        </div>
        <button className="atlas-month" ref={dateTrigger} onClick={openDates}><CalendarDays size={17} aria-hidden="true"/>
          {dates.depart ? <><span className="atlas-month-seg">{departLabel}</span><span className="atlas-month-divider" aria-hidden="true"/><span className="atlas-month-seg">{returnLabel}</span></> : <span className="atlas-month-fuzzy">{dateLabel}</span>}
        </button>
        <div className="atlas-filter-region" ref={filterRegion}>
          <div className="atlas-filters-wrap">
            <button className="atlas-filters-all" aria-expanded={filterPanel==='All filters'} aria-haspopup="dialog" onClick={e=>openFilters('All filters',e)}><SlidersHorizontal size={16}/> All filters{activeFilters>0 && <span> ({activeFilters})</span>}</button>
            {canScrollLeft && <button className="atlas-filter-scroll-btn left" type="button" aria-label="Scroll filters left" onClick={()=>scrollFilters(-1)}><ChevronLeft size={18}/></button>}
            <div className="atlas-filters" ref={filterScroll} onScroll={onFilterScroll}>
              {filterNames.map((name,index)=>{const active=!!filterActive[index];return <button key={name} aria-haspopup="dialog"
                aria-expanded={filterPanel===name} data-active={active} onClick={e=>openFilters(name,e)}>{filterLabels[name]}
                {active ? <span className="atlas-filter-x" role="button" aria-label={`Clear ${name} filter`} onClick={e=>{e.stopPropagation();clearOneFilter(name)}}><X size={13}/></span> : <span aria-hidden="true">&#9662;</span>}
              </button>})}
            </div>
            <button className="atlas-filter-scroll-btn" type="button" aria-label="Scroll filters right" onClick={()=>scrollFilters(1)}><ChevronRight size={18}/></button>
          </div>
        {filterPanel && filterRect && <div role="dialog" aria-labelledby="explore-filter-title" className={filterPanel==='Airlines'?'atlas-filter-panel atlas-airline-panel':'atlas-filter-panel'} style={{maxHeight:panelHeight, left:filterRect.left, top:filterRect.top}}>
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
                <input type="range" aria-label="Maximum fare" min={100} max={4000} step={25} value={filters.budget||4000} style={rangeBg(Number(filters.budget||4000),100,4000)} onChange={e=>setFilters({...filters,budget:e.target.value==='4000'?'':e.target.value})}/>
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
                <TimeSlider label="Departure" icon={<PlaneTakeoff size={15} aria-hidden="true"/>} from={(departure?.startMinute ?? 0)/60} to={(departure?.endMinute ?? 1440)/60} onChange={(from,to)=>setTimeRange('departure',from,to)}/>
                <TimeSlider label="Arrival" icon={<PlaneLanding size={15} aria-hidden="true"/>} from={(arrival?.startMinute ?? 0)/60} to={(arrival?.endMinute ?? 1440)/60} onChange={(from,to)=>setTimeRange('arrival',from,to)}/>
              </>:<>
                <TimeSlider label="Departure" icon={<PlaneTakeoff size={15} aria-hidden="true" style={{transform:'scaleX(-1)'}}/>} from={(departure?.startMinute ?? 0)/60} to={(departure?.endMinute ?? 1440)/60} onChange={(from,to)=>setTimeRange('departure',from,to)}/>
                <TimeSlider label="Arrival" icon={<PlaneLanding size={15} aria-hidden="true" style={{transform:'scaleX(-1)'}}/>} from={(arrival?.startMinute ?? 0)/60} to={(arrival?.endMinute ?? 1440)/60} onChange={(from,to)=>setTimeRange('arrival',from,to)}/>
              </>}
              {timesActive && <button className="atlas-time-clear" onClick={()=>change({timeWindows:null})}>Clear times</button>}
            </section>}
            {(filterPanel==='All filters'||filterPanel==='Duration') && <section className="atlas-filter-section" aria-label="Duration">
              {filterPanel==='All filters' && <h3>Duration</h3>}
              <label className="atlas-duration">Maximum flight time: {filters.maxHours?filters.maxHours+' hours':'Any'}
                <input type="range" aria-label="Maximum flight time" min={2} max={24} value={filters.maxHours||24} style={rangeBg(Number(filters.maxHours||24),2,24)} onChange={e=>setFilters({...filters,maxHours:e.target.value==='24'?'':e.target.value})}/>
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
      {status==='loading'?browse?<p role="status">Finding destinations…</p>:
        <article className="atlas-detail">
          <DestinationHeading city={previewPlace?.name ?? 'Destination'} country={previewPlace?.countryCode}
            image={previewCard?.imageUrl} departDate={previewCard?.departDate}
            returnDate={previewCard?.returnDate} onBack={()=>select('')}/>
          <DestinationLoading origin={search.origin}/>
        </article>:status==='error'?<p role="alert">{paneRequest.error?.message} {selected&&<button onClick={()=>select('')}>All destinations</button>} <button onClick={paneRequest.retry}>Retry</button></p>:active?
        <article className="atlas-detail">
          <DestinationHeading city={active.city} country={active.country} image={active.image}
            departDate={card?.departDate} returnDate={card?.returnDate} onBack={()=>select('')}/>
          <div className="atlas-destination-sections">
            <section className="atlas-flight-preview" aria-labelledby="atlas-flight-heading">
              <FlightResultsHeading origin={search.origin}/>
              {flightPreview.length>0 && <button className="atlas-insight" aria-expanded={insight} onClick={()=>setInsight(!insight)}>
                <ChartNoAxesColumn className="atlas-insight-icon" size={19} aria-hidden="true"/>
                <span>Price comparison</span>
                <ChevronDown className="atlas-insight-chevron" size={18} aria-hidden="true"/>
              </button>}
              {insight && flightPreview.length>0 && <p className="atlas-insight-copy">{flightPreview.length} listed fares. Round-trip prices start at {flightPreviewMoney({amountMinor:lowestPreviewFare,currency:active.currency})}.</p>}
              {flightPreview.map(f=>{
                const leg=f.legs[0], first=leg.segments[0], last=leg.segments[leg.segments.length-1]
                const airlineCode=first.marketingAirlineCode
                const carrier=detail.data?.carriers?.find(item=>item.code===airlineCode)
                const airline=carrier?.name??airlines.find(a=>a.code===airlineCode)?.name??airlineCode
                const stops=leg.stops===0?'Nonstop':leg.stops===1?'1 stop':leg.stops+' stops'
                const hours=Math.floor(leg.durationMinutes/60),minutes=leg.durationMinutes%60
                const duration=[hours>0&&hours+' hr',minutes>0&&minutes+' min'].filter(Boolean).join(' ')
                const lowest=hasDifferentPreviewFares&&f.totalPrice.amountMinor===lowestPreviewFare
                return <Link className="atlas-row atlas-offer-link" key={f.id} target="_blank" rel="noopener"
                  to={'/flights/results?'+flightQuery}>
                  <span className="atlas-offer-carrier" aria-hidden="true">
                    {carrier?.logoUrl && <img key={carrier.logoUrl} src={carrier.logoUrl} alt="" width={28} height={28}
                      onError={event=>{event.currentTarget.hidden=true}}/>}
                    <span className="atlas-offer-code">{airlineCode}</span>
                  </span>
                  <span className="atlas-offer-description">
                    <b>{airline}</b><small>{stops} · {duration} · {first.origin.id}–{last.destination.id}</small>
                  </span>
                  <span className="atlas-offer-price" data-lowest={lowest||undefined}><b>{flightPreviewMoney(f.totalPrice)}</b><small>Round trip</small></span>
                </Link>
              })}
              {!flightPreview.length && <p>No matching flight offers.</p>}
              <Link className="atlas-view-flights" target="_blank" rel="noopener" to={'/flights/results?'+flightQuery}>View flights</Link>
            </section>
            <section className="atlas-detail-card atlas-stay-section" aria-labelledby="atlas-stay-heading">
              <StayResultsHeading key={active.id} stays={stays} dateLabel={card &&
                `${stayDateRange(card.departDate,card.returnDate)} · ${stayNights} ${stayNights===1?'night':'nights'}`}/>
              <fieldset className="atlas-stay-type" aria-label="Accommodation type">
                {stayTypes.map(({value,label,Icon})=><label key={value}>
                  <input type="radio" name="explore-stay-type" value={value} checked={stayType===value} onChange={()=>setStayType(value)}/>
                  <Icon size={16} aria-hidden="true"/>{label}
                </label>)}
              </fieldset>
              {stays.map(stay=><Link className="atlas-row atlas-stay-preview" key={stay.id}
                to={stayPath+'/'+encodeURIComponent(stay.id)+stayQuery+'&view=property'} target="_blank" rel="noopener">
                <span className="atlas-stay-photo" aria-hidden="true">
                  <BedDouble size={19}/>
                  {(stay.previewPhoto || stay.coverImageUrl) && <img
                    key={stay.previewPhoto?.url ?? stay.coverImageUrl}
                    src={stay.previewPhoto?.url ?? stay.coverImageUrl ?? undefined}
                    alt="" referrerPolicy="no-referrer" onError={event=>{
                      const image=event.currentTarget
                      if (stay.coverImageUrl && image.getAttribute('src')!==stay.coverImageUrl) image.src=stay.coverImageUrl
                      else image.hidden=true
                    }}/>}
                </span>
                <span className="atlas-stay-description"><b>{stay.name}</b>{stay.rating!=null &&
                  <StayRating rating={stay.rating} reviewCount={stay.reviewCount}/>}</span>
                <span className="atlas-stay-price"><strong>{formatMoney(stay.nightlyPrice)}</strong>{stay.nightlyPrice&&<small>per night</small>}</span>
              </Link>)}
              {!stays.length&&<p>No sample properties for this destination.</p>}
              <Link className="atlas-view-stays" target="_blank" rel="noopener" to={stayPath+stayQuery}>
                View {stayTotal==null?'':stayCountFormat.format(stayTotal)+' '}{stayListName}
              </Link>
            </section>
            {card&&!!detail.data?.visitMonths.length&&<VisitMonths key={`${card.destinationId}:${card.departDate.slice(0,7)}`}
              months={detail.data.visitMonths} departure={Number(card.departDate.slice(5,7))}/>}
            {!!detail.data?.faqs?.length&&<DestinationQuestions key={active.id} city={active.city} faqs={detail.data.faqs}/>}
            <DestinationFooter/>
          </div>
        </article>:
        <><div className="atlas-count"><small>{condensed?`${displayedRows.length} of ${rows.length} shown`:`${rows.length} found`}</small><button className="atlas-about" onClick={openInfo}>About these results <CircleHelp size={15} aria-hidden="true"/></button></div>
          {results.error && <p role="status">Could not refresh these results. <button onClick={results.retry}>Retry</button></p>}
          {!rows.length && !results.error && <p>No matching destinations. <button onClick={clearAllFilters}>Clear filters</button></p>}
          <div className="atlas-cards">
            {displayedRows.map(d=><button key={d.id} className="atlas-card" data-highlighted={highlighted===d.id}
              onMouseEnter={()=>setHighlighted(d.id)} onMouseLeave={()=>setHighlighted('')}
              onFocus={()=>setHighlighted(d.id)} onBlur={()=>setHighlighted('')}
              onClick={()=>choose(d.id)}>
              <span className="atlas-art" aria-hidden="true">
                {d.image && <img key={d.image} src={d.image} alt="" loading="lazy" decoding="async" onError={event=>{event.currentTarget.hidden=true}}/>}
                <span className="atlas-photo-fallback"><MapPin size={20}/>Photo unavailable</span>
              </span>
              <span className="atlas-card-summary">
                <span className="atlas-city"><b>{d.city}</b><small>{d.dateRange}</small></span>
                <span className="atlas-card-footer">
                  <span className="atlas-fare"><Plane size={15} aria-hidden="true"/><strong>{money(d.price,d.currency)}</strong></span>
                  <small className="atlas-route">{d.stops===0?'Nonstop':d.stops===1?'1 stop':d.stops+' stops'} · {d.duration}</small>
                </span>
              </span>
              <ChevronRight className="atlas-chevron" size={16} aria-hidden="true"/>
            </button>)}
            {condensed&&<button type="button" className="atlas-show-all" onClick={()=>setShowAllDestinations(true)}>Show all {rows.length} destinations</button>}
          </div></>}
      </section>
      {browse && <div className="atlas-locale-bar">
        <button type="button" onClick={onLanguage}><Globe size={16} aria-hidden="true"/>{languageLabel}</button>
        <button type="button" onClick={onCurrency}><Banknote size={16} aria-hidden="true"/>{currency}</button>
      </div>}
    </aside>
    <section className="atlas-map" aria-label="Destination map">
      <ExploreMap browse={browse} mapCompact={mapCompact} onToggleMapSize={()=>setMapCompact(value=>!value)} items={mapItems}
        selected={selected} highlighted={highlighted} onHighlight={setHighlighted} onSelect={choose} originId={search.origin} onBounds={setBounds}/>
    </section>
    {datePanel && dateRect && <div className="atlas-date-layer" role="dialog" aria-modal="true" aria-label="Travel dates">
      <button className="atlas-date-backdrop" aria-label="Close" onClick={()=>setDatePanel(false)} />
      <div className="atlas-date-popover" style={{ top: dateRect.top, left: dateRect.left, width: dateRect.width }}>
        <div className="atlas-date-tabs" role="tablist" aria-label="Date mode">
          <button role="tab" aria-selected={dateMode==='specific'} onClick={()=>setDateMode('specific')}>Specific dates</button>
          <button role="tab" aria-selected={dateMode==='flexible'} onClick={()=>setDateMode('flexible')}>Flexible dates</button>
        </div>
        {dateMode==='flexible' ? <>
          <p className="atlas-date-summary"><CalendarDays size={16}/> {dateDraft.depart ? dateDraft.depart+' – '+dateDraft.returnDate : durationLabel(dateDraft.durationNights)+'-trip in '+(dateDraft.month?monthLabel(dateDraft.month):'the next 6 months')}</p>
          <div className="atlas-flex-section">
            <h3>When</h3>
            <div className="atlas-flex-options">
              {['',...FLEX_MONTHS].map(m=><button key={m||'any'} aria-pressed={dateDraft.month===m} className={dateDraft.month===m?'active':''} onClick={()=>setDateDraft({...dateDraft,month:m})}>{dateDraft.month===m && <Check size={15}/>}{m?monthLabel(m):'Next 6 months'}</button>)}
            </div>
          </div>
          <div className="atlas-flex-section">
            <h3>How long</h3>
            <div className="atlas-flex-options">
              {[2,7,14].map(n=><button key={n} aria-pressed={dateDraft.durationNights===n} className={dateDraft.durationNights===n?'active':''} onClick={()=>setDateDraft({...dateDraft,durationNights:n})}>{dateDraft.durationNights===n && <Check size={15}/>}{durationLabel(n)}</button>)}
            </div>
          </div>
        </>:<>
          <div className="atlas-specific-dates">
            <label><CalendarDays size={16}/> <span>Departure</span><input type="text" readOnly value={dateDraft.depart?new Date(dateDraft.depart+'T12:00:00').toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'}):''} placeholder="Select date"/></label>
            <label><CalendarDays size={16}/> <span>Return</span><input type="text" readOnly value={dateDraft.returnDate?new Date(dateDraft.returnDate+'T12:00:00').toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'}):''} placeholder="Select date"/></label>
          </div>
          <DateCalendar draft={dateDraft} onDraft={setDateDraft}/>
        </>}
        <div className="atlas-date-foot">
          <button className="atlas-text-reset" onClick={()=>setDateDraft(emptyDates)}>Reset</button>
          <button className="atlas-date-done"
            disabled={dateMode==='specific' && (!dateDraft.depart || !dateDraft.returnDate || dateDraft.returnDate<dateDraft.depart)}
            onClick={()=>{setDates(dateMode==='flexible'?{...dateDraft,depart:'',returnDate:''}:{...dateDraft,month:''});setDatePanel(false)}}>Done</button>
        </div>
      </div>
    </div>}
    {info && infoRect && <div className="atlas-info-layer" role="dialog" aria-modal="true" aria-label="About these results">
      <button className="atlas-date-backdrop" aria-label="Close" onClick={()=>setInfo(false)} />
      <div className="atlas-info-popover" style={{ top: infoRect.top, left: infoRect.left, width: infoRect.width }}>
        <p>These round-trip demo fares reflect your origin, dates and filters. Moving the map updates the destinations in view.</p>
        <button className="atlas-info-close" onClick={()=>setInfo(false)} aria-label="Close"><X size={16}/></button>
      </div>
    </div>}
    {!filterPanel && <button className="atlas-mobile" onClick={()=>setMobileMap(!mobileMap)}>{mobileMap?'Show destinations':'Show map'}</button>}</div>
}
