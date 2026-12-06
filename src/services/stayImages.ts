import hotelRoom from '../assets/stays/hotel/hotel-room.jpg'
import hotelLobby from '../assets/stays/hotel/hotel-lobby.jpg'
import hotelRoomAlt from '../assets/stays/hotel/hotel-room-alt.jpg'
import hotel04 from '../assets/stays/hotel/hotel-4.jpg'
import hotel05 from '../assets/stays/hotel/hotel-5.jpg'
import hotel06 from '../assets/stays/hotel/hotel-6.jpg'
import hotel07 from '../assets/stays/hotel/hotel-7.jpg'
import hotel08 from '../assets/stays/hotel/hotel-8.jpg'
import hotel09 from '../assets/stays/hotel/hotel-9.jpg'
import hotel10 from '../assets/stays/hotel/hotel-10.jpg'
import hotel11 from '../assets/stays/hotel/hotel-11.jpg'
import hotel12 from '../assets/stays/hotel/hotel-12.jpg'
import hotel13 from '../assets/stays/hotel/hotel-13.jpg'
import hotel14 from '../assets/stays/hotel/hotel-14.jpg'
import hotel15 from '../assets/stays/hotel/hotel-15.jpg'
import hotel16 from '../assets/stays/hotel/hotel-16.jpg'
import hotel17 from '../assets/stays/hotel/hotel-17.jpg'
import hotel18 from '../assets/stays/hotel/hotel-18.jpg'
import hotel19 from '../assets/stays/hotel/hotel-19.jpg'
import hotel20 from '../assets/stays/hotel/hotel-20.jpg'
import hotel21 from '../assets/stays/hotel/hotel-21.jpg'
import hotel22 from '../assets/stays/hotel/hotel-22.jpg'
import hotel23 from '../assets/stays/hotel/hotel-23.jpg'
import hotel24 from '../assets/stays/hotel/hotel-24.jpg'
import hotel25 from '../assets/stays/hotel/hotel-25.jpg'
import hotel26 from '../assets/stays/hotel/hotel-26.jpg'
import hotel27 from '../assets/stays/hotel/hotel-27.jpg'
import hotel28 from '../assets/stays/hotel/hotel-28.jpg'
import hotel29 from '../assets/stays/hotel/hotel-29.jpg'
import hotel30 from '../assets/stays/hotel/hotel-30.jpg'
import apartmentFlat from '../assets/stays/rental/apartment-flat.jpg'
import apartmentLivingRoom from '../assets/stays/rental/apartment-living-room.jpg'
import rental04 from '../assets/stays/rental/rental-4.jpg'
import rental05 from '../assets/stays/rental/rental-5.jpg'
import rental06 from '../assets/stays/rental/rental-6.jpg'
import rental07 from '../assets/stays/rental/rental-7.jpg'
import rental08 from '../assets/stays/rental/rental-8.jpg'
import rental09 from '../assets/stays/rental/rental-9.jpg'
import rental10 from '../assets/stays/rental/rental-10.jpg'
import rental11 from '../assets/stays/rental/rental-11.jpg'
import rental12 from '../assets/stays/rental/rental-12.jpg'
import rental13 from '../assets/stays/rental/rental-13.jpg'
import rental14 from '../assets/stays/rental/rental-14.jpg'
import rental15 from '../assets/stays/rental/rental-15.jpg'
import rental16 from '../assets/stays/rental/rental-16.jpg'
import rental17 from '../assets/stays/rental/rental-17.jpg'
import rental18 from '../assets/stays/rental/rental-18.jpg'
import rental19 from '../assets/stays/rental/rental-19.jpg'
import rental20 from '../assets/stays/rental/rental-20.jpg'
import rental21 from '../assets/stays/rental/rental-21.jpg'
import rental22 from '../assets/stays/rental/rental-22.jpg'
import rental23 from '../assets/stays/rental/rental-23.jpg'
import rental24 from '../assets/stays/rental/rental-24.jpg'
import rental25 from '../assets/stays/rental/rental-25.jpg'
import rental26 from '../assets/stays/rental/rental-26.jpg'
import rental27 from '../assets/stays/rental/rental-27.jpg'
import rental28 from '../assets/stays/rental/rental-28.jpg'
import rental29 from '../assets/stays/rental/rental-29.jpg'
import rental30 from '../assets/stays/rental/rental-30.jpg'
import rental31 from '../assets/stays/rental/rental-31.jpg'

export type StayImage = {
  id: string
  url: string
  alt: string
  category: 'room' | 'bathroom' | 'exterior' | 'amenity' | 'living_area' | 'kitchen' | 'view' | 'other'
  position: number
  isExample: true
}

