import hotelRoom from '../assets/stays/hotel/hotel-room.jpg'
import hotelLobby from '../assets/stays/hotel/hotel-lobby.jpg'
import hotelRoomAlt from '../assets/stays/hotel/hotel-room-alt.jpg'
import apartmentInterior from '../assets/stays/rental/apartment-interior.png'
import apartmentFlat from '../assets/stays/rental/apartment-flat.jpg'
import apartmentLivingRoom from '../assets/stays/rental/apartment-living-room.jpg'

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
]

const rentalImages = [
  { url: apartmentFlat, category: 'living_area' as const, label: 'apartment living room and kitchenette' },
  { url: apartmentInterior, category: 'living_area' as const, label: 'apartment interior' },
  { url: apartmentLivingRoom, category: 'living_area' as const, label: 'apartment living room' },
]

export function getStayImages(kind: 'hotel' | 'rental', id: string, name: string): StayImage[] {
  const source = kind === 'hotel' ? hotelImages : rentalImages
  const offset = Number(id.match(/(\d+)$/)?.[1] ?? 1) % source.length
  return source.map((image, index) => ({
    id: `example-${id}-${index}`,
    url: image.url,
    alt: `Example ${image.label} for ${name}`,
    category: image.category,
    position: (index + offset) % source.length,
    isExample: true as const,
  })).sort((a, b) => a.position - b.position)
}
