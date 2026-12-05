import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bookmark, Share2, X } from 'lucide-react'
import {StayDetailFrame,StayDetailTabs,StayLocationMap,StayPropertyPage} from '../components/StayDetailFrame'
import Modal from '../components/Modal'
import StayGallery from '../components/StayGallery'
import StayPricePanel from '../components/StayPricePanel'
import { StayDates, useStaySearch } from '../components/StaySearch'
import { currencySymbol } from '../mock/data'
import { travelService } from '../services/travelService'
import './stays.css'
import {matchingRentals,rentalFiltersFromQuery} from '../services/stayList'

const tabs = ['Overview', 'Prices', 'Reviews', 'Photos', 'About']
const nearby = {
  Restaurants: ['Tsui Wah', 'Maxim’s Cakes', 'Honeymoon Dessert'],
  Airports: ['Hong Kong International Airport'],
  'Transit': ['Tsim Sha Tsui Station', 'Central Pier'],
}
type NearbyGroup = keyof typeof nearby

export default function RentalDetail() {
  const { id } = useParams()
  const rental = travelService.getRental(id ?? '')
  const search = useStaySearch()
  const [nearbyGroup, setNearbyGroup] = useState<NearbyGroup>('Restaurants')
  const [saved, setSaved] = useState(false)
  const [selectedOffer,setSelectedOffer]=useState('')
  const [dialog, setDialog] = useState<'booking' | 'share' | null>(null)
  const nearbySection = useRef<HTMLElement>(null)
  const legacyLocation = search.query.get('tab') === 'Location'
  useEffect(() => {
    if (legacyLocation) nearbySection.current?.scrollIntoView({block:'start'})
  }, [legacyLocation, id])
  const backQuery = new URLSearchParams(search.query)
  backQuery.delete('tab')
  backQuery.delete('view')
  const standalone = search.query.get('view') === 'property'
  const listPath = '/vacation-rentals?' + backQuery
  if (!rental) return <div className="stay-empty">Rental not found. <Link to={listPath}>Back to rentals</Link></div>

  const tab = tabs.find((name) => name === search.query.get('tab')) ?? 'Overview'
  const price = (amount: number) => currencySymbol(rental.currency) + amount.toLocaleString('en-US')
  const amenities = rental.amenities.map((amenity) => <span key={amenity}>{amenity.replace(/_/g, ' ')}</span>)
  const result=matchingRentals(search.city,rentalFiltersFromQuery(search.query.get('rentalFilters')))
  const items=(result.some(item=>item.id===rental.id)?result:[rental,...result]).map(item=>({
    id:item.id,lat:item.lat,lng:item.lng,label:item.title,image:item.image,
    price:currencySymbol(item.currency)+item.pricePerNight.toLocaleString('en-US'),
    href:'/vacation-rentals/'+item.id+'?'+search.query,
  }))
  const detail = <>
      <article className="stay-detail">
        <header className="stay-detail-hero">
          <Link className="stay-back" to={listPath} aria-label={standalone ? "Back to rental results" : "Close rental details"}><X size={16} />{standalone ? "Back to results" : "Close"}</Link>
          <div className="stay-rental-title"><h1>{rental.title}</h1>
            <div className="stay-detail-actions">
              <button className="stay-save" aria-label="Share rental" onClick={() => setDialog('share')}><Share2 size={17} /></button>
              <button className="stay-save" aria-label="Save rental" aria-pressed={saved} onClick={() => setSaved(!saved)}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /></button>
            </div>
          </div>
        </header>
        <StayDetailTabs tabs={tabs} active={tab} onSelect={name=>search.change('tab',name)}>
        <div className={tab === "Photos" ? "stay-detail-workspace stay-photo-workspace" : "stay-detail-workspace"}>
        <section className="stay-detail-content" aria-label={tab}>
          {tab!=='Prices'&&<h2>{tab === 'Overview' ? 'At a glance' : tab}</h2>}
          {tab === 'Overview' && <>
            <dl className="stay-facts"><div><dt>Guests</dt><dd>{rental.sleeps}</dd></div><div><dt>Bedrooms</dt><dd>{rental.bedrooms}</dd></div><div><dt>Bathrooms</dt><dd>{rental.bathrooms}</dd></div></dl>
            <div className="amenity-pills">{amenities}</div>
            <section className="stay-nearby stay-rental-nearby" ref={nearbySection}><h3>Nearby places</h3><p>{rental.neighbourhood} &middot; Location score {rental.nearbyScore}</p>
              <StayLocationMap marker={{id:rental.id,lat:rental.lat,lng:rental.lng,label:rental.title,price:price(rental.pricePerNight)}} />
              {rental.city === 'Hong Kong' && <>
                <div className="stay-detail-nav" aria-label="Nearby categories">
                  {(Object.keys(nearby) as NearbyGroup[]).map((name) => <button key={name} aria-pressed={name === nearbyGroup} onClick={() => setNearbyGroup(name)}>{name}</button>)}
                </div>
                <ul>{nearby[nearbyGroup].map((place) => <li key={place}>{place}</li>)}</ul>
              </>}
            </section>
          </>}
          {tab === 'Prices' && <StayPricePanel search={search} formatPrice={price} onVisit={name=>{setSelectedOffer(name);setDialog('booking')}} offers={[
            {name:rental.provider,detail:'Standard stay / Sample rate',rate:rental.pricePerNight,flexible:false},
            {name:'Flexible rate',detail:'Flexible cancellation / Sample rate',rate:Math.round(rental.pricePerNight*1.12),flexible:true},
          ]}/>}
          {tab === 'Reviews' && <>
            <p><strong>{rental.rating} / 5</strong> across {rental.reviewCount} reviews</p>
            {rental.reviews.map((r, i) => <article key={i} className="review-card"><b>{r.source}</b><p>{r.score} &middot; {r.count} reviews</p><p>{r.text}</p><small>{r.visited}</small></article>)}
          </>}
          {tab === 'Photos' && <StayGallery key={rental.id} image={rental.image} name={rental.title} />}
          {tab === 'About' && <><p>Entire {rental.propertyType} in {rental.neighbourhood}.</p><h3>Amenities</h3><div className="amenity-pills">{amenities}</div><h3>House rules</h3><p>Check-in after 15:00 &middot; Check-out before 11:00</p></>}
        </section>
        {tab!=='Prices'&&tab!=='Photos'&&<aside className="stay-detail-rail" aria-label="Rental price and location">
          <section className="stay-rail-card"><h2>Your stay</h2><div className="stay-rail-rate"><strong>{price(rental.pricePerNight)}</strong><span>/ night</span></div>
            {tab !== 'Prices' && <div className="stay-search stay-dates"><StayDates search={search} /></div>}
            {search.nights > 0 && <p className="stay-rail-total">{price(rental.pricePerNight * search.nights)} <span>for {search.nights} nights</span></p>}
            {tab !== 'Prices' && <button className="primary-btn" onClick={() => search.change('tab', 'Prices')}>See rates</button>}
          </section>
        </aside>}
        </div>
        </StayDetailTabs>
      </article>
      <Modal open={!!dialog} title={dialog === 'share' ? 'Share rental' : 'Booking provider'} onClose={() => setDialog(null)}>
        {dialog === 'share' ? <label className="stay-share">Listing link<input readOnly value={window.location.href} onFocus={(e) => e.target.select()} /></label> : <p>{selectedOffer}. This sample ends at the booking handoff.</p>}
      </Modal>
    </>
  return standalone
    ? <StayPropertyPage name={rental.title} price={price(rental.pricePerNight)} action="Visit website" onAction={() => {setSelectedOffer(rental.provider);setDialog('booking')}}>{detail}</StayPropertyPage>
    : <StayDetailFrame label="Vacation rentals" city={rental.city} back={listPath} items={items} id={rental.id}>{detail}</StayDetailFrame>
}