const hotelImages = [
  { url: hotelRoom, category: 'room' as const, label: 'hotel room' },
  { url: hotelLobby, category: 'exterior' as const, label: 'hotel lobby' },
  { url: hotelRoomAlt, category: 'room' as const, label: 'hotel room with city view' },
  { url: hotel04, category: 'room' as const, label: 'hotel guest room' },
  { url: hotel05, category: 'room' as const, label: 'hotel guest room' },
  { url: hotel06, category: 'room' as const, label: 'hotel suite' },
  { url: hotel07, category: 'room' as const, label: 'hotel suite interior' },
  { url: hotel08, category: 'room' as const, label: 'hotel room detail' },
  { url: hotel09, category: 'room' as const, label: 'hotel room with seating area' },
  { url: hotel10, category: 'room' as const, label: 'hotel room' },
  { url: hotel11, category: 'room' as const, label: 'hotel room interior' },
  { url: hotel12, category: 'amenity' as const, label: 'hotel lobby' },
  { url: hotel13, category: 'amenity' as const, label: 'hotel lobby interior' },
  { url: hotel14, category: 'amenity' as const, label: 'hotel lobby' },
  { url: hotel15, category: 'amenity' as const, label: 'hotel common area' },
  { url: hotel16, category: 'room' as const, label: 'hotel guest room' },
  { url: hotel17, category: 'room' as const, label: 'hotel guest room' },
  { url: hotel18, category: 'room' as const, label: 'hotel room interior' },
  { url: hotel19, category: 'room' as const, label: 'hotel room interior' },
  { url: hotel20, category: 'room' as const, label: 'hotel room' },
  { url: hotel21, category: 'room' as const, label: 'hotel guest room' },
  { url: hotel22, category: 'amenity' as const, label: 'hotel dining area' },
  { url: hotel23, category: 'amenity' as const, label: 'hotel lounge' },
  { url: hotel24, category: 'amenity' as const, label: 'hotel restaurant' },
  { url: hotel25, category: 'exterior' as const, label: 'hotel exterior' },
  { url: hotel26, category: 'exterior' as const, label: 'hotel exterior' },
  { url: hotel27, category: 'exterior' as const, label: 'boutique hotel exterior' },
  { url: hotel28, category: 'room' as const, label: 'hotel guest room' },
  { url: hotel29, category: 'living_area' as const, label: 'hotel suite living room' },
  { url: hotel30, category: 'room' as const, label: 'hotel junior suite' },
]

const rentalImages = [
  { url: apartmentFlat, category: 'living_area' as const, label: 'apartment living room and kitchenette' },
  { url: rental16, category: 'living_area' as const, label: 'apartment living room' },
  { url: apartmentLivingRoom, category: 'living_area' as const, label: 'apartment living room' },
  { url: rental04, category: 'living_area' as const, label: 'rental living room' },
  { url: rental05, category: 'living_area' as const, label: 'rental living room' },
  { url: rental06, category: 'living_area' as const, label: 'rental living room' },
  { url: rental07, category: 'living_area' as const, label: 'rental living room' },
  { url: rental08, category: 'living_area' as const, label: 'rental lounge' },
  { url: rental09, category: 'living_area' as const, label: 'rental lounge' },
  { url: rental10, category: 'living_area' as const, label: 'rental living room' },
  { url: rental11, category: 'living_area' as const, label: 'rental interior' },
  { url: rental12, category: 'living_area' as const, label: 'rental interior' },
  { url: rental13, category: 'living_area' as const, label: 'rental living room' },
  { url: rental14, category: 'living_area' as const, label: 'rental living room' },
  { url: rental15, category: 'living_area' as const, label: 'rental living room' },
  { url: rental17, category: 'living_area' as const, label: 'modern apartment living room' },
  { url: rental18, category: 'living_area' as const, label: 'apartment living room' },
  { url: rental19, category: 'living_area' as const, label: 'apartment living room' },
  { url: rental20, category: 'living_area' as const, label: 'apartment living room' },
  { url: rental21, category: 'living_area' as const, label: 'modern house living room' },
  { url: rental22, category: 'living_area' as const, label: 'modern house living room' },
  { url: rental23, category: 'living_area' as const, label: 'house living room' },
  { url: rental24, category: 'living_area' as const, label: 'house living room' },
  { url: rental25, category: 'living_area' as const, label: 'modern house living room' },
  { url: rental26, category: 'living_area' as const, label: 'modern house living room' },
  { url: rental27, category: 'living_area' as const, label: 'modern house living room' },
  { url: rental28, category: 'room' as const, label: 'apartment bedroom' },
  { url: rental29, category: 'room' as const, label: 'apartment bedroom' },
  { url: rental30, category: 'kitchen' as const, label: 'apartment kitchen' },
  { url: rental31, category: 'kitchen' as const, label: 'apartment kitchen' },
]

export function getStayImages(kind: 'hotel' | 'rental', id: string, name: string): StayImage[] {
  const source = kind === 'hotel' ? hotelImages : rentalImages
  const hash = [...id].reduce((value, character) => ((value * 31) + character.charCodeAt(0)) >>> 0, 7)
  const start = hash % source.length
  const count = 3 + (hash % 3)
  const step = 11
  return Array.from({ length: count }, (_, index) => {
    const image = source[(start + (index * step)) % source.length]
    return {
    id: `example-${id}-${index}`,
    url: image.url,
    alt: `Example ${image.label} for ${name}`,
    category: image.category,
    position: index,
    isExample: true as const,
    }
  })
}

export function getStayCoverImage(kind: 'hotel' | 'rental', id: string, name: string, remoteUrl?: string | null): string {
  if (remoteUrl && !remoteUrl.startsWith('data:image/svg+xml')) return remoteUrl
  return getStayImages(kind, id, name)[0].url
}
