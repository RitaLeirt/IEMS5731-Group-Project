import type {StayLocation} from '../services/stays'
import {useId,useState,type ReactNode} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {MapPin,Star} from 'lucide-react'
import StayMap from './StayMap'
import type {TravelMapMarker} from './TravelMap'

type Listing = TravelMapMarker & {image:string;href:string;rating?:number|null;reviewCount?:number|null;hotelClass?:number|null}
type Props = {kind:'hotel'|'rental';label:string;city:string;back:string;items:Listing[];property:TravelMapMarker;children:ReactNode}
export function StayDetailFrame({kind,label,city,back,items,property,children}:Props){
  const navigate=useNavigate()
  const id=property.id
  const markers=items.some(item=>item.id===id)?items:[...items,property]
  return <div className="stay-split">
    <aside className="stay-split-list" aria-label={label+' in '+city}>
      <Link className="stay-split-search" to={back}><MapPin size={16}/> {city} <span>Change search</span></Link>
      <h2>{label} in {city}</h2>
      {items.map(item=><Link key={item.id} to={item.href} state={{stayBack:back}} aria-current={item.id===id?'page':undefined} className="stay-split-item">
        {item.image&&<img src={item.image} alt=""/>}<span><strong>{item.label}</strong>
          <small>{item.price} / night</small>
          {kind==='hotel'&&(item.rating!=null||item.hotelClass!=null)&&<small className="stay-split-rating">
            {item.rating!=null&&<><Star size={12} aria-hidden="true" fill="currentColor"/> {item.rating.toFixed(1)}
              {item.reviewCount!=null&&' ('+item.reviewCount+')'}</>}
            {item.hotelClass!=null&&<span>{item.hotelClass}-star hotel</span>}
          </small>}
        </span>
      </Link>)}
    </aside>
    {children}
    <aside className="stay-split-map" aria-label="Map of nearby listings">
      <StayMap key={city} kind={kind} label={label+' map'} markers={markers} selected={id} focusSelected={kind==='hotel'}
        onSelect={key=>{const item=items.find(value=>value.id===key);if(item&&key!==id)navigate(item.href,{state:{stayBack:back}})}} />
    </aside>
  </div>
}

export function StayDetailTabs({tabs,active,onSelect,children}:{tabs:string[];active:string;onSelect:(name:string)=>void;children:ReactNode}){
  const id=useId()
  return <>
    <nav className="stay-detail-nav" aria-label="Property sections" role="tablist">
      {tabs.map((name,index)=><button type="button" role="tab" key={name} id={id+'-'+name}
        aria-selected={active===name} aria-controls={id+'-content'} tabIndex={active===name?0:-1}
        onClick={()=>onSelect(name)} onKeyDown={event=>{
          if(event.key!=='ArrowRight'&&event.key!=='ArrowLeft')return
          event.preventDefault()
          const next=tabs[(index+(event.key==='ArrowRight'?1:tabs.length-1))%tabs.length]
          onSelect(next)
          document.getElementById(id+'-'+next)?.focus()
        }}>{name}</button>)}
    </nav>
    <div role="tabpanel" id={id+'-content'} aria-labelledby={id+'-'+active}>{children}</div>
  </>
}

export function StayPropertyPage({name,price,action,onAction,children}:{name:string;price:string;action:string;onAction:()=>void;children:ReactNode}){
  return <div className="stay-property-page">
    {children}
    <footer className="stay-property-bar">
      <strong>{name}</strong>{price&&<span>{price} / night</span>}
      <button className="primary-btn" onClick={onAction}>{action}</button>
    </footer>
  </div>
}

export function StayLocationMap({marker,kind,nearby=[]}:{marker:TravelMapMarker;kind:'hotel'|'rental';nearby?:TravelMapMarker[]}){
  const property={...marker,price:nearby.length ? undefined : marker.price,role:'property' as const}
  return <div className="stay-location-map"><StayMap key={marker.id} kind={kind} label="Property location map"
    markers={[property,...nearby]} selected={marker.id} location/></div>
}

const categoryLabels:Record<string,string> = {sight:'Sights',restaurant:'Restaurants',airport:'Airports',transit:'Transit',transport:'Transport'}
const categoryLabel=(category:string)=>categoryLabels[category]??category.charAt(0).toUpperCase()+category.slice(1).replace(/_/g,' ')
const distanceLabel=(value:number)=>value<1000?value+' m':(value/1000).toLocaleString('en',{maximumFractionDigits:1})+' km'

export function StayNearby({marker,kind,location,groupCategories}:{kind:'hotel'|'rental';marker:TravelMapMarker;location:StayLocation|null;groupCategories:boolean}){
  const id=useId()
  const [category,setCategory]=useState('')
  const nearby=location?.nearby??[]
  const categories=[...new Set(nearby.map(place=>place.category))]
  const active=categories.includes(category)?category:categories[0]
  const places=groupCategories?nearby.filter(place=>place.category===active):nearby
  const markers=places.flatMap(place=>place.location?[{
    id:place.id,label:place.name,...place.location,role:'nearby' as const,category:place.category,distanceMeters:place.distanceMeters??undefined,price:place.distanceMeters==null?undefined:distanceLabel(place.distanceMeters)
  }]:[])
  return <section className="stay-nearby">
    <h3>Nearby places</h3>
    {location?.neighborhood&&<p>{location.neighborhood}</p>}
    {location?.summary&&<p>{location.summary}</p>}
    {location?.score!=null&&<p>{location.score} / 5 location score</p>}
    <StayLocationMap kind={kind} marker={marker} nearby={markers}/>
    {!!categories.length&&groupCategories&&<div className="stay-nearby-tabs" role="tablist" aria-label="Nearby places">
      {categories.map((option,index)=><button type="button" key={option} role="tab" id={id+'-'+option}
        aria-controls={id+'-places'} aria-selected={active===option} tabIndex={active===option?0:-1}
        onClick={()=>setCategory(option)} onKeyDown={event=>{
          if(event.key!=='ArrowRight'&&event.key!=='ArrowLeft')return
          event.preventDefault()
          const next=categories[(index+(event.key==='ArrowRight'?1:categories.length-1))%categories.length]
          setCategory(next)
          document.getElementById(id+'-'+next)?.focus()
        }}>{categoryLabel(option)}</button>)}
    </div>}
    {places.length?<ul className="stay-nearby-list" id={id+'-places'} role={groupCategories?'tabpanel':undefined} aria-labelledby={groupCategories?id+'-'+active:undefined}>{places.map(place=><li key={place.id}>
      <span>{place.name}</span>{place.distanceMeters!=null&&<small>{distanceLabel(place.distanceMeters)}</small>}
    </li>)}</ul>:<p>No nearby place data.</p>}
  </section>
}
