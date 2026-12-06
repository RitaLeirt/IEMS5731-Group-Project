import {useEffect,useRef,useState} from 'react'
import TravelMap,{type TravelMapMarker} from './TravelMap'

type Props = {
  markers:TravelMapMarker[]
  kind:'hotel'|'rental'
  label:string
  selected?:string
  onSelect?:(id:string)=>void
  location?:boolean
  focusSelected?:boolean
}

export default function StayMap({markers,kind,label,selected,onSelect,location=false,focusSelected=false}:Props){
  const panel=useRef<HTMLElement>(null)
  const [fullscreen,setFullscreen]=useState(false)
  useEffect(()=>{
    const syncFullscreen=()=>setFullscreen(document.fullscreenElement===panel.current)
    document.addEventListener('fullscreenchange',syncFullscreen)
    return ()=>document.removeEventListener('fullscreenchange',syncFullscreen)
  },[])
  const toggle=()=>{
    const result=fullscreen?document.exitFullscreen():panel.current?.requestFullscreen()
    void result?.catch(()=>{})
  }
  return <section ref={panel} className="stay-map" aria-label={label}>
    <TravelMap markers={markers} variant={kind} selected={selected} focusSelected={focusSelected} onSelect={onSelect} showShortcuts={!location}
      sizeControl={document.fullscreenEnabled?{expanded:fullscreen,toggle}:undefined}/>
  </section>
}
