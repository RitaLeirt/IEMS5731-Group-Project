import { useState } from 'react'
import { Link,useParams } from 'react-router-dom'
import { X } from 'lucide-react'
import { travelService } from '../services/travelService'
import { currencySymbol } from '../mock/data'
import { StayDates, useStaySearch } from '../components/StaySearch'
import Modal from '../components/Modal'
import StayGallery from '../components/StayGallery'
import StayPricePanel from '../components/StayPricePanel'
import {StayDetailFrame,StayDetailTabs,StayLocationMap,StayPropertyPage} from '../components/StayDetailFrame'
import './stays.css'
import {activeHotelFilters, matchingHotels} from '../services/stayList'

const tabs = ['Overview', 'Prices', 'Reviews', 'Location', 'About', 'Photos']

export default function HotelDetail() {
  const { id } = useParams()
  const search = useStaySearch()
  const h = travelService.searchHotels().find((item) => item.id === id)
  const [notice, setNotice] = useState('')
  const listQuery = new URLSearchParams(search.query)
  listQuery.delete('tab')
  listQuery.delete('view')
  const standalone = search.query.get('view') === 'property'
  const listPath = '/hotels?' + listQuery
  if (!h) return <div className="stay-empty">Hotel not found. <Link to={listPath}>Back to hotels</Link></div>
  const requestedTab = search.query.get('tab')
  const tab = tabs.find((name) => name === requestedTab) ?? 'Overview'
  const price = (amount: number) => currencySymbol(h.currency) + amount.toLocaleString('en-US')
  const result=matchingHotels(search.city,activeHotelFilters(search.query))
  const items=(result.some(item=>item.id===h.id)?result:[h,...result]).map(item=>({
    id:item.id,lat:item.lat,lng:item.lng,label:item.name,image:item.image,
    price:currencySymbol(item.currency)+item.price.toLocaleString('en-US'),
    href:'/hotels/'+item.id+'?'+search.query,
  }))
  const detail = <article className={standalone ? "stay-detail hotel-property-detail" : "stay-detail"}>
    {standalone ? <nav className="hotel-property-crumb" aria-label="Hotel breadcrumb">
      <Link to={listPath}>Back to hotels</Link><span aria-hidden="true">›</span>
      <Link to={listPath}>{h.city}</Link><span aria-hidden="true">›</span>
      <span aria-current="page">{h.name}</span>
    </nav> : <header className="stay-detail-hero">
      <Link className="stay-back" to={listPath} aria-label="Close hotel details"><X size={16} />Close</Link>
      <h1>{h.name}</h1>
    </header>}
    <StayDetailTabs tabs={tabs} active={tab} onSelect={name=>search.change('tab',name)}>
    {standalone && <div className="hotel-property-intro">
      {tab === 'Overview' && <figure className="hotel-property-cover">
        <img src={h.image} alt={h.name + " sample illustration"} />
        <figcaption>Sample illustration</figcaption>
        <button type="button" onClick={() => search.change('tab', 'Photos')}>View photos</button>
      </figure>}
      <header className="hotel-property-title">
        <div><h1>{h.name}</h1><p>{h.star}-star hotel · {h.city} · {h.rating} / 5</p></div>
        <button type="button" onClick={() => search.change('tab', 'Prices')}>View prices</button>
      </header>
    </div>}

    <div className={tab === "Photos" ? "stay-detail-workspace stay-photo-workspace" : "stay-detail-workspace"}>
    <section className="stay-detail-content" aria-label={tab}>
      {tab!=='Prices'&&<h2>{tab === 'Overview' ? 'At a glance' : tab}</h2>}
      {tab === 'Overview' && <><dl className="stay-facts"><div><dt>Hotel class</dt><dd>{h.star} stars</dd></div><div><dt>Guest rating</dt><dd>{h.rating} / 5</dd></div><div><dt>City</dt><dd>{h.city}</dd></div></dl><h3>Amenities</h3><div className="amenity-pills">{h.amenities.map((item) => <span key={item}>{item}</span>)}</div>
        </>}
      {tab === 'Prices' && <StayPricePanel search={search} formatPrice={price} onVisit={setNotice} offers={[
        {name:'Hotel direct',detail:'Room only / Sample rate',rate:h.price,flexible:false},
        {name:'Flexible rate',detail:'Flexible cancellation / Sample rate',rate:Math.round(h.price*1.12),flexible:true},
      ]}/>}
      {tab === 'Reviews' && <><p><strong>{h.rating} / 5</strong> across {h.reviews} reviews</p><p>This sample includes the aggregate rating.</p></>}
      {tab === 'Photos' && <StayGallery key={h.id} image={h.image} name={h.name} />}
      {tab === 'Location' && <><p>{h.name} · {h.city}</p>
        <StayLocationMap marker={{id:h.id,lat:h.lat,lng:h.lng,label:h.name,price:price(h.price)}} />
      </>}
      {tab === 'About' && <><p>{h.name} is listed in {h.city}.</p><h3>Amenities</h3><div className="amenity-pills">{h.amenities.map((item) => <span key={item}>{item}</span>)}</div></>}
    </section>
    {tab!=='Prices'&&tab!=='Photos'&&<aside className="stay-detail-rail" aria-label="Hotel price and location">
      <section className="stay-rail-card"><h2>Your stay</h2><div className="stay-rail-rate"><strong>{price(h.price)}</strong><span>/ night</span></div>
        {tab !== 'Prices' && <div className="stay-search stay-dates"><StayDates search={search} /></div>}
        {search.nights > 0 && <p className="stay-rail-total">{price(h.price * search.nights)} <span>for {search.nights} nights</span></p>}
        {tab !== 'Prices' && <button className="primary-btn" onClick={() => search.change('tab', 'Prices')}>See rates</button>}
      </section>
    </aside>}
    </div>
    </StayDetailTabs>
    <Modal open={!!notice} title="Booking provider" onClose={() => setNotice('')}><p>{notice}. This sample ends at the booking handoff.</p></Modal>
  </article>
  return standalone
    ? <StayPropertyPage name={h.name} price={price(h.price)} action="View prices" onAction={() => search.change('tab', 'Prices')}>{detail}</StayPropertyPage>
    : <StayDetailFrame label="Hotels" city={h.city} back={listPath} items={items} id={h.id}>{detail}</StayDetailFrame>
}

