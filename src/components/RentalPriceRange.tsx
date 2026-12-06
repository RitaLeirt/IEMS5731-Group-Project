import { useRef, useState } from 'react'
import { useApi, type Page } from '../services/api'
import type { StaySummary } from '../services/stays'

export type PriceLimits = { minNightlyPrice:string; maxNightlyPrice:string }
export type RentalSearch = {
  cityId:string; checkIn:string; checkOut:string; adults:number; children:number
  currency:string; page:number; filters:Record<string,unknown>
}
type End = 'min'|'max'
type Props = {
  query:RentalSearch; limits:PriceLimits
  onCommit:(limits:PriceLimits,method:'pointer'|'keyboard')=>void
}

export function formatLimit(value:number,currency:string){
  return new Intl.NumberFormat('en-US',{style:'currency',currency,maximumFractionDigits:Number.isInteger(value)?0:2}).format(value)
}

export default function RentalPriceRange({query,limits,onCommit}:Props){
  const filters={...query.filters}
  delete filters.minNightlyPrice
  delete filters.maxNightlyPrice
  // Keep both the scale and the distribution independent of the two handles.
  const sample=useApi<Page<StaySummary>>(query.cityId?'/stays/search':null,{...query,filters,page:1,pageSize:50})
  const amounts=(sample.data?.items??[]).flatMap(r=>r.nightlyPrice?[r.nightlyPrice.amountMinor/100]:[])
  const largest=Math.max(1,...amounts,Number(limits.minNightlyPrice)+1,Number(limits.maxNightlyPrice)+1)
  const increment=10**Math.floor(Math.log10(largest))
  const ceiling=Math.ceil(largest/increment)*increment
  const low=Number(limits.minNightlyPrice)||0
  const high=limits.maxNightlyPrice?Number(limits.maxNightlyPrice):ceiling
  const [preview,setPreview]=useState<[number,number]|null>(null)
  const [from,to]=preview??[low,high]
  const track=useRef<HTMLDivElement>(null)
  const drag=useRef<{end:End;id:number;offset:number;start:[number,number]}|null>(null)
  const last=useRef<End>('max')
  const bins=Array<number>(18).fill(0)
  amounts.forEach(amount=>bins[Math.min(bins.length-1,Math.floor(amount/ceiling*bins.length))]++)
  const peak=Math.max(1,...bins)
  const label=(value:number,end:End)=>formatLimit(value,query.currency)+(end==='max'&&value===ceiling?'+':'')
  function pair(end:End,value:number,base:[number,number]):[number,number]{
    const v=Math.max(0,Math.min(ceiling,Math.round(value)))
    return end==='min'?[Math.min(v,base[1]),base[1]]:[base[0],Math.max(v,base[0])]
  }
  function commit(values:[number,number],method:'pointer'|'keyboard'){
    setPreview(null)
    const next={minNightlyPrice:values[0]===0?'':String(values[0]),maxNightlyPrice:values[1]===ceiling?'':String(values[1])}
    if(next.minNightlyPrice!==limits.minNightlyPrice||next.maxNightlyPrice!==limits.maxNightlyPrice)onCommit(next,method)
  }
  function at(clientX:number){
    const rect=track.current!.getBoundingClientRect()
    return (clientX-rect.left)/rect.width*ceiling
  }
  if(sample.loading)return <p role="status">Loading nightly prices…</p>
  if(sample.error)return <p role="alert">Nightly prices could not be loaded. <button type="button" onClick={sample.retry}>Retry</button></p>
  return <div className="rr-prices">
    <output aria-label="Nightly price range"><span>{label(from,'min')}</span><span>{label(to,'max')}</span></output>
    <div className="rr-range" ref={track}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return
        const v=at(e.clientX)
        const hit=(e.target as HTMLElement).closest<HTMLElement>('[role=slider]')?.dataset.end as End|undefined
        const end=from===to?(v<from?'min':v>to?'max':last.current==='min'?'max':'min'):hit??(Math.abs(v-from)<Math.abs(v-to)?'min':'max')
        const offset=hit?(end==='min'?from:to)-v:0
        last.current=end;drag.current={end,id:e.pointerId,offset,start:[from,to]}
        track.current!.querySelector<HTMLElement>('[data-end='+end+']')?.focus({preventScroll:true})
        e.currentTarget.setPointerCapture(e.pointerId)
        setPreview(hit?[from,to]:pair(end,v,[from,to]))
        e.preventDefault()
      }}
      onPointerMove={e=>{const d=drag.current;if(d?.id===e.pointerId)setPreview(pair(d.end,at(e.clientX)+d.offset,d.start))}}
      onPointerUp={e=>{const d=drag.current;if(d?.id!==e.pointerId)return;drag.current=null;commit(pair(d.end,at(e.clientX)+d.offset,d.start),'pointer')}}
      onPointerCancel={()=>{drag.current=null;setPreview(null)}}
      onLostPointerCapture={()=>{drag.current=null;setPreview(null)}}>
      <div className="rr-histogram" aria-hidden="true">{bins.map((n,i)=><i key={i} style={{height:(n/peak*100)+'%'}}/>)}</div>
      <div className="rr-track"/><div className="rr-fill" style={{left:(from/ceiling*100)+'%',right:(100-to/ceiling*100)+'%'}}/>
      {(['min','max'] as const).map(end=>{
        const v=end==='min'?from:to
        return <button key={end} type="button" role="slider" data-end={end}
          aria-label={(end==='min'?'Minimum':'Maximum')+' nightly price'} aria-valuemin={end==='min'?0:from} aria-valuemax={end==='min'?to:ceiling} aria-valuenow={v} aria-valuetext={label(v,end)+' per night'}
          style={{left:(v/ceiling*100)+'%'}} onKeyDown={e=>{
            const large=Math.max(1,Math.round(ceiling/10))
            const next:Record<string,number>={ArrowRight:v+1,ArrowUp:v+1,ArrowLeft:v-1,ArrowDown:v-1,PageUp:v+large,PageDown:v-large,Home:0,End:ceiling}
            if(!(e.key in next))return
            e.preventDefault();commit(pair(end,next[e.key],[from,to]),'keyboard')
          }}/>
      })}
    </div>
  </div>
}
