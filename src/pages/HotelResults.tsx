import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Bookmark,
  BriefcaseBusiness,
  Camera,
  CarFront,
  ChevronDown,
  Info,
  MoreVertical,
  Snowflake,
  Star,
  TrendingUp,
  Utensils,
  Waves,
  Wifi,
  Wind,
  X,
  Baby,
  BedDouble,
  Home,
  type LucideIcon
} from 'lucide-react'
import { money, request, useApi, type Groups, type Page, type Place } from '../services/api'
import { readSearch } from '../services/searchState'
import type { StaySummary } from '../services/stays'
import StayMap from '../components/StayMap'
import HotelSearchField from '../components/hotel/HotelSearchField'
import HotelDatePicker from '../components/hotel/HotelDatePicker'
import HotelGuestPicker from '../components/hotel/HotelGuestPicker'
import HotelFilterBar from '../components/hotel/HotelFilterBar'
import './hotel-results.css'

const fallbackAmenities: Record<string, string> = {
  wifi: 'Free Wi-Fi',
  air_conditioning: 'Air conditioning',
  pool: 'Pool',
  kitchen: 'Kitchen',
  patio_or_deck: 'Patio or deck',
  child_friendly: 'Child-friendly',
  breakfast: 'Breakfast',
  restaurant: 'Restaurant',
  accessible: 'Accessible',
  smoke_free: 'Smoke-free property',
  pet_friendly: 'Pet-friendly',
  spa: 'Spa',
  parking: 'Parking'
}

const amenityIcons: Record<string, LucideIcon> = {
  wifi: Wifi,
  air_conditioning: Snowflake,
  pool: Waves,
  kitchen: Utensils,
  patio_or_deck: Wind,
  child_friendly: Baby,
  breakfast: Utensils,
  restaurant: Utensils,
  accessible: Home,
  smoke_free: Wind,
  pet_friendly: Home,
  spa: Waves,
  parking: CarFront
}

function amenityIcon(code: string) {
  const Icon = amenityIcons[code] ?? BedDouble
  return <Icon size={16} aria-hidden="true" />
}

