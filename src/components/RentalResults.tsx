import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { House, X, Bath, BedDouble, Bookmark, Check, ChevronLeft, ChevronRight, Image as Photo, Info, MapPin, Star, Users } from 'lucide-react'
import StayMap from './StayMap'
import RentalToolbar, { rentalFilterKeys } from './RentalToolbar'
import type { RentalSearch } from './RentalPriceRange'
import type { ViewBounds } from './TravelMap'
import { money, useApi, type Groups, type Page } from '../services/api'
import type { StayDetail, StaySummary } from '../services/stays'
import { googleTravelLinks } from '../services/travelLinks'
import './rental-results.css'

type Query=RentalSearch
type Props={onCurrency?:()=>void;params:URLSearchParams;query:Query;city:string;groups:Groups['groups'];data?:Page<StaySummary>;loading:boolean;error?:string;retry:()=>void;update:(changes:Record<string,string>)=>void;href:(s:StaySummary,tab?:string)=>string;back:string;saved:string[];toggleSave:(id:string)=>void}
const propertyNouns:Record<string,string>={apartments:'Apartment',bungalows:'Bungalow',cabins:'Cabin',cottages:'Cottage',houseboats:'Houseboat',houses:'House',villas:'Villa'}
const emptyRows:StaySummary[]=[]
const readable=(code:string)=>code.replace(/_/g,' ').replace(/^./,s=>s.toUpperCase())

function RentalPhoto({item,query,url,back}: {item:StaySummary;query:Query;url:string;back:string}){
  const [index,setIndex]=useState(0)
  const [visible,setVisible]=useState(false)
  const gallery=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setVisible(true);observer.disconnect()}
    },{rootMargin:'160px'})
    observer.observe(gallery.current!)
    return ()=>observer.disconnect()
  },[])
  const detail=useApi<StayDetail>(visible?'/stays/'+encodeURIComponent(item.id)+'/detail':null,query)
  const photos=Array.from(new Set([item.coverImageUrl,...(detail.data?.photos??[]).map(p=>p.url)].filter((s):s is string=>!!s)))
  const actual=index<photos.length?index:0
  function move(delta:number){setIndex((actual+photos.length+delta)%photos.length)}
  return <div ref={gallery} className="rr-gallery">
    <Link className="stay-card-media rr-image" to={url} state={{stayBack:back}} aria-label={'Photos for '+item.name}>{photos.length?<img src={photos[actual]} alt=""/>:<Photo/>}</Link>
    {photos.length>1&&<>
      <div className="rr-photo-controls"><button aria-label="Previous photo" onClick={()=>move(-1)}><ChevronLeft/></button><button aria-label="Next photo" onClick={()=>move(1)}><ChevronRight/></button></div>
      <div className="rr-dots" role="group" aria-label="Listing photos">{photos.map((photo,i)=><button key={photo} aria-label={'Photo '+(i+1)+' of '+photos.length} aria-pressed={i===actual} onClick={()=>setIndex(i)}/>)}</div>
    </>}
    {detail.error&&<button className="rr-retry" onClick={detail.retry}>Reload photos</button>}
  </div>
}

function ResultsInfo({currency}:{currency:string}){
  const [open,setOpen]=useState(false)
  const anchor=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const dismiss=()=>{setOpen(false);trigger.current?.focus()}
  useEffect(()=>{
    if(!open)return
    const outside=(e:PointerEvent)=>{if(!anchor.current?.contains(e.target as Node))setOpen(false)}
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')dismiss()}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',escape)
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
  },[open])
  return <div className="rr-info-anchor" ref={anchor} onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
    <button className="rr-about" ref={trigger} aria-label="About these results" aria-expanded={open} aria-haspopup="dialog" onClick={()=>setOpen(!open)}><Info size={18}/></button>
    {open&&<div className="rr-explainer" role="dialog" aria-label="About these results">
      <button aria-label="Close explanation" onClick={dismiss}><X size={18}/></button>
      <p>These vacation rentals match your destination, dates, guests and selected filters.</p>
      <p>Prices show the nightly rate in {currency}. Open a property to see the total for your stay.</p>
      <p>Listings, rates and guest reviews come from FlightDemo’s simulated inventory. The star beside each score shows the guest rating. The number in parentheses is the review count.</p>
    </div>}
  </div>
}

