import type {ReactNode} from 'react'
import {ArrowRight,CornerUpRight,Diamond,Images,MapPin,Star} from 'lucide-react'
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
  onOpenTab:(tab:'Prices'|'Reviews'|'Location'|'About'|'Photos', photoCategory?:string)=>void
}

const stayDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
const photoLabels:Record<string,string> = {
  exterior:'Exterior', room:'Rooms', bedroom:'Bedrooms', bathroom:'Bathrooms',
  interior:'Interior', amenity:'Amenities', dining:'Dining', other:'Other photos'
}

export function hotelPhotoCategoryLabel(category:string){
  return photoLabels[category]??category.replace(/_/g,' ').replace(/^./,letter=>letter.toUpperCase())
}

function HotelStars({rating}:{rating:number}){
  const tenths=Math.round(Number(rating.toFixed(1))*10)
  return <span className="hotel-stars" aria-hidden="true">{Array.from({length:5},(_,index)=>{
    const fill=Math.max(0,Math.min(10,tenths-index*10))*10
    return <span className="hotel-star" key={index}>
      <Star size={15} fill="currentColor" strokeWidth={0}/>
      <span className="hotel-star-fill" style={{width:fill+'%'}}><Star size={15} fill="currentColor" strokeWidth={0}/></span>
    </span>
  })}</span>
}

export function HotelReviewSummary({detail}:{detail:StayDetail}){
  const {item,reviews,reviewTotal}=detail
  if(item.rating==null&&reviewTotal===0)return null
  const scores=[5,4,3,2,1]
  const hasBreakdown=reviewTotal>0&&reviewTotal===reviews.length
  return <div className="hotel-review-summary">
    <div className="hotel-review-average">
      {item.rating!=null&&<>
        <strong aria-label={item.rating.toFixed(1)+' out of 5'}>{item.rating.toFixed(1)}</strong>
        <HotelStars rating={item.rating}/>
      </>}
      {item.reviewCount!=null&&<span>{item.reviewCount.toLocaleString('en-US')} {item.reviewCount===1?'review':'reviews'}</span>}
    </div>
    {hasBreakdown&&<div>
      <p>Breakdown of {reviewTotal} demo {reviewTotal===1?'review':'reviews'}</p>
      <ul className="hotel-review-bars">
        {scores.map(score=>{
          const count=reviews.filter(review=>Math.max(1,Math.round(review.score))===score).length
          return <li key={score} aria-label={score+' stars, '+count+' reviews'}>
            <span aria-hidden="true">{score}</span>
            <span className="hotel-review-meter" aria-hidden="true"><span style={{width:100*count/reviewTotal+'%'}}/></span>
            <span aria-hidden="true">{count}</span>
          </li>
        })}
      </ul>
    </div>}
  </div>
}

export function HotelDirections({url}:{url:string}){
  return <a className="stay-icon-button" href={url} target="_blank" rel="noopener noreferrer">
    <span className="hotel-directions-icon" aria-hidden="true"><Diamond size={17}/><CornerUpRight size={10}/></span> Directions
  </a>
}

export function HotelContactLine({contact,fallback}:{contact?:StayDetail['contact'];fallback?:string}){
  if(!contact&&!fallback)return null
  return <p className="hotel-contact">
    {contact?.address??fallback}
    {contact?.phone&&<> <span aria-hidden="true">·</span> <a href={'tel:'+contact.phone.replace(/[^+\d]/g,'')}>{contact.phone}</a></>}
  </p>
}

