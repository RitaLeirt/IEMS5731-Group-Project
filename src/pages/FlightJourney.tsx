import { useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Plane } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { airlines, currencySymbol } from '../mock/data'
import { airportCode, journeyOffers, shiftDate } from '../services/journey'
import { matchesExploreFilters } from '../services/exploreService'
import Modal from '../components/Modal'
import type { FlightOffer } from '../types'
import type { SearchState } from '../App'
import './flights.css'

type Comparison = 'Date grid' | 'Price graph'
const duration = (minutes: number) => Math.floor(minutes / 60) + ' hr ' + (minutes % 60) + ' min'
const airlineName = (code: string) => airlines.find(a => a.code === code)?.name || code
const segmentTime = (timestamp:string) => timestamp.slice(11,16)
const formatDay = (date: string) => new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

function FlightLeg({ offer, from, to }: { offer: FlightOffer; from: string; to: string }) {
  return (
    <div className="flight-leg">
      <span className="flight-airport"><strong>{offer.departTime}</strong><small>{from}</small></span>
      <span className="flight-duration"><small>{duration(offer.durationMinutes)}</small><span aria-hidden /><small>{offer.stops ? offer.stops + ' stop' : 'Nonstop'}</small></span>
      <span className="flight-airport"><strong>{offer.arriveTime}</strong><small>{to}</small></span>
    </div>
  )
}

function SegmentTimeline({offer,reverse=false}:{offer:FlightOffer;reverse?:boolean}) {
  const segments=reverse?[...offer.segments].reverse():offer.segments
  return <ol className="flight-segments flight-timeline" aria-label="Flight segments">
    {segments.map((segment,index)=><li key={segment.flightNumber+'-'+index}>
      <div className="flight-timeline-stations">
        <strong>{reverse?segment.destination:segment.origin}</strong><ArrowRight size={16} aria-hidden/><strong>{reverse?segment.origin:segment.destination}</strong>
      </div>
      <div className="flight-timeline-metadata">{(!reverse||segments.length===1)&&<span>{segmentTime(segment.departAt)} to {segmentTime(segment.arriveAt)}</span>}<span>{segment.flightNumber} &middot; {segment.aircraft} &middot; {segment.cabin.replace(/_/g,' ')}</span></div>
      {index<segments.length-1 && <span className="flight-segment-connection">Connection at {reverse?segment.origin:segment.destination}</span>}
    </li>)}
  </ol>
}