function formatCount(value: number | null | undefined) {
  if (value == null) return '—'
  if (value < 1000) return String(value)
  return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`
}

function formatCity(value: string) {
  return value.split('-').filter(Boolean).map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ')
}

const providerStyles = [
  { letter: 'T', name: 'Trip.com', color: '#1668dc' },
  { letter: 'I', name: 'InterContinental', color: '#8a6a53' },
  { letter: 'H', name: 'Holiday Inn', color: '#173f8a' },
  { letter: 'A', name: 'Agoda', color: '#3d5bd6' },
  { letter: 'B', name: 'Booking.com', color: '#003b95' },
  { letter: 'E', name: 'Expedia', color: '#f6c344', text: '#202124' }
]

export default function HotelResults() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const search = readSearch(params)
  const travel = useMemo(() => ({ ...search, currency: 'USD' }), [search])
  const explicitCity = params.get('cityId')
  const location = useApi<{ items: Place[] }>(explicitCity === null ? '/places?q=' + encodeURIComponent(travel.destination) : null)
  const place = location.data?.items.find(item => item.id === travel.destination)
  const cityId = explicitCity ?? (place?.kind === 'airport' ? place.cityId : place?.id) ?? ''
  const resolvedCityName = place?.kind === 'airport' ? formatCity(place.cityId ?? '') : place?.name
  const cityName = params.get('city') ?? resolvedCityName ?? (explicitCity ? formatCity(explicitCity) : travel.destination)
  const carouselRef = useRef<HTMLDivElement>(null)
  const [saved, setSaved] = useState<string[]>([])
  const [trackPrices, setTrackPrices] = useState(false)
  const [trackInfoOpen, setTrackInfoOpen] = useState(false)
  const [updateOnMove, setUpdateOnMove] = useState(false)
  const [searchDraft, setSearchDraft] = useState(params.get('q') ?? 'hk hotel')

  useEffect(() => {
    if (params.get('currency') === 'USD') return
    const next = new URLSearchParams(params)
    next.set('currency', 'USD')
    setParams(next, { replace: true })
  }, [params, setParams])

  useEffect(() => {
    setSearchDraft(params.get('q') ?? 'hk hotel')
  }, [params])

  const change = (key: string, value: string, keepEmpty = false) => {
    const next = new URLSearchParams(params)
    if (value || keepEmpty) next.set(key, value)
    else next.delete(key)
    if (key === 'cityId') next.delete('city')
    if (key !== 'stayPage') next.delete('stayPage')
    setParams(next, { replace: true })
  }
  const selected = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean)
  const toggle = (key: string, value: string) => {
    const values = selected(key)
    change(key, values.includes(value) ? values.filter(item => item !== value).join(',') : [...values, value].join(','))
  }
  const clearAll = () => {
    const next = new URLSearchParams(params)
    for (const key of [
      'amenityCodes', 'hotelClasses', 'propertyTypes', 'minRating', 'minNightlyPrice', 'maxNightlyPrice',
      'staySort', 'offers', 'brands', 'ecoCertified', 'specialOffers'
    ]) next.delete(key)
    setParams(next, { replace: true })
  }

  const filters: Record<string, unknown> = {}
  for (const key of ['amenityCodes', 'hotelClasses', 'propertyTypes']) {
    if (params.has(key)) filters[key] = key === 'hotelClasses' ? selected(key).map(Number) : selected(key)
  }
  for (const key of ['minRating', 'minBedrooms', 'minBathrooms']) if (params.has(key)) filters[key] = Number(params.get(key))
  for (const key of ['minNightlyPrice', 'maxNightlyPrice']) if (params.has(key)) filters[key] = {
    amountMinor: Math.round(Number(params.get(key)) * 100),
    currency: 'USD'
  }
  if (params.has('staySort')) filters.sort = params.get('staySort')

  const pax = travel.travellers
  const query = {
    kind: 'hotel',
    cityId,
    checkIn: travel.depart,
    checkOut: travel.returnDate,
    adults: pax.adults,
    children: pax.children + pax.infantsInSeat + pax.infantsOnLap,
    rooms: Number(params.get('rooms') ?? 1),
    currency: 'USD',
    filters,
    page: Number(params.get('stayPage') ?? 1)
  }
  const list = useApi<Page<StaySummary>>(cityId ? '/stays/search' : null, query)
  const config = useApi<Groups>('/filters/hotels')
  const rows = list.data?.items ?? []
  const amenityOptions = useMemo(() => config.data?.groups.find(group => group.key === 'amenityCodes')?.options ?? [], [config.data])
  const amenityLabel = (code: string) => amenityOptions.find(option => option.code === code)?.label ?? fallbackAmenities[code] ?? code.replace(/_/g, ' ')

  const href = (stay: StaySummary, tab = 'Prices') => {
    const next = new URLSearchParams(params)
    next.delete('tab')
    next.delete('view')
    next.delete('stayPage')
    next.set('tab', tab)
    return `/hotels/${encodeURIComponent(stay.id)}?${next.toString()}`
  }
  const marker = (stay: StaySummary) => ({
    id: stay.id,
    label: stay.name,
    price: money(stay.nightlyPrice),
    ...stay.location
  })
  const toggleSave = (key: string) => setSaved(previous => previous.includes(key) ? previous.filter(item => item !== key) : [...previous, key])

  const setDate = (key: 'depart' | 'returnDate', value: string) => {
    if (!value) return
    if (key === 'returnDate' && value <= travel.depart) return
    if (key === 'depart' && value >= travel.returnDate) return
    change(key, value, true)
  }
  const applyDates = (depart: string, returnDate: string) => {
    const next = new URLSearchParams(params)
    next.set('depart', depart)
    next.set('returnDate', returnDate)
    next.delete('stayPage')
    setParams(next, { replace: true })
  }

  const childAges = useMemo(() => {
    const fromUrl = (params.get('childAges') ?? '').split(',').filter(Boolean).map(Number)
    return Array.from({ length: pax.children }, (_, index) => fromUrl[index] ?? 12)
  }, [params, pax.children])

  const applyGuests = (values: { adults: number; children: number; rooms: number; childAges: number[] }) => {
    const next = new URLSearchParams(params)
    next.set('adults', String(values.adults))
    next.set('children', String(values.children))
    next.set('rooms', String(values.rooms))
    next.delete('infantsInSeat')
    next.delete('infantsOnLap')
    next.set('childAges', values.childAges.join(','))
    next.delete('stayPage')
    setParams(next, { replace: true })
  }

  const handleHotelSearch = async (text: string) => {
    const cleaned = text.replace(/\b(hotels?|rental|rentals)\b/gi, '').trim() || text
    const term = /^hk\b/i.test(cleaned) ? 'Hong Kong' : cleaned
    try {
      const data = await request<{ items: Place[] }>('/places?q=' + encodeURIComponent(term))
      const picked = data.items.find(item => item.kind === 'city') ?? data.items[0]
      if (picked) {
        const next = new URLSearchParams(params)
        next.set('q', text)
        next.set('cityId', picked.id)
        next.delete('city')
        setParams(next, { replace: true })
      }
    } catch {
      // Keep the visible query when place lookup is unavailable.
    }
  }
  const handleFlightSearch = (text: string) => {
    const lower = text.toLowerCase()
    const destination = lower.includes('khh') ? 'KHH' : 'TPE'
    const next = new URLSearchParams(params)
    next.set('origin', cityId || travel.destination)
    next.set('destination', destination)
    next.set('depart', travel.depart)
    next.set('returnDate', travel.returnDate)
    next.set('currency', 'USD')
    navigate('/flights/results?' + next.toString())
  }

  const sponsored = rows.slice(0, 6)
  const scrollSponsored = () => carouselRef.current?.scrollBy({ left: 396, behavior: 'smooth' })
  const unresolved = !cityId && !location.loading
  const destinationError = location.error?.message ?? (unresolved ? 'Unknown destination. Choose a city from the search box.' : '')

  return (
    <div className="hotel-results-page" data-testid="hotel-results-page">
      <div className="hotel-results-shell">
        <section className="hotel-results-left">
          <div className="hotel-sticky-header">
            <div className="hotel-search-row">
              <HotelSearchField
                value={searchDraft}
                onChange={value => {
                  setSearchDraft(value)
                  change('q', value, true)
                }}
                onHotelSearch={handleHotelSearch}
                onFlightSearch={handleFlightSearch}
              />
              <HotelDatePicker
                depart={travel.depart}
                returnDate={travel.returnDate}
                onApply={applyDates}
                onDayChange={setDate}
              />
              <HotelGuestPicker
                adults={pax.adults}
                children={pax.children}
                rooms={Number(params.get('rooms') ?? 1)}
                childAges={childAges}
                onApply={applyGuests}
              />
            </div>

            <HotelFilterBar
              params={params}
              onChange={change}
              onToggle={toggle}
              onClearAll={clearAll}
              resultCount={list.data?.total ?? rows.length}
            />

            <div className="hotel-track-row">
              <button type="button" className="hotel-track-label" onClick={() => setTrackPrices(value => !value)}>
                <TrendingUp size={18} aria-hidden="true" />
                <span>Track prices</span>
              </button>
              <div className="hotel-track-info-wrap">
                <button type="button" className="hotel-info-btn" aria-label="About track prices" aria-expanded={trackInfoOpen} onClick={() => setTrackInfoOpen(value => !value)}><Info size={15} /></button>
                {trackInfoOpen && (
                  <div className="hotel-track-info" role="tooltip">
                    <button type="button" aria-label="Close" onClick={() => setTrackInfoOpen(false)}><X size={15} /></button>
                    <p>Receive email updates about area price changes for these filters and dates</p>
                  </div>
                )}
              </div>
              <button type="button" className={`hotel-toggle${trackPrices ? ' on' : ''}`} role="switch" aria-checked={trackPrices} aria-label="Track prices" onClick={() => setTrackPrices(value => !value)}>
                <span />
              </button>
            </div>
          </div>

          <div className="hotel-results-content">
            {destinationError ? (
              <p role="alert">{destinationError}</p>
            ) : list.error ? (
              <p role="alert">{list.error.message} <button type="button" onClick={list.retry}>Retry</button></p>
            ) : list.loading || location.loading ? (
              <p role="status">Loading hotels…</p>
            ) : (
              <>
                {sponsored.length > 0 && (
                  <section className="hotel-sponsored" aria-label={`Sponsored · ${cityName} hotels`}>
                    <div className="hotel-sponsored-title">
                      <strong>Sponsored</strong><span> · {cityName} hotels</span>
                      <button type="button" aria-label="Sponsored options"><MoreVertical size={16} /></button>
                    </div>
                    <div className="hotel-sponsored-viewport">
                      <div className="hotel-sponsored-track" ref={carouselRef}>
                        {sponsored.map((stay, index) => {
                          const provider = providerStyles[index % providerStyles.length]
                          return (
                            <article className="hotel-sponsored-card" key={`sponsored-${stay.id}`}>
                              <Link to={href(stay)} className="hotel-sponsored-image" aria-label={`Open ${stay.name}`}>
                                {stay.coverImageUrl ? <img src={stay.coverImageUrl} alt="" /> : <div className="hotel-image-placeholder" />}
                              </Link>
                              <div className="hotel-sponsored-info">
                                <h3><Link to={href(stay)}>{stay.name}</Link></h3>
                                <p className="hotel-sponsored-price">{money(stay.nightlyPrice)}</p>
                                <p className="hotel-provider"><span style={{ background: provider.color, color: provider.text ?? '#fff' }}>{provider.letter}</span>{provider.name}</p>
                                <p className="hotel-rating-line">
                                  {stay.rating ?? '—'}/5 <Star size={12} fill="currentColor" aria-hidden="true" /> <span>({formatCount(stay.reviewCount)})</span> · {stay.hotelClass ?? '3'}-star hotel
                                </p>
                                <p className="hotel-sponsored-amenities">{stay.amenityCodes.slice(0, 2).map(code => amenityLabel(code)).join(' · ')}</p>
                              </div>
                            </article>
                          )
                        })}
                      </div>
                      <button type="button" className="hotel-sponsored-next" aria-label="More sponsored hotels" onClick={scrollSponsored}><ChevronRightIcon /></button>
                    </div>
                  </section>
                )}

                <div className="hotel-results-heading">
                  <h2>{cityName} · {list.data?.total ?? 0} results</h2>
                  <button type="button" aria-label="About these results"><Info size={16} /></button>
                </div>

                {!rows.length && <p className="hotel-empty">No matching hotels.</p>}
                <div className="hotel-list">
                  {rows.map(stay => (
                    <article className="hotel-result-card" key={stay.id} aria-label={stay.name}>
                      <div className="hotel-result-media">
                        {stay.coverImageUrl ? <img src={stay.coverImageUrl} alt="" /> : <div className="hotel-image-placeholder" />}
                        <button
                          type="button"
                          className={`hotel-save${saved.includes(stay.id) ? ' saved' : ''}`}
                          aria-label={`Save ${stay.name}`}
                          aria-pressed={saved.includes(stay.id)}
                          onClick={() => toggleSave(stay.id)}
                        ><Bookmark size={18} fill={saved.includes(stay.id) ? 'currentColor' : 'none'} /></button>
                      </div>
                      <div className="hotel-result-info">
                        <div className="hotel-result-title-row">
                          <h3><Link to={href(stay)}>{stay.name}</Link></h3>
                          <strong>{money(stay.nightlyPrice)}</strong>
                        </div>
                        <p className="hotel-result-rating">
                          {stay.rating ?? '—'} <Star size={13} fill="currentColor" aria-hidden="true" /> <Link to={href(stay, 'Reviews')}>({formatCount(stay.reviewCount)})</Link>
                        </p>
                        <div className="hotel-result-amenities">
                          <span>{amenityIcon('hotel')}{stay.hotelClass ?? '2'}-star hotel</span>
                          {stay.amenityCodes.slice(0, 5).map(code => <span key={code}>{amenityIcon(code)}{amenityLabel(code)}</span>)}
                        </div>
                      </div>
                      <div className="hotel-result-action">
                        <Link to={href(stay)}>View prices</Link>
                      </div>
                    </article>
                  ))}
                </div>

                {list.data && list.data.total > 20 && (
                  <nav className="hotel-pages" aria-label="Hotel pages">
                    <button type="button" disabled={query.page <= 1} onClick={() => change('stayPage', String(query.page - 1))}>Previous</button>
                    <button type="button" disabled={query.page * 20 >= list.data.total} onClick={() => change('stayPage', String(query.page + 1))}>Next</button>
                  </nav>
                )}
              </>
            )}
          </div>
        </section>

        <aside className="hotel-map-rail" aria-label={`${cityName} hotel map`}>
          <StayMap
            kind="hotel"
            label={`${cityName} hotel map`}
            markers={rows.map(marker)}
            location
            onSelect={key => {
              const stay = rows.find(row => row.id === key)
              if (stay) navigate(href(stay))
            }}
          />
          <div className="hotel-map-overlays">
            <label className="hotel-map-update"><input type="checkbox" checked={updateOnMove} onChange={event => setUpdateOnMove(event.target.checked)} /> Update list when map moves</label>
            <div className="hotel-map-categories" role="group" aria-label="Map categories">
              <button type="button" aria-label="Transport"><CarFront size={18} /></button>
              <button type="button" aria-label="Restaurants"><Utensils size={18} /></button>
              <button type="button" aria-label="Attractions"><Camera size={18} /></button>
              <button type="button" aria-label="Hotels"><BriefcaseBusiness size={18} /></button>
            </div>
            <div className="hotel-map-bottom">
              <button type="button" className="hotel-map-close" aria-label="Close map tools"><X size={14} /></button>
              <button type="button" className="hotel-map-keyboard">Off <ChevronDown size={14} /></button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function ChevronRightIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
}