export default function RentalResults({onCurrency,params,query,city,groups,data,loading,error,retry,update,href,back,saved,toggleSave}:Props){
  const navigate=useNavigate()
  useLayoutEffect(()=>{if(data)window.scrollTo(0,Number(sessionStorage.getItem('rental-y:'+back)??0))},[back,!!data])
  useEffect(()=>{const remember=()=>sessionStorage.setItem('rental-y:'+back,String(window.scrollY));window.addEventListener('scroll',remember,{passive:true});return ()=>window.removeEventListener('scroll',remember)},[back])
  const [highlight,highlightRow]=useState('')
  const bounds=useRef<ViewBounds>()
  const [track,setTrack]=useState(params.has('mapBounds'))
  const rows=data?.items??emptyRows
  const markers=useMemo(()=>rows.map(r=>({id:r.id,label:r.name,price:money(r.nightlyPrice),...r.location})),[rows])
  const filterActive=rentalFilterKeys.some(k=>params.has(k))
  const labels=Object.fromEntries(groups.flatMap(g=>g.options.map(o=>[o.code,o.label])))
  const size=data?.pageSize??12,total=data?.total??0
  const applyBounds=(b:ViewBounds)=>{const s=[b.north,b.south,b.west,b.east].map(x=>x.toFixed(5)).join(',');if(params.get('mapBounds')!==s)update({mapBounds:s})}
  const goPage=(page:number)=>{update({stayPage:String(page)});window.scrollTo(0,0)}
  const fact=(icon:ReactNode,text:string)=><li key={text}>{icon}{text}</li>
  return <div className="results-layout stays-layout rr-layout">
    <section className="rr-list" aria-label="Vacation rental results">
      <RentalToolbar query={query} params={params} cityId={query.cityId} groups={groups} depart={query.checkIn} returnDate={query.checkOut} adults={query.adults} children={query.children} update={update}/>
      <div className="rr-body"><div className="rr-heading"><div><h1>{city || 'Vacation rentals'}</h1><p aria-live="polite">{loading?'Searching rentals…':total+' vacation rentals'}</p></div>
        <aside>{filterActive&&<button onClick={()=>update(Object.fromEntries(rentalFilterKeys.map(k=>[k,''])))}>Clear filters</button>}<ResultsInfo currency={query.currency}/></aside>
      </div>
      {error?<p role="alert">{error} <button onClick={retry}>Retry</button></p>:!loading&&!rows.length?<p role="status">No matching properties.</p>:null}
      {rows.map(r=><article key={r.id} className="rr-card" aria-label={r.name} data-highlighted={highlight===r.id} onMouseEnter={()=>highlightRow(r.id)} onMouseLeave={()=>highlightRow('')} onFocus={()=>highlightRow(r.id)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))highlightRow('')}}>
        <div className="rr-media"><RentalPhoto item={r} query={query} url={href(r)} back={back}/>
        <button className="rr-bookmark" aria-label={'Save '+r.name} aria-pressed={saved.includes(r.id)} onClick={()=>toggleSave(r.id)}><Bookmark size={16} fill={saved.includes(r.id)?'currentColor':'none'}/></button></div>
        <div className="rr-info"><div className="rr-card-head">
          <h2><Link to={href(r)} state={{stayBack:back}}>{r.name}</Link></h2>
          <div className="rr-night"><strong data-testid="nightly-price" aria-label={'Nightly price: '+money(r.nightlyPrice)}>{money(r.nightlyPrice)}</strong></div>
        </div><div className="rr-meta">{r.rating!=null&&<span>{r.rating} <Star size={13} fill="currentColor" aria-hidden="true"/>{r.reviewCount!=null&&' ('+r.reviewCount.toLocaleString()+')'}</span>}</div>
        <ul className="rr-facts">
          {r.propertyType&&fact(<House/>,propertyNouns[r.propertyType.toLowerCase()]??readable(r.propertyType))}
          {r.sleeps!=null&&fact(<Users/>,'Sleeps '+r.sleeps)}
          {r.bedrooms!=null&&fact(<BedDouble/>,r.bedrooms+(r.bedrooms===1?' bedroom':' bedrooms'))}
          {r.bathrooms!=null&&fact(<Bath/>,r.bathrooms+(r.bathrooms===1?' bath':' baths'))}
          {r.amenityCodes.slice(0,5).map(code=>fact(<Check/>,labels[code]??readable(code)))}
        </ul><div className="rr-rate">
        <div>{params.get('source')==='explore'&&r.nightlyPrice&&<Link className="rr-compare" to={href(r,'Prices')} state={{stayBack:back}}>Compare prices</Link>}
        <Link className="rr-details" to={href(r)} state={{stayBack:back}}>View details</Link></div></div></div>
      </article>)}
      {data&&total>0&&<nav aria-label="Property pages" className="rr-pagination"><span>{(query.page-1)*size+1}–{Math.min(query.page*size,total)} of {total} rentals</span>
        {total>size&&<><button disabled={query.page<=1} onClick={()=>goPage(query.page-1)}>Previous</button><button disabled={query.page*size>=total} onClick={()=>goPage(query.page+1)}>Next</button></>}</nav>}
      <footer className="rr-footer"><div><MapPin size={14}/>{city}{onCurrency&&<button onClick={onCurrency}>Currency · {query.currency}</button>}</div><nav aria-label="Travel resources">{googleTravelLinks.map(([name,url])=><a key={name} href={url} target="_blank" rel="noreferrer">{name==='About'?'About Google Travel':name}</a>)}</nav></footer></div>
    </section>
    <StayMap key={query.cityId} kind="rental" label="Vacation rentals map" markers={markers} highlighted={highlight} onHighlight={highlightRow} onBounds={b=>{bounds.current=b;if(track)applyBounds(b)}} onSelect={id=>{const item=rows.find(r=>r.id===id);if(item)navigate(href(item),{state:{stayBack:back}})}}>
      <label className="rr-map-update"><input type="checkbox" checked={track} onChange={e=>{setTrack(e.target.checked);if(e.target.checked&&bounds.current)applyBounds(bounds.current);else update({mapBounds:''})}}/>Search as map moves</label>
    </StayMap>
  </div>
}
