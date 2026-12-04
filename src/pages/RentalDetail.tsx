import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bookmark, Building2, ChevronRight, ExternalLink, Info, Plane, Star, UtensilsCrossed, X } from 'lucide-react'
import MapPanel, { type MapMarker } from '../components/MapPanel'
import { currencySymbol } from '../mock/data'
import { travelService } from '../services/travelService'

type Tab = 'overview' | 'prices' | 'reviews' | 'photos' | 'about'

export default function RentalDetail() {
  const { id } = useParams()
  const rental = travelService.getRental(id ?? '')
  const [tab, setTab] = useState<Tab>('overview')
  const [nearbyGroup, setNearbyGroup] = useState('restaurants')
  const [saved, setSaved] = useState(false)

  if (!rental) return <div className="empty-state">Rental not found. <Link to="/vacation-rentals">Back to results</Link></div>

  const markers: MapMarker[] = [{ id: rental.id, lat: rental.lat, lng: rental.lng, label: rental.title.split(' ')[0], price: `${currencySymbol(rental.currency)}${rental.pricePerNight}`, active: true }]

  return (
    <div className="detail-layout">
      <aside className="detail-rail">
        <input placeholder="Hong Kong · 1,229 results" />
        <button className="filter-chip">All filters</button>
        <div className="rail-card selected"><img src={rental.image} alt="Selected rental" /><div><b>{rental.title}</b><small>{currencySymbol(rental.currency)}{rental.pricePerNight}</small></div></div>
      </aside>
      <section className="detail-main">
        <div className="detail-topbar">
          <h1>{rental.title}</h1>
          <div><button aria-label="Share"><ExternalLink size={18} /></button><button onClick={() => setSaved((s) => !s)} aria-label="Save"><Bookmark size={18} fill={saved ? 'currentColor' : 'none'} /></button><Link to="/vacation-rentals" aria-label="Close"><X size={20} /></Link></div>
        </div>
        <div className="detail-nav">
          {(['overview', 'prices', 'reviews', 'photos', 'about'] as Tab[]).map((t) => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
        </div>

        <div className="detail-content">
          {tab === 'overview' && (
            <>
              <div className="summary-card">
                <div><span className="type-icon">⌂</span><b>Entire {rental.propertyType}</b><span>Sleeps {rental.sleeps} · {rental.bedrooms} bedrooms · {rental.bathrooms} bathrooms</span></div>
                <div className="summary-rating"><Star size={16} fill="currentColor" /> {rental.rating} <span>({rental.reviewCount})</span><Info size={14} /></div>
                <div className="summary-price"><strong>{currencySymbol(rental.currency)}{rental.pricePerNight}</strong><small>7 – 14 Jan 2027</small></div>
              </div>
              <div className="date-guests">
                <label>Check-in <input type="date" defaultValue="2027-01-07" /></label>
                <label>Check-out <input type="date" defaultValue="2027-01-14" /></label>
                <label>Guests <select defaultValue="2"><option>1</option><option>2</option><option>4</option><option>8</option></select></label>
              </div>
              <div className="booking-card">
                <div><b>{rental.provider}</b><small>Demo booking provider</small></div>
                <div><b>{currencySymbol(rental.currency)}{rental.pricePerNight}</b><small>{currencySymbol(rental.currency)}{rental.pricePerNight * 7} total</small></div>
                <button className="outline-btn">Visit site</button>
              </div>
              <section className="nearby-card">
                <h2>Nearby places</h2>
                <p>Exact location provided after booking</p>
                <div className="nearby-head">
                  <div className="score-ring">{rental.nearbyScore}</div>
                  <div><b>Neighbourhood: {rental.neighbourhood}</b><span className="blue-tag">Excellent for visitors</span><p>Buzzing area with diverse shops, bars and city skyline views.</p></div>
                </div>
                <div className="nearby-tabs">
                  <button className={nearbyGroup === 'restaurants' ? 'active' : ''} onClick={() => setNearbyGroup('restaurants')}><UtensilsCrossed size={15} /> Restaurants</button>
                  <button className={nearbyGroup === 'airports' ? 'active' : ''} onClick={() => setNearbyGroup('airports')}><Plane size={15} /> Airports</button>
                  <button className={nearbyGroup === 'transport' ? 'active' : ''} onClick={() => setNearbyGroup('transport')}><Building2 size={15} /> Public transport</button>
                </div>
                <div className="nearby-items">
                  {[0, 1, 2].map((i) => <div key={i} className="nearby-item"><div className="nearby-thumb" /><div><b>{nearbyGroup === 'restaurants' ? ['Tsui Wah', 'Maxim’s Cakes', 'Honeymoon Dessert'][i] : ['Hong Kong Airport', 'TST Station', 'Central Pier'][i]}</b><small>{nearbyGroup === 'restaurants' ? 'Chinese · $$' : 'Transit'} · 4.{5 - i} ★</small><small>{2 + i * 3} mins</small></div><ChevronRight size={16} /></div>)}
                </div>
              </section>
            </>
          )}
          {tab === 'prices' && <section className="detail-section"><h2>Prices</h2><p>Dates and guest count update availability.</p><div className="booking-card"><div><b>{rental.provider}</b><small>Nightly total</small></div><div><b>{currencySymbol(rental.currency)}{rental.pricePerNight}</b><small>{currencySymbol(rental.currency)}{rental.pricePerNight * 7} total</small></div><button className="outline-btn">Visit site</button></div></section>}
          {tab === 'reviews' && <section className="detail-section"><div className="unverified"><Info size={16} /> Reviews aren't verified · Demo data</div><div className="rating-summary"><strong>{rental.rating}</strong><div><b>Very good</b><span>{'★'.repeat(5)}</span><small>{rental.reviewCount} reviews</small></div></div>{rental.reviews.map((r, i) => <div key={i} className="review-card"><div><b>{r.source}</b><a href="#demo">{r.source} <ExternalLink size={12} /></a></div><strong>{r.score} · {r.count} reviews</strong><p>{r.text}</p><small>{r.visited}</small></div>)}<button className="link-btn">View more reviews</button></section>}
          {tab === 'photos' && <section className="detail-section"><h2>Photos</h2><div className="photo-grid">{[0,1,2,3,4,5].map((i) => <img key={i} src={rental.image} alt={`Demo photo ${i + 1}`} />)}</div></section>}
          {tab === 'about' && <section className="detail-section"><h2>About this place</h2><p>This is a fictional listing created for an educational UI demonstration.</p><h3>Amenities</h3><div className="amenity-pills">{rental.amenities.map((a) => <span key={a}>{a.replace('_', ' ')}</span>)}</div><h3>House rules</h3><p>Check-in after 15:00 · Check-out before 11:00 · Not provided for other fields.</p></section>}
        </div>
        <div className="sticky-bar"><div><b>{rental.title}</b><small>{currencySymbol(rental.currency)}{rental.pricePerNight} · 7 – 14 Jan 2027</small></div><button className="primary-btn">Visit website</button></div>
      </section>
      <MapPanel markers={markers} compact variant="rental" />
    </div>
  )
}
