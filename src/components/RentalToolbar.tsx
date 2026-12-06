import { useEffect, useRef, useState } from 'react'
import { Bath, CalendarDays, ChevronDown, ChevronRight, ChevronLeft, House, Search, SlidersHorizontal, Star, Users, Wallet, Wifi, X, ArrowDownUp, Snowflake, PawPrint, Waves, CookingPot, Flame, Dumbbell, Baby, Trees, Laptop, Shirt, Minus, Plus, Check } from 'lucide-react'
import RentalPriceRange, {formatLimit, type RentalSearch} from './RentalPriceRange'
import RentalCalendar from './RentalCalendar'
import PlaceInput from './PlaceInput'
import type { Groups } from '../services/api'

const sections = [
  {name:'Price', icon:Wallet, keys:['minNightlyPrice','maxNightlyPrice']},
  {name:'Property type', icon:House, keys:['propertyTypes']},
  {name:'Guest rating', icon:Star, keys:['minRating']},
  {name:'Rooms', icon:Bath, keys:['minBedrooms','minBathrooms']},
  {name:'Amenities', icon:Wifi, keys:['amenityCodes']},
  {name:'Sort by', icon:ArrowDownUp, keys:['staySort']}
]
export const rentalFilterKeys = sections.flatMap(s=>s.keys)
const roomLabels={minBedrooms:'Bedrooms',minBathrooms:'Bathrooms'}
const amenityIcons:Record<string,typeof Wifi>={wifi:Wifi,wi_fi:Wifi,air_conditioning:Snowflake,pet_friendly:PawPrint,pool:Waves,kitchen:CookingPot,fireplace:Flame,fitness_centre:Dumbbell,fitness_center:Dumbbell,child_friendly:Baby,cot:Baby,patio_or_deck:Trees,outdoor_grill:Flame,workspace:Laptop,washer:Shirt,hot_tub:Bath}
const panelWidth:Record<string,number>={'All filters':368,Price:332,'Property type':276,'Guest rating':354,Rooms:264,Amenities:350,'Sort by':260,Guests:260,Dates:616}
const sorts=[['relevance','Relevance'],['price_asc','Lowest price'],['rating_desc','Highest rating'],['reviews_desc','Most reviewed']]
const dateLabel=(value:string)=>new Date(value+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
type Props={query:RentalSearch;params:URLSearchParams; groups:Groups['groups']; cityId:string; depart:string; returnDate:string; adults:number; children:number; update:(values:Record<string,string>)=>void}

export default function RentalToolbar({query,params,groups,cityId,depart,returnDate,adults,children,update}:Props){
  const [panel,setPanel]=useState('')
  const [expanded,setExpanded]=useState(false)
  const [anchor,setAnchor]=useState({left:14,top:0})
  const [draft,setDraft]=useState<Record<string,string>>({})
  const bar=useRef<HTMLDivElement>(null)
  const chips=useRef<HTMLDivElement>(null)
  const [overflow,setOverflow]=useState({left:false,right:false})
  useEffect(()=>{
    const el=chips.current!
    const measure=()=>setOverflow({left:el.scrollLeft>2,right:el.scrollLeft+el.clientWidth<el.scrollWidth-2})
    const resize=new ResizeObserver(measure);resize.observe(el)
    el.addEventListener('scroll',measure,{passive:true});measure()
    return ()=>{resize.disconnect();el.removeEventListener('scroll',measure)}
  },[])
  const trigger=useRef<HTMLButtonElement|null>(null)
  const box=useRef<HTMLFormElement>(null)
  const close=(restore=false)=>{setPanel('');if(restore)trigger.current?.focus()}
  useEffect(()=>{
    if(!panel)return
    box.current?.querySelector<HTMLElement>('button')?.focus({preventScroll:true})
    const outside=(e:PointerEvent)=>{if(!box.current?.contains(e.target as Node)&&!(e.target as Element).closest('[data-rental-trigger]'))close()}
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();close(true)}}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',escape)
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
  },[panel])
  function open(name:string,button:HTMLButtonElement){
    if(name===panel){close(true);return}
    setExpanded(false)
    const rect=button.getBoundingClientRect(), container=bar.current!.getBoundingClientRect()
    setAnchor({left:Math.max(12,rect.left-container.left),top:rect.bottom-container.top+5})
    trigger.current=button
    setDraft({...Object.fromEntries(params),depart,returnDate,adults:String(adults),children:String(children)})
    setPanel(name)
  }
  const direct=panel==='Price'||panel==='Property type'
  const live=panel!=='Dates'&&panel!=='Guests'
  function setFilters(values:Record<string,string>,dismiss=false){
    setDraft(prev=>({...prev,...values}))
    if(live)update(values)
    if(dismiss)close(true)
  }
  const put=(key:string,value:string)=>setFilters({[key]:value},panel==='Property type')
  const min=params.get('minNightlyPrice'),max=params.get('maxNightlyPrice')
  const propertyGroup=groups.find(g=>g.key==='propertyTypes')
  function chip(name:string){
    if(name==='Price'){
      const fmt=(v:string)=>formatLimit(Number(v),query.currency)
      if(min&&max)return fmt(min)+' – '+fmt(max)
      if(min)return fmt(min)+' and up'
      if(max)return 'Up to '+fmt(max)
    }
    if(name==='Property type'&&params.has('propertyTypes')){
      const selected=params.get('propertyTypes')!.split(',')
      return selected.length===1?(propertyGroup?.options.find(o=>o.code===selected[0])?.label??name):selected.length+' property types'
    }
    if(name==='Sort by')return sorts.find(([v])=>v===params.get('staySort'))?.[1]??name
    if(name==='Guest rating'&&params.has('minRating'))return params.get('minRating')+'+ rating'
    if(name==='Rooms'&&(params.has('minBedrooms')||params.has('minBathrooms')))return ['minBedrooms','minBathrooms'].filter(k=>params.has(k)).map(k=>params.get(k)+'+ '+(k==='minBedrooms'?'bedrooms':'bathrooms')).join(', ')
    if(name==='Amenities'&&params.get('amenityCodes')){const codes=params.get('amenityCodes')!.split(',');return codes.length===1?(groups.find(g=>g.key==='amenityCodes')?.options.find(o=>o.code===codes[0])?.label??name):codes.length+' amenities'}
    return name
  }
  const keys=panel==='Dates'?['depart','returnDate']:panel==='Guests'?['adults','children']:panel==='All filters'?rentalFilterKeys:sections.find(s=>s.name===panel)?.keys??[]
  const invalidPrice=keys.includes('minNightlyPrice')&&!!draft.minNightlyPrice&&!!draft.maxNightlyPrice&&Number(draft.minNightlyPrice)>Number(draft.maxNightlyPrice)
  const invalidDates=panel==='Dates'&&(!draft.depart||!draft.returnDate||draft.depart>=draft.returnDate)
  const invalidGuests=panel==='Guests'&&Number(draft.adults)+Number(draft.children)>9
  const problem=invalidDates?'Check-out must be after check-in.':invalidPrice?'The maximum price must cover the minimum.':invalidGuests?'Choose up to nine guests.':''
  function control(key:string){
    if(key==='maxNightlyPrice')return null
    if(key==='minNightlyPrice')return <RentalPriceRange key={key} query={query}
      limits={{minNightlyPrice:min??'',maxNightlyPrice:max??''}}
      onCommit={(values,method)=>setFilters(values,panel==='Price'&&method==='pointer')}/>
    const group=groups.find(g=>g.key===key)
    if(!group&&(key==='propertyTypes'||key==='amenityCodes'))return <p key={key} role="status">Loading options…</p>
    if(group){
      const values=((live?params.get(key):draft[key])??'').split(',').filter(Boolean)
      const priority=['apartments','houses','villas']
      const rank=(label:string)=>{const i=priority.indexOf(label.toLowerCase());return i===-1?priority.length:i}
      const options=key==='propertyTypes'?[...group.options].sort((a,b)=>rank(a.label)-rank(b.label)):group.options
      const limit=key==='propertyTypes'?3:4
      const fold=key==='propertyTypes'&&panel!=='All filters'&&options.length>limit
      const shown=fold&&!expanded?options.slice(0,limit):options
      return <div className={'rr-options '+(key==='amenityCodes'?'rr-amenities':'rr-types')} key={key}>{shown.map(o=>{const Icon=amenityIcons[o.code]??Check;return <label key={o.code}><input type="checkbox" checked={values.includes(o.code)} onChange={()=>put(key,(values.includes(o.code)?values.filter(x=>x!==o.code):[...values,o.code]).join(','))}/>{key==='amenityCodes'&&<Icon size={17} aria-hidden="true"/>}{o.label}</label>})}{fold&&<button type="button" className="rr-more" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Show less':'View more'}</button>}</div>
    }
    if(key==='staySort')return <div className="rr-options" key={key}>{sorts.map(([code,label])=><label key={code}><input type="radio" name="rental-sort" checked={(draft.staySort||'relevance')===code} onChange={()=>put(key,code==='relevance'?'':code)}/>{label}</label>)}</div>
    if(key==='minRating')return <div key={key} className="rr-options rr-ratings">{Array.from(new Set(['','3.5','4','4.5',draft[key]??''])).map(v=><label key={v}><input type="radio" name="rental-rating" checked={(draft[key]??'')===v} onChange={()=>put(key,v)} aria-label={v?Number(v).toFixed(1)+'+ guest rating':'Any'}/>{v&&<Star size={13} fill="currentColor"/>}{v?Number(v).toFixed(1)+'+':'Any'}</label>)}</div>
    if(key==='minBedrooms'||key==='minBathrooms')return <label key={key} className="rr-room">{roomLabels[key]}<select aria-label={roomLabels[key]} value={draft[key]??''} onChange={e=>put(key,e.target.value)}>{Array.from(new Set(['','1','2','3','4','5',draft[key]??''])).map(v=><option key={v} value={v}>{(v||'0')+'+'}</option>)}</select></label>
    if(key==='adults'||key==='children'){
      const label=key==='adults'?'Adults':'Children', value=Number(draft[key]||0),minimum=key==='adults'?1:0
      return <div className="rr-counter" key={key}><span>{label}</span><button aria-label={'Remove '+label.toLowerCase()} disabled={value<=minimum} type="button" onClick={()=>put(key,String(value-1))}><Minus size={16}/></button><output aria-label={label}>{value}</output><button aria-label={'Add '+label.toLowerCase()} disabled={Number(draft.adults)+Number(draft.children)>=9} type="button" onClick={()=>put(key,String(value+1))}><Plus size={16}/></button></div>
    }
    return null
  }
  const buttonProps=(name:string)=>({'data-rental-trigger':true,'aria-haspopup':'dialog' as const,'aria-expanded':panel===name,onClick:(e:React.MouseEvent<HTMLButtonElement>)=>open(name,e.currentTarget)})
  return <div className="rr-toolbar" ref={bar}>
    <div className="rr-query">
      <div className="rr-place"><Search size={17}/><PlaceInput label="Destination" value={cityId} displayName clearable kind="city" onSelect={v=>{close();update({cityId:v,city:'',destination:v})}}/></div>
      <button {...buttonProps('Dates')}><CalendarDays size={17}/><span>{dateLabel(depart)} – {dateLabel(returnDate)}</span></button>
      <button aria-label={'Guests, '+(adults+children)} {...buttonProps('Guests')}><Users size={17}/>{adults+children}<ChevronDown size={13}/></button>
    </div>
    <div className="rr-chip-wrap">
      {overflow.left&&<button type="button" aria-label="Previous filters" className="rr-scroll prev" onClick={()=>chips.current?.scrollBy({left:-220,behavior:'smooth'})}><ChevronLeft size={16}/></button>}
    <div ref={chips} className="rr-chips" aria-label="Rental filters">
      <button {...buttonProps('All filters')}><SlidersHorizontal size={15}/>All filters</button>
      {sections.map(({name,icon:Icon,keys})=><button key={name} data-active={keys.some(k=>!!params.get(k))} {...buttonProps(name)}><Icon size={14}/>{chip(name)}<ChevronDown size={12}/></button>)}
    </div>
      {overflow.right&&<button type="button" aria-label="More filters" className="rr-scroll next" onClick={()=>chips.current?.scrollBy({left:220,behavior:'smooth'})}><ChevronRight size={16}/></button>}
    </div>
    {panel&&<form className="rr-popover" data-panel={panel} style={{width:'min('+panelWidth[panel]+'px, calc(100% - 24px))',left:'clamp(12px, '+anchor.left+'px, max(12px, 100% - '+(panelWidth[panel]+12)+'px))',top:anchor.top}} ref={box} role="dialog" aria-label={panel} onSubmit={e=>{
      e.preventDefault();if(problem||live)return
      const values=Object.fromEntries(keys.map(k=>[k,draft[k]??'']))
      if(panel==='Guests')Object.assign(values,{infantsInSeat:'',infantsOnLap:''})
      update(values);close(true)
    }}>
      <header><strong>{panel==='All filters'?'Filters':panel}</strong><button type="button" aria-label="Close" onClick={()=>close(true)}><X size={17}/></button></header>
      <div className="rr-fields">{panel==='Dates'?<RentalCalendar dates={{depart:draft.depart,returnDate:draft.returnDate}} onChange={next=>setDraft(prev=>({...prev,...next}))}/>:panel==='All filters'?[sections[5],...sections.slice(0,5)].map(s=><fieldset key={s.name}><legend>{s.name}</legend>{s.keys.map(control)}</fieldset>):keys.map(control)}</div>
      {problem&&<p role="alert">{problem}</p>}
      <footer>{keys.some(k=>rentalFilterKeys.includes(k))&&<button type="button" disabled={keys.every(k=>!(live?params.get(k):draft[k]))} onClick={()=>setFilters(Object.fromEntries(keys.map(k=>[k,''])),direct)}>Clear</button>}
      {live?(panel==='All filters'&&<button type="button" onClick={()=>close(true)}>Done</button>):<><button type="button" onClick={()=>close(true)}>Cancel</button><button className="rr-primary" disabled={!!problem}>Done</button></>}</footer>
    </form>}
  </div>
}
