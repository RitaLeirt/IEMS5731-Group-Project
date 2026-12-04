import type {
  Airline,
  Airport,
  Destination,
  FilterOptionSet,
  FlightOffer,
  Hotel,
  Rental,
} from '../types'

const photo = (label: string, color: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${color}"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs><rect width="640" height="400" fill="url(#g)"/><text x="32" y="360" font-family="Arial" font-size="42" font-weight="700" fill="#202124">${label}</text></svg>`,
  )}`

export const airports: Airport[] = [
  { code: 'PVG', name: 'Shanghai Pudong International Airport', city: 'Shanghai', country: 'China', lat: 31.1443, lng: 121.8083 },
  { code: 'SHA', name: 'Shanghai Hongqiao International Airport', city: 'Shanghai', country: 'China', lat: 31.1979, lng: 121.3363 },
  { code: 'HKG', name: 'Hong Kong International Airport', city: 'Hong Kong', country: 'China', lat: 22.308, lng: 113.9185 },
  { code: 'TPE', name: 'Taiwan Taoyuan International Airport', city: 'Taipei', country: 'China', lat: 25.0777, lng: 121.2328 },
  { code: 'NRT', name: 'Narita International Airport', city: 'Tokyo', country: 'Japan', lat: 35.772, lng: 140.3929 },
  { code: 'HND', name: 'Haneda Airport', city: 'Tokyo', country: 'Japan', lat: 35.5494, lng: 139.7798 },
  { code: 'BKK', name: 'Suvarnabhumi Airport', city: 'Bangkok', country: 'Thailand', lat: 13.69, lng: 100.7501 },
  { code: 'SIN', name: 'Singapore Changi Airport', city: 'Singapore', country: 'Singapore', lat: 1.3644, lng: 103.9915 },
  { code: 'ICN', name: 'Incheon International Airport', city: 'Seoul', country: 'South Korea', lat: 37.4602, lng: 126.4407 },
  { code: 'KHH', name: 'Kaohsiung International Airport', city: 'Kaohsiung', country: 'China', lat: 22.5773, lng: 120.3018 },
  { code: 'RMQ', name: 'Taichung International Airport', city: 'Taichung', country: 'China', lat: 24.2637, lng: 120.6251 },
  { code: 'HAN', name: 'Noi Bai International Airport', city: 'Hanoi', country: 'Vietnam', lat: 21.2212, lng: 105.8072 },
  { code: 'SGN', name: 'Tan Son Nhat International Airport', city: 'Ho Chi Minh City', country: 'Vietnam', lat: 10.824, lng: 106.6519 },
  { code: 'CNX', name: 'Chiang Mai International Airport', city: 'Chiang Mai', country: 'Thailand', lat: 18.7668, lng: 98.9626 },
  { code: 'HKT', name: 'Phuket International Airport', city: 'Phuket', country: 'Thailand', lat: 8.1132, lng: 98.3169 },
]

export const airlines: Airline[] = [
  { code: '9C', name: 'Spring', logo: '9C' },
  { code: 'CX', name: 'Cathay Pacific', logo: 'CX' },
  { code: 'MU', name: 'China Eastern', logo: 'MU' },
  { code: 'CI', name: 'China Airlines', logo: 'CI' },
  { code: 'BR', name: 'EVA Air', logo: 'BR' },
  { code: 'NH', name: 'ANA', logo: 'NH' },
  { code: 'TG', name: 'Thai Airways', logo: 'TG' },
  { code: 'SQ', name: 'Singapore Airlines', logo: 'SQ' },
]

export const offers: FlightOffer[] = [
  { id: 'offer-001', airlineCode: '9C', price: 316, currency: 'USD', durationMinutes: 180, stops: 0, departTime: '09:15', arriveTime: '12:15', emissionsKg: 237, bestScore: 91, segments: [{ origin: 'PVG', destination: 'HKG', departAt: '2027-01-07T09:15:00+08:00', arriveAt: '2027-01-07T12:15:00+08:00', flightNumber: '9C 8715', aircraft: 'Airbus A320', cabin: 'economy' }] },
  { id: 'offer-002', airlineCode: 'CX', price: 413, currency: 'USD', durationMinutes: 170, stops: 0, departTime: '07:10', arriveTime: '10:00', emissionsKg: 206, lowEmissions: true, bestScore: 88, segments: [{ origin: 'PVG', destination: 'HKG', departAt: '2027-01-07T07:10:00+08:00', arriveAt: '2027-01-07T10:00:00+08:00', flightNumber: 'CX 361', aircraft: 'Airbus A330', cabin: 'economy' }] },
  { id: 'offer-003', airlineCode: 'CX', price: 413, currency: 'USD', durationMinutes: 180, stops: 0, departTime: '12:50', arriveTime: '15:50', emissionsKg: 235, bestScore: 87, segments: [{ origin: 'PVG', destination: 'HKG', departAt: '2027-01-07T12:50:00+08:00', arriveAt: '2027-01-07T15:50:00+08:00', flightNumber: 'CX 365', aircraft: 'Boeing 777', cabin: 'economy' }] },
  { id: 'offer-004', airlineCode: 'MU', price: 289, currency: 'USD', durationMinutes: 185, stops: 0, departTime: '14:20', arriveTime: '17:25', emissionsKg: 242, bestScore: 85, segments: [{ origin: 'PVG', destination: 'HKG', departAt: '2027-01-07T14:20:00+08:00', arriveAt: '2027-01-07T17:25:00+08:00', flightNumber: 'MU 501', aircraft: 'Airbus A321', cabin: 'economy' }] },
  { id: 'offer-005', airlineCode: 'CI', price: 372, currency: 'USD', durationMinutes: 295, stops: 1, departTime: '08:30', arriveTime: '13:25', emissionsKg: 318, bestScore: 79, segments: [{ origin: 'PVG', destination: 'TPE', departAt: '2027-01-07T08:30:00+08:00', arriveAt: '2027-01-07T10:20:00+08:00', flightNumber: 'CI 504', aircraft: 'Airbus A350', cabin: 'economy' }, { origin: 'TPE', destination: 'HKG', departAt: '2027-01-07T11:40:00+08:00', arriveAt: '2027-01-07T13:25:00+08:00', flightNumber: 'CI 919', aircraft: 'Boeing 737', cabin: 'economy' }] },
  { id: 'offer-006', airlineCode: 'BR', price: 401, currency: 'USD', durationMinutes: 310, stops: 1, departTime: '10:05', arriveTime: '15:15', emissionsKg: 305, lowEmissions: true, bestScore: 78, segments: [{ origin: 'PVG', destination: 'TPE', departAt: '2027-01-07T10:05:00+08:00', arriveAt: '2027-01-07T12:00:00+08:00', flightNumber: 'BR 721', aircraft: 'Boeing 777', cabin: 'economy' }, { origin: 'TPE', destination: 'HKG', departAt: '2027-01-07T13:30:00+08:00', arriveAt: '2027-01-07T15:15:00+08:00', flightNumber: 'BR 827', aircraft: 'Airbus A321', cabin: 'economy' }] },
  { id: 'offer-007', airlineCode: 'NH', price: 468, currency: 'USD', durationMinutes: 340, stops: 1, departTime: '06:45', arriveTime: '12:25', emissionsKg: 356, bestScore: 74, segments: [{ origin: 'PVG', destination: 'NRT', departAt: '2027-01-07T06:45:00+08:00', arriveAt: '2027-01-07T10:40:00+09:00', flightNumber: 'NH 920', aircraft: 'Boeing 787', cabin: 'economy' }, { origin: 'NRT', destination: 'HKG', departAt: '2027-01-07T11:50:00+09:00', arriveAt: '2027-01-07T12:25:00+08:00', flightNumber: 'NH 811', aircraft: 'Boeing 767', cabin: 'economy' }] },
  { id: 'offer-008', airlineCode: 'SQ', price: 522, currency: 'USD', durationMinutes: 360, stops: 1, departTime: '13:10', arriveTime: '19:10', emissionsKg: 381, bestScore: 70, segments: [{ origin: 'PVG', destination: 'SIN', departAt: '2027-01-07T13:10:00+08:00', arriveAt: '2027-01-07T18:30:00+08:00', flightNumber: 'SQ 827', aircraft: 'Airbus A350', cabin: 'economy' }, { origin: 'SIN', destination: 'HKG', departAt: '2027-01-07T19:00:00+08:00', arriveAt: '2027-01-07T19:10:00+08:00', flightNumber: 'SQ 1', aircraft: 'Airbus A380', cabin: 'economy' }] },
]

export const destinations: Destination[] = [
  { id: 'hkg', city: 'Hong Kong', country: 'China, Hong Kong SAR', lat: 22.3193, lng: 114.1694, dateRange: '7–14 Jan 2027', price: 316, currency: 'USD', stops: 0, duration: '3 hrs', image: photo('Hong Kong', '#8ec5fc'), flights: [{ airline: 'Spring', price: 316, duration: '3 hrs', route: 'PVG–HKG' }, { airline: 'Cathay Pacific', price: 413, duration: '2 hrs 50 min', route: 'PVG–HKG' }], hotels: [{ name: 'The Nap @ K11 Tsim Sha Tsui', rating: 2.9, reviews: '243', price: 28, tag: '★★' }, { name: 'Ramada Hong Kong Harbour View', rating: 3.4, reviews: '3.8k', price: 92, tag: '★★★' }] },
  { id: 'bkk', city: 'Bangkok', country: 'Thailand', lat: 13.7563, lng: 100.5018, dateRange: '7–13 Jan 2027', price: 434, currency: 'USD', stops: 0, duration: '4 hrs 55 min', image: photo('Bangkok', '#f9d423'), flights: [{ airline: 'Thai Airways', price: 434, duration: '4 hrs 55 min', route: 'PVG–BKK' }], hotels: [{ name: 'Bangkok Center Hotel', rating: 4.1, reviews: '1.2k', price: 46, tag: '★★★★' }] },
  { id: 'han', city: 'Hanoi', country: 'Vietnam', lat: 21.0278, lng: 105.8342, dateRange: '6–13 May 2027', price: 423, currency: 'USD', stops: 0, duration: '3 hrs 55 min', image: photo('Hanoi', '#a8e063'), flights: [{ airline: 'Vietnam Airlines', price: 423, duration: '3 hrs 55 min', route: 'PVG–HAN' }], hotels: [] },
  { id: 'cnx', city: 'Chiang Mai', country: 'Thailand', lat: 18.7883, lng: 98.9853, dateRange: '7–14 Jan 2027', price: 462, currency: 'USD', stops: 1, duration: '16 hrs 40 min', image: photo('Chiang Mai', '#f6d365'), flights: [], hotels: [] },
  { id: 'sgn', city: 'Ho Chi Minh City', country: 'Vietnam', lat: 10.8231, lng: 106.6297, dateRange: '19–26 Mar 2027', price: 380, currency: 'USD', stops: 0, duration: '3 hrs', image: photo('Ho Chi Minh City', '#ff9a9e'), flights: [], hotels: [] },
  { id: 'hkt', city: 'Phuket', country: 'Thailand', lat: 7.8804, lng: 98.3923, dateRange: '27 Feb–6 Mar 2027', price: 462, currency: 'USD', stops: 0, duration: '4 hrs 30 min', image: photo('Phuket', '#84fab0'), flights: [], hotels: [] },
  { id: 'sin', city: 'Singapore', country: 'Singapore', lat: 1.3521, lng: 103.8198, dateRange: '10–17 Feb 2027', price: 512, currency: 'USD', stops: 0, duration: '5 hrs 20 min', image: photo('Singapore', '#30cfd0'), flights: [], hotels: [] },
  { id: 'nrt', city: 'Tokyo', country: 'Japan', lat: 35.6762, lng: 139.6503, dateRange: '27 Dec–5 Jan 2027', price: 7141, currency: 'TWD', stops: 0, duration: '3 hrs', image: photo('Tokyo', '#ff6b6b'), flights: [], hotels: [] },
]

export const hotels: Hotel[] = [
  { id: 'h1', name: 'the Arca', city: 'Hong Kong', rating: 4.4, reviews: '1.3k', star: 4, price: 1169, currency: 'CNY', amenities: ['Hot tub', 'Pool'], image: photo('the Arca', '#74ebd5'), sponsored: true, lat: 22.28, lng: 114.18 },
  { id: 'h2', name: 'The Peninsula Hong Kong', city: 'Hong Kong', rating: 4.6, reviews: '7.7k', star: 5, price: 3963, currency: 'CNY', amenities: ['Hot tub', 'Spa'], image: photo('Peninsula', '#fbc2eb'), sponsored: true, lat: 22.295, lng: 114.17 },
  { id: 'h3', name: 'Regala Skycity Hotel', city: 'Hong Kong', rating: 4.1, reviews: '2.3k', star: 4, price: 913, currency: 'CNY', amenities: ['Pool', 'Pet-friendly'], image: photo('Regala', '#a1c4fd'), sponsored: true, lat: 22.31, lng: 113.94 },
  { id: 'h4', name: 'The Nap @ K11 Tsim Sha Tsui', city: 'Hong Kong', rating: 2.9, reviews: '243', star: 2, price: 190, currency: 'CNY', amenities: ['Free Wi-Fi', 'Air conditioning'], image: photo('The Nap', '#c2e9fb'), lat: 22.297, lng: 114.172 },
  { id: 'h5', name: 'Ramada Hong Kong Harbour View', city: 'Hong Kong', rating: 3.4, reviews: '3.8k', star: 3, price: 452, currency: 'CNY', amenities: ['Free Wi-Fi', 'Pool'], image: photo('Ramada', '#d4fc79'), lat: 22.289, lng: 114.16 },
  { id: 'h6', name: 'Rambler Oasis Hotel', city: 'Hong Kong', rating: 3.1, reviews: '2.5k', star: 3, price: 238, currency: 'CNY', amenities: ['Free Wi-Fi'], image: photo('Rambler', '#f6d365'), lat: 22.35, lng: 114.14 },
]

const amenityCodes = ['wifi', 'air_conditioning', 'pool', 'kitchen', 'patio_or_deck', 'child_friendly']
const review = (source: string, score: string, count: number) => ({
  source,
  score,
  count,
  text: 'Great location and comfortable stay. The host communicated clearly and check-in was smooth. Everything matched the listing description.',
  visited: 'Visited in August 2024',
})

export const rentals: Rental[] = [
  { id: 'r1', title: 'Tsim Sha Tsui Bedrooms', city: 'Hong Kong', rating: 4.5, reviewCount: 8, propertyType: 'apartments', bedrooms: 4, bathrooms: 4, sleeps: 8, amenities: amenityCodes, pricePerNight: 502, currency: 'CNY', image: photo('Tsim Sha Tsui Bedrooms', '#e0c3fc'), provider: 'Bluepillow.hk', lat: 22.297, lng: 114.172, neighbourhood: 'Tsim Sha Tsui', nearbyScore: 4.6, reviews: [review('Bluepillow.hk', '8.9/10', 8)] },
  { id: 'r2', title: 'The One Inn', city: 'Hong Kong', rating: 4.7, reviewCount: 12, propertyType: 'houses', bedrooms: 7, bathrooms: 16, sleeps: 14, amenities: ['wifi', 'air_conditioning', 'kitchen'], pricePerNight: 443, currency: 'CNY', image: photo('The One Inn', '#84fab0'), provider: 'StayDemo', lat: 22.302, lng: 114.169, neighbourhood: 'Yau Ma Tei', nearbyScore: 4.5, reviews: [review('StayDemo', '9.2/10', 12)] },
  { id: 'r3', title: 'BORUI Plaza Residences', city: 'Hong Kong', rating: 4.7, reviewCount: 8, propertyType: 'apartments', bedrooms: 2, bathrooms: 2, sleeps: 4, amenities: ['wifi', 'pool'], pricePerNight: 395, currency: 'CNY', image: photo('BORUI Plaza', '#ffecd2'), provider: 'DemoStay', lat: 22.285, lng: 114.18, neighbourhood: 'Mong Kok', nearbyScore: 4.4, reviews: [review('DemoStay', '9.1/10', 8)] },
  { id: 'r4', title: 'Harbour View Loft', city: 'Hong Kong', rating: 4.3, reviewCount: 21, propertyType: 'apartments', bedrooms: 1, bathrooms: 1, sleeps: 2, amenities: ['wifi', 'kitchen'], pricePerNight: 620, currency: 'CNY', image: photo('Harbour Loft', '#a1c4fd'), provider: 'Bluepillow.hk', lat: 22.293, lng: 114.168, neighbourhood: 'Central', nearbyScore: 4.8, reviews: [review('Bluepillow.hk', '8.7/10', 21)] },
  { id: 'r5', title: 'Causeway Bay Garden Studio', city: 'Hong Kong', rating: 4.2, reviewCount: 16, propertyType: 'apartments', bedrooms: 1, bathrooms: 1, sleeps: 3, amenities: ['wifi', 'air_conditioning'], pricePerNight: 512, currency: 'CNY', image: photo('Causeway Bay', '#fbc2eb'), provider: 'StayDemo', lat: 22.281, lng: 114.194, neighbourhood: 'Causeway Bay', nearbyScore: 4.7, reviews: [review('StayDemo', '8.5/10', 16)] },
  { id: 'r6', title: 'TST Family House', city: 'Hong Kong', rating: 4.6, reviewCount: 9, propertyType: 'houses', bedrooms: 3, bathrooms: 2, sleeps: 6, amenities: ['wifi', 'kitchen', 'child_friendly'], pricePerNight: 730, currency: 'CNY', image: photo('TST Family House', '#fdcbf1'), provider: 'DemoStay', lat: 22.295, lng: 114.175, neighbourhood: 'Tsim Sha Tsui', nearbyScore: 4.6, reviews: [review('DemoStay', '9.0/10', 9)] },
]

export const filterOptions: FilterOptionSet = {
  price: { min: 0, max: 1600, unlimitedSuffix: '+', step: 50 },
  amenities: [
    { code: 'wifi', label: 'Free Wi-Fi' }, { code: 'fitness_centre', label: 'Fitness centre' },
    { code: 'air_conditioning', label: 'Air-conditioned' }, { code: 'child_friendly', label: 'Child-friendly' },
    { code: 'pool', label: 'Pool' }, { code: 'pet_friendly', label: 'Pet-friendly' },
    { code: 'hot_tub', label: 'Hot tub' }, { code: 'kitchen', label: 'Kitchen' },
    { code: 'patio_or_deck', label: 'Patio or deck' }, { code: 'outdoor_grill', label: 'Outdoor grill' },
    { code: 'cot', label: 'Cot' }, { code: 'fireplace', label: 'Fireplace' },
  ],
  propertyTypes: [
    { code: 'houses', label: 'Houses' }, { code: 'apartments', label: 'Apartments' },
    { code: 'bungalows', label: 'Bungalows' }, { code: 'villas', label: 'Villas' },
    { code: 'cottages', label: 'Cottages' }, { code: 'houseboats', label: 'Houseboats' },
    { code: 'cabins', label: 'Cabins' }, { code: 'other', label: 'Other' },
  ],
  guestRatings: [
    { value: 'any', label: 'Any' }, { value: '3.5', label: '3.5+' },
    { value: '4.0', label: '4.0+' }, { value: '4.5', label: '4.5+' },
  ],
  roomOptions: ['0+', '1+', '2+', '3+', '4+', '5+'],
  sortOptions: [
    { code: 'relevance', label: 'Relevance' }, { code: 'price_asc', label: 'Lowest price' },
    { code: 'rating_desc', label: 'Highest rating' }, { code: 'reviews_desc', label: 'Most reviewed' },
  ],
}

export const currencySymbol = (currency: string) =>
  ({ USD: 'US$', CNY: 'CN¥', TWD: 'NT$', GBP: '£', EUR: '€' }[currency] ?? currency)
