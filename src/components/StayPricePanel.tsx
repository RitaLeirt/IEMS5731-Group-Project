import {useState} from 'react'
import {StayDates,type useStaySearch} from './StaySearch'

type Offer = {name:string;detail:string;rate:number;flexible:boolean}
type Props = {
  search:ReturnType<typeof useStaySearch>
  offers:Offer[]
  formatPrice:(value:number)=>string
  onVisit:(offer:string)=>void
}
export default function StayPricePanel({search,offers,formatPrice,onVisit}:Props){
  const [basis,setBasis]=useState('night')
  const [flexible,setFlexible]=useState(false)
  const valid=search.nights>0
  const visible=offers.filter(offer=>!flexible||offer.flexible)
  return <div className="stay-price-panel">
    <h2 className="sr-only">Prices</h2>
    <div className="stay-price-dates"><StayDates search={search}/></div>
    <div className="stay-price-toolbar">
      <label><span className="sr-only">Price display</span><select value={basis} onChange={event=>setBasis(event.target.value)}>
        <option value="night">Nightly price</option><option value="total">Total stay price</option>
      </select></label>
      <label><input type="checkbox" checked={flexible} onChange={event=>setFlexible(event.target.checked)}/> Flexible cancellation</label>
    </div>
    <section aria-label="Booking options">
      <h3>Booking options</h3>
      <ul className="stay-price-offers">{visible.map(offer=><li key={offer.name}>
        <span className="stay-price-mark" aria-hidden>{offer.name.slice(0,1)}</span>
        <div><strong>{offer.name}</strong><small>{offer.detail}</small></div>
        <div className="stay-price-amount">
          <strong>{basis==='total'?(valid?formatPrice(offer.rate*search.nights):'-'):formatPrice(offer.rate)}</strong>
          {valid&&<small>{basis==='total'?formatPrice(offer.rate)+' / night':formatPrice(offer.rate*search.nights)+' for '+search.nights+' nights'}</small>}
        </div>
        <button className="outline-btn" disabled={!valid} aria-label={'Visit site for '+offer.name} onClick={()=>onVisit(offer.name)}>Visit site</button>
      </li>)}</ul>
    </section>
  </div>
}
