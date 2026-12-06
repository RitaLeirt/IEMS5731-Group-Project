import { createPortal } from 'react-dom'
import { useState } from 'react'
import {
  Award,
  BedDouble,
  Car,
  ChevronDown,
  Coffee,
  Home,
  Leaf,
  Sparkles,
  Utensils,
  Waves,
  Wifi,
  X,
  Zap,
  type LucideIcon
} from 'lucide-react'

type Props = {
  params: URLSearchParams
  resultCount: number
  onChange: (key: string, value: string, keepEmpty?: boolean) => void
  onToggle: (key: string, value: string) => void
  onClearAll: () => void
  onClose: () => void
}

const amenities: { code: string; label: string; icon: LucideIcon }[] = [
  { code: 'wifi', label: 'Free Wi-Fi', icon: Wifi },
  { code: 'breakfast', label: 'Free breakfast', icon: Coffee },
  { code: 'restaurant', label: 'Restaurant', icon: Utensils },
  { code: 'bar', label: 'Bar', icon: Coffee },
  { code: 'child_friendly', label: 'Child-friendly', icon: BedDouble },
  { code: 'pet_friendly', label: 'Pet-friendly', icon: Home },
  { code: 'free_parking', label: 'Free parking', icon: Car },
  { code: 'parking', label: 'Parking', icon: Car },
  { code: 'ev_charger', label: 'EV charger', icon: Zap },
  { code: 'room_service', label: 'Room service', icon: Coffee },
  { code: 'fitness_centre', label: 'Fitness centre', icon: Award },
  { code: 'spa', label: 'Spa', icon: Leaf },
  { code: 'pool', label: 'Pool', icon: Waves },
  { code: 'indoor_pool', label: 'Indoor pool', icon: Waves },
  { code: 'outdoor_pool', label: 'Outdoor pool', icon: Waves },
  { code: 'air_conditioning', label: 'Air-conditioned', icon: Sparkles },
  { code: 'accessible', label: 'Wheelchair accessible', icon: Home },
  { code: 'beach_access', label: 'Beach access', icon: Home },
  { code: 'all_inclusive', label: 'All-inclusive available', icon: Sparkles }
]

const propertyTypes = [
  'Hostels', 'Inns', 'Spa hotels', 'Beach hotels', 'Bed and breakfasts',
  'Boutique hotels', 'Motels', 'Resorts', 'Other'
]

const brands = [
  'Accor Live Limitless', 'Best Western International', 'Four Seasons', 'Hilton Honors', 'Hyatt',
  'IHG Hotels & Resorts', 'Marriott Bonvoy', 'Swiss-Belhotel International', 'Wyndham Hotels & Resorts'
]

const sortItems = [
  { label: 'Relevance', value: '' },
  { label: 'Lowest price', value: 'price_asc' },
  { label: 'Highest rating', value: 'rating_desc' },
  { label: 'Most reviewed', value: 'reviews_desc' }
]

const classCards = [
  { value: '2', title: '2-star', note: 'Just the basics' },
  { value: '3', title: '3-star', note: 'Quality comfort' },
  { value: '4', title: '4-star', note: 'Lots of extras' },
  { value: '5', title: '5-star', note: 'Top service' }
]

