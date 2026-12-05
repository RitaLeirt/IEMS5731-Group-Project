import {useMemo} from 'react'
import type {Destination} from '../types'
import {useApi,type Place,money} from '../services/api'
import TravelMap,{type ViewBounds} from './TravelMap'

export type {ViewBounds} from './TravelMap'
interface Props {
  browse:boolean
  originId:string
  items:Destination[]
  selected:string
  highlighted:string
  onHighlight:(id:string)=>void
  onSelect:(id:string)=>void
  onBounds:(b:ViewBounds)=>void
  mapCompact:boolean
  onToggleMapSize:()=>void
}
export default function ExploreMap({browse,originId,items,selected,highlighted,onHighlight,onSelect,onBounds,mapCompact,onToggleMapSize}:Props){
  const places=useApi<{items:Place[]}>(originId?'/places?q='+encodeURIComponent(originId):null)
  const originPlace=places.data?.items.find(p=>p.id===originId)
  const origin=useMemo(()=>originPlace&&({...originPlace.location,label:originId}),[originPlace,originId])
  const markers=useMemo(()=>items.map(d=>({id:d.id,lat:d.lat,lng:d.lng,label:d.city,
    price:money({amountMinor:Math.round(d.price*100),currency:d.currency})})),[items])
  return <TravelMap markers={markers} origin={origin} selected={selected} highlighted={highlighted}
    onHighlight={onHighlight} onSelect={onSelect} onBounds={onBounds} showShortcuts={browse}
    sizeControl={{expanded:!mapCompact,toggle:onToggleMapSize}}/>
}
