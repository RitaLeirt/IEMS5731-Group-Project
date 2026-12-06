import type {ReactNode} from 'react'
import {ArrowRight,Images,MapPin,Star} from 'lucide-react'
import {money} from '../services/api'
import type {StayDetail} from '../services/stays'

type Props = {
  detail:StayDetail
  cityLabel:string
  checkIn:string
  checkOut:string
  actions:ReactNode
  gallery:ReactNode
  booking:ReactNode
  nearby:ReactNode
  amenities:ReactNode
  onOpenTab:(tab:'Prices'|'Reviews'|'Location'|'About'|'Photos')=>void
}

const stayDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'})

export default function HotelOverview({detail,cityLabel,checkIn,checkOut,actions,gallery,booking,nearby,amenities,onOpenTab}:Props){
  const {item,locationInfo,reviews,reviewTotal,description}=detail
  const neighborhood=locationInfo?.neighborhood??cityLabel
  const nightlyPrice=item.nightlyPrice
  const pricedDates=nightlyPrice?stayDate.format(new Date(checkIn))+' – '+stayDate.format(new Date(checkOut)):null
  return <div className="hotel-overview">
    <section className="hotel-overview-summary" aria-label="At a glance">
      <div>
        <div className="hotel-overview-rating">
          {item.rating!=null&&<span><Star size={17} fill="currentColor" aria-hidden="true"/><strong>{item.rating.toFixed(1)}</strong><small> / 5</small></span>}
          {item.reviewCount!=null&&<button className="hotel-overview-link" type="button" onClick={()=>onOpenTab('Reviews')}>
            {item.reviewCount.toLocaleString('en-US')} {item.reviewCount===1?'review':'reviews'}
          </button>}
          {item.hotelClass!=null&&<span className="hotel-overview-class">{item.hotelClass}-star hotel</span>}
        </div>
        {neighborhood&&<button type="button" className="hotel-overview-location" onClick={()=>onOpenTab('Location')}>
          <MapPin size={17} aria-hidden="true"/>{neighborhood}
        </button>}
        <div className="hotel-overview-actions">{actions}</div>
      </div>
      <div className="hotel-overview-rate">
        {nightlyPrice&&<>
          <p><strong>{money(nightlyPrice)}</strong> <span>per night</span></p>
          <small>{pricedDates}</small>
        </>}
        <button type="button" className="hotel-overview-price-button" onClick={()=>onOpenTab('Prices')}>
          View prices <ArrowRight size={16} aria-hidden="true"/>
        </button>
      </div>
    </section>

    {detail.photos.length>0&&<section className="hotel-overview-gallery" aria-label="Hotel photos">
      {gallery}
      <button className="hotel-overview-gallery-action" type="button" onClick={()=>onOpenTab('Photos')}>
        <Images size={17} aria-hidden="true"/> View all photos
      </button>
      {detail.photos.slice(0,3).some(photo=>photo.isIllustrative)&&<p className="stay-gallery-note">Gallery includes an illustrative photo.</p>}
    </section>}

    <section className="hotel-overview-section" aria-label="Check availability">
      <h2>Check availability</h2>
      {booking}
    </section>

    <section className="hotel-overview-section" aria-label="Location">
      {nearby}
    </section>

    <section className="hotel-overview-section" aria-label="Guest reviews">
      <div className="hotel-overview-section-heading">
        <h2>Guest reviews</h2>
        {reviewTotal>0&&<button className="hotel-overview-link" type="button" onClick={()=>onOpenTab('Reviews')}>View reviews <ArrowRight size={15} aria-hidden="true"/></button>}
      </div>
      {reviews.length>0?<div className="stay-review-previews">{reviews.slice(0,3).map(review=><article key={review.id}>
        <strong className="hotel-overview-review-score">{review.score} <span>/ 5</span></strong>
        <p>{review.body}</p><small>{review.sourceLabel}</small>
      </article>)}</div>:<p>No guest reviews available.</p>}
    </section>

    {(description||item.amenityCodes.length>0)&&<section className="hotel-overview-section" aria-label="About this property">
      <div className="hotel-overview-section-heading">
        <h2>About this property</h2>
        <button className="hotel-overview-link" type="button" onClick={()=>onOpenTab('About')}>View details <ArrowRight size={15} aria-hidden="true"/></button>
      </div>
      {description&&<p>{description}</p>}
      {item.amenityCodes.length>0&&amenities}
    </section>}
  </div>
}