export default function HotelOverview({detail,cityLabel,checkIn,checkOut,actions,gallery,booking,nearby,amenities,onOpenTab}:Props){
  const {item,contact,locationInfo,reviews,reviewTotal,description,directionsUrl}=detail
  const {nightlyPrice}=item
  const photoCategories=[...new Set(detail.photos.map(photo=>photo.category))]
  return <div className="hotel-overview">
    <section className="hotel-overview-summary" aria-label="At a glance">
      <div className="hotel-overview-facts">
        <div className="hotel-overview-rating">
          {item.rating!=null&&<>
            <span className="hotel-rating-number" aria-label={item.rating.toFixed(1)+' out of 5'}>{item.rating.toFixed(1)}</span>
            <HotelStars rating={item.rating}/>
          </>}
          {item.reviewCount!=null&&<button className="hotel-overview-link" type="button"
            aria-label={item.reviewCount+(item.reviewCount===1?' review':' reviews')} onClick={()=>onOpenTab('Reviews')}>
            ({item.reviewCount.toLocaleString('en-US')})
          </button>}
          {item.hotelClass!=null&&<span className="hotel-overview-class">
            {(item.rating!=null||item.reviewCount!=null)&&<span aria-hidden="true">·</span>} {item.hotelClass}-star hotel
          </span>}
        </div>
        <HotelContactLine contact={contact} fallback={locationInfo?.neighborhood??cityLabel}/>
        <div className="hotel-overview-actions">
          {directionsUrl?<HotelDirections url={directionsUrl}/>:<button className="stay-icon-button" type="button" onClick={()=>onOpenTab('Location')}>
            <MapPin size={17} aria-hidden="true"/> View location
          </button>}
          {actions}
          <button type="button" className="hotel-primary" onClick={()=>onOpenTab('Prices')}>{nightlyPrice?'Book a room':'Check availability'}</button>
        </div>
      </div>
      {nightlyPrice&&<button type="button" className="hotel-overview-rate" aria-label="View prices"
        onClick={()=>onOpenTab('Prices')}>
        <span><strong>{money(nightlyPrice)}</strong> <span>per night</span></span>
        <small>{stayDate.format(new Date(checkIn))} – {stayDate.format(new Date(checkOut))}</small>
      </button>}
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
      <button className="hotel-overview-link" type="button" onClick={()=>onOpenTab('Location')}>
        View location details <ArrowRight size={15} aria-hidden="true"/>
      </button>
    </section>

    <section className="hotel-overview-section" aria-label="Guest reviews">
      <div className="hotel-overview-section-heading">
        <h2>Guest reviews</h2>
        {reviewTotal>0&&<button className="hotel-overview-link" type="button" onClick={()=>onOpenTab('Reviews')}>View reviews <ArrowRight size={15} aria-hidden="true"/></button>}
      </div>
      <HotelReviewSummary detail={detail}/>
      {reviews.length>0?<div className="stay-review-previews">{reviews.slice(0,3).map(review=><article key={review.id}>
        <strong className="hotel-overview-review-score">{review.score} <span>/ 5</span></strong>
        <p>{review.body}</p><small>{review.sourceLabel}</small>
      </article>)}</div>:<p>No guest reviews available.</p>}
    </section>

    {!!photoCategories.length&&<section className="hotel-overview-section" aria-label="Photo categories">
      <h2>Photos</h2>
      <div className="hotel-photo-categories">{photoCategories.map(category=><button type="button" key={category}
        onClick={()=>onOpenTab('Photos',category)}>
        <img src={detail.photos.find(photo=>photo.category===category)?.url} alt="" loading="lazy"/>
        <span>{hotelPhotoCategoryLabel(category)}</span>
      </button>)}</div>
    </section>}

    {(description||item.amenityCodes.length>0||contact)&&<section className="hotel-overview-section" aria-label="About this property">
      <div className="hotel-overview-section-heading">
        <h2>About this property</h2>
        <button className="hotel-overview-link" type="button" onClick={()=>onOpenTab('About')}>View details <ArrowRight size={15} aria-hidden="true"/></button>
      </div>
      {description&&<p>{description}</p>}
      {item.amenityCodes.length>0&&<><h3>Amenities</h3>{amenities}</>}
    </section>}
  </div>
}
