import { Maximize2 } from 'lucide-react'

type GalleryPhoto = { id: string; url: string; alt: string; category: string }

export default function StayGallery({ photos, onOpen, expanded = false }: { photos: GalleryPhoto[]; onOpen: (id:string)=>void; expanded?: boolean }) {
  const visible = expanded ? photos : photos.slice(0, 3)
  return <div className="stay-gallery">
    <div className={expanded ? 'stay-gallery-grid stay-gallery-grid-expanded' : 'stay-gallery-grid'}>
      {visible.map((photo, index) => <button
        type="button"
        key={photo.id}
        className={index === 0 ? 'stay-gallery-tile stay-gallery-tile-hero' : 'stay-gallery-tile'}
        onClick={() => onOpen(photo.id)}
        aria-label={`Open ${photo.alt}`}
      >
        <img src={photo.url} alt={photo.alt} />
        <span aria-hidden="true"><Maximize2 size={17} /></span>
      </button>)}
    </div>

  </div>
}