export default function HotelAllFilters({ params, resultCount, onChange, onToggle, onClearAll, onClose }: Props) {
  const [propertyTab, setPropertyTab] = useState<'hotels' | 'rentals'>('hotels')
  const selected = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean)
  const rating = params.get('minRating') ?? ''
  const minPrice = Number(params.get('minNightlyPrice') ?? 0)
  const maxPrice = Number(params.get('maxNightlyPrice') ?? 10000)
  const hotelClasses = selected('hotelClasses')
  const amenityCodes = selected('amenityCodes')
  const propertySelected = selected('propertyTypes')
  const offersSelected = selected('offers')
  const brandsSelected = selected('brands')

  return createPortal(
    <div className="hotel-all-modal" role="dialog" aria-modal="true" aria-label="Filters">
      <div className="hotel-all-head">
        <strong>Filters</strong>
        <button type="button" aria-label="Close filters" onClick={onClose}><X size={20} /></button>
      </div>
      <div className="hotel-all-body">
        <section className="hotel-all-section">
          <h3>Sort by</h3>
          <div className="hotel-radio-list">
            {sortItems.map(item => (
              <label key={item.label}>
                <input type="radio" name="all-sort" checked={(params.get('staySort') ?? '') === item.value} onChange={() => onChange('staySort', item.value, true)} />
                {item.label}
              </label>
            ))}
          </div>
        </section>

        <section className="hotel-all-section">
          <h3>Price</h3>
          <div className="hotel-all-price-values"><span>$0</span><span>$10,000+</span></div>
          <div className="hotel-all-histogram" aria-hidden="true">
            {Array.from({ length: 30 }, (_, index) => (
              <span key={index} style={{ height: `${10 + ((index * 7) % 22)}px` }} />
            ))}
          </div>
          <div className="hotel-price-slider">
            <input type="range" min="0" max="10000" step="50" value={minPrice} aria-label="Minimum nightly price" onChange={event => onChange('minNightlyPrice', event.target.value, true)} />
            <input type="range" min="0" max="10000" step="50" value={maxPrice} aria-label="Maximum nightly price" onChange={event => onChange('maxNightlyPrice', event.target.value, true)} />
          </div>
        </section>

        <section className="hotel-all-section">
          <h3>Property type</h3>
          <div className="hotel-all-tabs">
            <button type="button" className={propertyTab === 'hotels' ? 'selected' : ''} onClick={() => setPropertyTab('hotels')}>Hotels</button>
            <button type="button" className={propertyTab === 'rentals' ? 'selected' : ''} onClick={() => setPropertyTab('rentals')}>Holiday rentals</button>
          </div>
          <div className="hotel-check-list">
            {propertyTypes.map(label => {
              const value = label.toLowerCase().replace(/\s+/g, '_')
              return <label key={label}><input type="checkbox" checked={propertySelected.includes(value)} onChange={() => onToggle('propertyTypes', value)} />{label}</label>
            })}
          </div>
        </section>

        <section className="hotel-all-section">
          <h3>Offers</h3>
          <div className="hotel-check-list">
            {['Free cancellation', 'Special offers'].map(label => {
              const value = label.toLowerCase().replace(/\s+/g, '_')
              return <label key={label}><input type="checkbox" checked={offersSelected.includes(value)} onChange={() => onToggle('offers', value)} />{label}</label>
            })}
          </div>
        </section>

        <section className="hotel-all-section">
          <h3>Guest rating</h3>
          <div className="hotel-segmented">
            {[
              { label: 'Any', value: '' },
              { label: '★ 3.5+', value: '3.5' },
              { label: '★ 4.0+', value: '4' },
              { label: '★ 4.5+', value: '4.5' }
            ].map(item => (
              <button key={item.value} type="button" className={rating === item.value ? 'selected' : ''} onClick={() => onChange('minRating', item.value, true)}>{item.label}</button>
            ))}
          </div>
        </section>

        <section className="hotel-all-section">
          <h3>Hotel class</h3>
          <div className="hotel-class-grid">
            {classCards.map(card => (
              <button key={card.value} type="button" className={hotelClasses.includes(card.value) ? 'selected' : ''} onClick={() => onToggle('hotelClasses', card.value)}>
                <strong>{card.title}</strong><span>{card.note}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="hotel-all-section">
          <h3>Amenities</h3>
          <div className="hotel-amenity-grid">
            {amenities.map(item => {
              const Icon = item.icon
              return (
                <button key={item.code} type="button" className={amenityCodes.includes(item.code) ? 'selected' : ''} onClick={() => onToggle('amenityCodes', item.code)}>
                  <Icon size={22} aria-hidden="true" /><span>{item.label}</span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="hotel-all-section">
          <h3>Sustainability</h3>
          <label className="hotel-all-check">
            <input type="checkbox" checked={params.has('ecoCertified')} onChange={() => onToggle('ecoCertified', 'true')} />
            Eco-certified
          </label>
        </section>

        <section className="hotel-all-section">
          <h3>Brands</h3>
          <div className="hotel-check-list">
            {brands.map(label => {
              const value = label.toLowerCase().replace(/\s+/g, '_').replace(/&/g, 'and')
              return <label key={label}><input type="checkbox" checked={brandsSelected.includes(value)} onChange={() => onToggle('brands', value)} />{label}<ChevronDown size={15} /></label>
            })}
          </div>
        </section>
      </div>
      <div className="hotel-all-foot">
        <span>{resultCount.toLocaleString('en-US')} results</span>
        <button type="button" onClick={onClearAll}>Clear all</button>
      </div>
    </div>,
    document.body
  )
}