export default function FlightJourney({ search, onSearch }: { search: SearchState; onSearch: (s: SearchState) => void }) {
  const [params, setParams] = useSearchParams()
  const [expanded, setExpanded] = useState('')
  const [openItinerary,setOpenItinerary] = useState<number[]>([])
  const [sort, setSort] = useState<'best' | 'price'>('best')
  const [direct, setDirect] = useState(false)
  const [carrier, setCarrier] = useState('')
  const [tool, setTool] = useState<Comparison | null>(null)
  const [comparisonDate,setComparisonDate] = useState('')
  const [comparisonOffset,setComparisonOffset] = useState(0)
  const [returnOffset,setReturnOffset] = useState(0)
  const [stayLength,setStayLength] = useState(1)
  const [provider, setProvider] = useState('')
  const [bookingExpanded,setBookingExpanded] = useState(false)
  const [ignoreExploreFilters,setIgnoreExploreFilters] = useState(false)
  const exploreFilters = ignoreExploreFilters ? undefined : search.exploreFilters
  const origin = airportCode(search.origin)
  const destination = airportCode(search.destination)
  const roundTrip = search.tripType === 'round_trip'
  const all = journeyOffers(destination, origin, search.depart, search.cabin, roundTrip?search.returnDate:undefined)
  const outbound = all.find(offer => offer.id === params.get('out'))
  const inbound = roundTrip && outbound ? all.find(offer => offer.id === params.get('back')) : undefined
  const returning = Boolean(outbound && roundTrip && !inbound)
  const summary = Boolean(outbound && !returning)
  const from = returning ? destination : origin
  const to = returning ? origin : destination
  const eligibleOffers = all.filter(offer => (!direct || !offer.stops) && (!exploreFilters || matchesExploreFilters(offer, exploreFilters)))
  const carriers = [...new Set(eligibleOffers.map(offer => offer.airlineCode))]
  const effectiveCarrier = carriers.includes(carrier) ? carrier : ''
  const rows = eligibleOffers.filter(offer => !effectiveCarrier || offer.airlineCode === effectiveCarrier)
    .sort((a, b) => sort === 'best' ? b.bestScore - a.bestScore : a.price - b.price)
  const fare = (amount: number) => currencySymbol(all[0]?.currency || 'USD') + amount
  const total = Math.max(outbound?.price || 0, inbound?.price || 0)
  const openComparison = (tab:Comparison) => {
    setComparisonDate(search.depart)
    setComparisonOffset(0)
    setReturnOffset(0)
    setStayLength(roundTrip ? Math.max(0,Math.round((Date.parse(search.returnDate)-Date.parse(search.depart))/86400000)) : 1)
    setTool(tab)
  }
  const minimumFor = (depart:string,returnDate?:string) => {
    const prices=journeyOffers(destination,origin,depart,search.cabin,returnDate)
      .filter(offer=>!exploreFilters || matchesExploreFilters(offer,exploreFilters)).map(offer=>offer.price)
    return prices.length ? Math.min(...prices) : undefined
  }
  const week = [-3,-2,-1,0,1,2,3]
  const dateChoices = tool ? week.map(delta => {
    const depart = shiftDate(search.depart, delta+comparisonOffset)
    const returnDate = roundTrip ? shiftDate(depart,stayLength) : ''
    return { depart, returnDate, price: minimumFor(depart,returnDate) }
  }) : []
  const graphCeiling = Math.max(1, ...dateChoices.map(date => date.price??0))
  const matrix = tool==='Date grid' && roundTrip
    ? week.map(delta=>{
      const returnDate=shiftDate(search.returnDate,delta+returnOffset)
      return {returnDate,quotes:dateChoices.map(({depart})=>({depart,price:returnDate>=depart?minimumFor(depart,returnDate):undefined}))}
    })
    : []
  const selectedReturn = tool && roundTrip && comparisonDate ? shiftDate(comparisonDate,stayLength) : ''
  const matrixBest = Math.min(...matrix.flatMap(row=>row.quotes.flatMap(cell=>cell.price===undefined?[]:[cell.price])))

  const fareOptions = [
    {name:'Standard',extra:0,description:'Basic simulated fare'},
    {name:'Flexible',extra:55,description:'Flexible simulated fare'},
    {name:'Standard plus',extra:75,description:'Additional simulated option'},
    {name:'Flexible plus',extra:105,description:'Additional simulated option'},
  ]

  const clearExploreFilters = () => {
    setIgnoreExploreFilters(true)
    const next = new URLSearchParams(params)
    for (const key of ['stops','budget','airline','alliance','maxHours','carryOn']) next.delete(key)
    setParams(next,{replace:true})
  }

  const setLegs = (out?:string,back?:string) => {
    const next=new URLSearchParams(params)
    next.delete('out')
    next.delete('back')
    next.delete('quote')
    if(out) next.set('out',out)
    if(back) next.set('back',back)
    setParams(next)
  }

  function choose(offer: FlightOffer) {
    setExpanded('')
    setOpenItinerary([])
    setBookingExpanded(false)
    if (returning && outbound) setLegs(outbound.id,offer.id)
    else setLegs(offer.id)
  }

  return (
    <div className="flight-journey">
      <header className="flight-journey-header">
        <div className="flight-route-title">{search.origin} <ArrowRight size={16} aria-hidden /> {search.destination}</div>
        <div className="flight-search-meta">
          <span>{formatDay(search.depart)}{roundTrip ? ' to ' + formatDay(search.returnDate) : ''}</span>
          <span>{roundTrip ? 'Round trip' : 'One way'}</span>
          <span className="flight-cabin">{search.cabin.replace(/_/g, ' ')}</span>
        </div>
        {summary ? <div className="flight-summary-rate"><strong>{fare(total)}</strong><small>{roundTrip?'Round-trip total':'Total'}</small></div>
          : <Link to="/flights"><ArrowLeft size={16} /> Edit search</Link>}
      </header>

      <section aria-labelledby="flight-stage-title">
        <div className="flight-stage">
          <h1 id="flight-stage-title">{summary ? 'Review your itinerary' : returning ? 'Choose a return flight' : 'Choose a departing flight'}</h1>
          {outbound && <button className="flight-secondary" onClick={() => {
            setLegs(inbound?outbound.id:undefined)
            setExpanded('')
          }}>{inbound ? 'Change return' : 'Change departure'}</button>}
        </div>

        {returning && outbound && (
          <div className="flight-chosen">
            <strong>Selected departure</strong>
            <span>{formatDay(search.depart)} · {outbound.departTime} {origin} to {outbound.arriveTime} {destination}</span>
            <small>{airlineName(outbound.airlineCode)} · {fare(outbound.price)}</small>
          </div>
        )}

        {summary && outbound ? <>
          <div className="flight-summary-layout">
            <section aria-label="Selected flights">
              <h2>Selected flights</h2>
              <div className="flight-summary-rows">
                {[outbound,inbound].map((offer,index)=>offer&&(
                  <article className="flight-summary-row" key={index}>
                    <button className="flight-summary-disclosure" aria-expanded={openItinerary.includes(index)} aria-controls={'itinerary-leg-'+index}
                      aria-label={index?'Return details':'Departure details'}
                      onClick={()=>setOpenItinerary(previous=>previous.includes(index)?previous.filter(value=>value!==index):[...previous,index])}>
                      <span className="flight-summary-icon"><Plane size={18} aria-hidden/></span>
                      <span><strong>{formatDay(index?search.returnDate:search.depart)} &middot; {offer.departTime}–{offer.arriveTime}</strong><small>{airlineName(offer.airlineCode)}</small></span>
                      <span>{duration(offer.durationMinutes)}<small>{index?destination:origin}–{index?origin:destination}</small></span>
                      <span>{offer.stops?offer.stops+' stop':'Nonstop'}<small>{offer.emissionsKg} kg CO₂e</small></span>
                      <ChevronDown size={18} aria-hidden/>
                    </button>
                    <div id={'itinerary-leg-'+index} className="flight-summary-segments" hidden={!openItinerary.includes(index)}>
                      <SegmentTimeline offer={offer} reverse={index===1}/>
                    </div>
                  </article>
                ))}
              </div>
            </section>
            <section aria-label="Booking options">
              <h2>Booking options</h2>
              <div className="flight-summary-side">
                <div className="flight-booking-heading"><strong>Book with {airlineName(outbound.airlineCode)}</strong><small>Demo fares · no purchase</small></div>
                <div className="flight-provider-list">
                  {fareOptions.slice(0,2).map(({name,extra,description})=>(
                    <article className="flight-provider flight-fare-card" key={name}>
                      <h3>{name}</h3><strong>{fare(total+extra)}</strong><small>{description}</small>
                      <button className="flight-primary" aria-label={'Continue with '+name} onClick={()=>setProvider(name)}>Continue</button>
                    </article>
                  ))}
                </div>
                <div id="flight-booking-options" className="flight-provider-list" hidden={!bookingExpanded}>
                  {fareOptions.slice(2).map(({name,extra,description})=>(
                    <article className="flight-provider flight-fare-card" key={name}>
                      <h3>{name}</h3><strong>{fare(total+extra)}</strong><small>{description}</small>
                      <button className="flight-primary" aria-label={'Continue with '+name} onClick={()=>setProvider(name)}>Continue</button>
                    </article>
                  ))}
                </div>
                <button className="flight-secondary flight-booking-more" type="button" aria-expanded={bookingExpanded}
                  aria-controls="flight-booking-options" onClick={()=>setBookingExpanded(!bookingExpanded)}>{bookingExpanded?'Hide additional booking options':'2 more booking options'} <ChevronDown size={15} aria-hidden="true"/></button>
              </div>
            </section>
          </div>
        </> : <>
          <div className="flight-toolbar">
            <div role="group" aria-label="Sort flights">
              <button className="flight-secondary" aria-pressed={sort === 'best'} onClick={() => setSort('best')}>Best</button>
              <button className="flight-secondary" aria-pressed={sort === 'price'} onClick={() => setSort('price')}>Cheapest</button>
              <button className="flight-secondary" aria-pressed={direct} onClick={() => setDirect(!direct)}>Nonstop only</button>
              {carriers.length > 1 && (
                <select className="flight-secondary" aria-label="Airline" value={effectiveCarrier} onChange={e => setCarrier(e.target.value)}>
                  <option value="">All airlines</option>
                  {carriers.map(code => <option key={code} value={code}>{airlineName(code)}</option>)}
                </select>
              )}
            </div>
            <div role="group" aria-label="Compare dates">
              <Link className="flight-secondary" to="/calendar"><CalendarDays size={16} /> Change dates</Link>
              {all.length > 0 && (['Date grid', 'Price graph'] as const).map(t => <button className="flight-secondary" key={t} onClick={() => openComparison(t)}>{t}</button>)}
            </div>
          </div>
          {exploreFilters && Object.values(exploreFilters).some(Boolean) && <button className="flight-secondary" onClick={clearExploreFilters}>Clear Explore filters</button>}
          {rows.length === 0 && <div className="flight-empty">
            <strong>{all.length ? 'No flights match these filters' : 'No sample flights for this route'}</strong>
            {all.length ? <button className="flight-secondary" onClick={() => { setDirect(false); setCarrier(''); clearExploreFilters() }}>Clear filters</button> : <Link to="/explore">Browse supported destinations</Link>}
          </div>}
          <div className="flight-list">
            {rows.map(offer => {
              const open = expanded === offer.id
              return (
                <article className={open ? 'flight-offer flight-offer-open' : 'flight-offer'} key={offer.id}>
                  {!outbound && params.get('quote')===offer.id && <p className="flight-quote-source">Selected in Explore</p>}
                  <header><span><Plane size={16} aria-hidden /> <strong>{airlineName(offer.airlineCode)}</strong></span><small>{offer.emissionsKg} kg CO2e &middot; {offer.carryOnAllowance??0} carry-on</small></header>
                  <div className="flight-offer-body">
                    <FlightLeg offer={offer} from={from} to={to} />
                    <span className="flight-price"><strong>{fare(returning ? Math.max(offer.price, total) : offer.price)}</strong><small>{roundTrip ? 'Round trip' : 'One way'}</small></span>
                  </div>
                  <div className="flight-offer-actions">
                    <button className="flight-secondary" aria-controls={'segments-' + offer.id} aria-expanded={open} onClick={() => setExpanded(open ? '' : offer.id)}>Flight details <ChevronDown size={16} /></button>
                    <button className="flight-primary" onClick={() => choose(offer)}>Select flight</button>
                  </div>
                  <div id={'segments-' + offer.id} hidden={!open}>{open && <><strong className="flight-expanded-date">{returning?'Return':'Departure'} &middot; {formatDay(returning?search.returnDate:search.depart)}</strong><SegmentTimeline offer={offer} reverse={returning}/></>}</div>
                </article>
              )
            })}
          </div>
        </>}
      </section>
      <Modal open={tool !== null} title="Price insights" panelClassName="flight-insight-modal" onClose={() => setTool(null)}
        footer={<div className="flight-compare-actions">
          <button className="flight-secondary" onClick={()=>setTool(null)}>Cancel</button>
          <button className="flight-primary" disabled={!comparisonDate || minimumFor(comparisonDate,selectedReturn)===undefined} onClick={()=>{
            setTool(null)
            onSearch({...search,depart:comparisonDate,returnDate:roundTrip?shiftDate(comparisonDate,stayLength):''})
          }}>OK</button>
        </div>}>
        <div className="flight-compare-tabs" role="tablist" aria-label="Price insights">
          {(['Date grid','Price graph'] as const).map(t=><button type="button" key={t} id={t==='Date grid'?'fare-tab-dates':'fare-tab-graph'}
            role="tab" aria-selected={tool===t} aria-controls="fare-comparison-panel" onClick={()=>setTool(t)}
            onKeyDown={event=>{if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;event.preventDefault();
              const next=t==='Date grid'?'Price graph':'Date grid';setTool(next);document.getElementById(next==='Date grid'?'fare-tab-dates':'fare-tab-graph')?.focus()}}
            >{t==='Date grid'?'Dates':t}</button>)}
        </div>
        <div role="tabpanel" id="fare-comparison-panel" aria-labelledby={tool==='Date grid'?'fare-tab-dates':'fare-tab-graph'}>
          <div className="flight-compare-controls">
            {roundTrip&&tool==='Price graph'&&<div><button className="flight-secondary" aria-label="Reduce stay by one day" disabled={stayLength<=0} onClick={()=>setStayLength(stayLength-1)}>-</button>
              <span>{stayLength}-day trip</span><button className="flight-secondary" aria-label="Extend stay by one day" disabled={stayLength>=30} onClick={()=>setStayLength(stayLength+1)}>+</button></div>}
            <div><span>{tool==='Date grid'?'Departure':'Departure week'}</span>
              <button className="flight-secondary" aria-label="Earlier departure week" onClick={()=>setComparisonOffset(comparisonOffset-7)}><ChevronLeft size={16}/></button>
              <button className="flight-secondary" aria-label="Later departure week" onClick={()=>setComparisonOffset(comparisonOffset+7)}><ChevronRight size={16}/></button></div>
            {!!matrix.length && <div><span>Return</span><button className="flight-secondary" aria-label="Earlier return week" onClick={()=>setReturnOffset(returnOffset-7)}><ChevronLeft size={16}/></button>
              <button className="flight-secondary" aria-label="Later return week" onClick={()=>setReturnOffset(returnOffset+7)}><ChevronRight size={16}/></button></div>}
          </div>
          <p className="flight-compare-picked">Selected departure: {comparisonDate}{roundTrip&&comparisonDate?' to '+shiftDate(comparisonDate,stayLength):''}</p>
          {matrix.length>0 ? <div className="flight-matrix-scroll" tabIndex={0} aria-label="Scrollable date matrix">
            <table className="flight-matrix" aria-label="Fares by departure and return date">
              <thead><tr><th scope="col">Return</th>{dateChoices.map(({depart})=><th scope="col" key={depart} data-axis={depart===comparisonDate}>{formatDay(depart)}</th>)}</tr></thead>
              <tbody>{matrix.map(({returnDate,quotes})=><tr key={returnDate} data-axis={returnDate===selectedReturn}>
                <th scope="row">{formatDay(returnDate)}</th>
                {quotes.map(({depart,price})=><td key={depart} data-axis={depart===comparisonDate}>
                  <button type="button" disabled={price===undefined} aria-pressed={depart===comparisonDate&&returnDate===selectedReturn}
                    data-best={price!==undefined&&price===matrixBest}
                    aria-label={depart+' to '+returnDate+(price===undefined?', unavailable':', '+fare(price))}
                    onClick={()=>{setComparisonDate(depart);setStayLength((Date.parse(returnDate)-Date.parse(depart))/86400000)}}>
                    {price===undefined?'–':fare(price)}
                  </button>
                </td>)}
              </tr>)}</tbody>
            </table>
          </div> : <div className={tool === 'Date grid' ? 'flight-date-grid' : 'flight-price-graph'}>
            {dateChoices.map(date => (
              <button className="flight-secondary" key={date.depart} aria-pressed={date.depart === comparisonDate} disabled={date.price===undefined}
                onClick={()=>setComparisonDate(date.depart)}>
                <span>{date.depart}</span>
                {tool === 'Price graph' && date.price!==undefined && <meter aria-label="Fare" min={0} max={graphCeiling} value={date.price} />}
                <b>{date.price===undefined?'Unavailable':fare(date.price)}</b>
              </button>
            ))}
          </div>}
        </div>
      </Modal>
      <Modal open={Boolean(provider)} title={provider + ' booking option'} onClose={() => setProvider('')}>
        <p>These fares are for demonstration. Booking ends here.</p>
      </Modal>
    </div>
  )
}




