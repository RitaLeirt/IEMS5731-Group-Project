import { useState } from 'react'
import { Maximize2 } from 'lucide-react'
import Modal from './Modal'

type GalleryPhoto = { id: string; url: string; alt: string; category: string; isExample?: boolean }

export default function StayGallery({ photos, name, expanded = false }: { photos: GalleryPhoto[]; name: string; expanded?: boolean }) {
  const [open, setOpen] = useState<GalleryPhoto | null>(null)
  const visible = expanded ? photos : photos.slice(0, 3)
  const isExample = photos.some(photo => photo.isExample)
  return <div className="stay-gallery">
    <div className={expanded ? 'stay-gallery-grid stay-gallery-grid-expanded' : 'stay-gallery-grid'}>
      {visible.map((photo, index) => <button
        type="button"
        key={photo.id}
        className={index === 0 ? 'stay-gallery-tile stay-gallery-tile-hero' : 'stay-gallery-tile'}
        onClick={() => setOpen(photo)}
        aria-label={`Open ${photo.alt}`}
      >
        <img src={photo.url} alt={photo.alt} />
        <span aria-hidden="true"><Maximize2 size={17} /></span>
      </button>)}
    </div>
    <p className="stay-gallery-note">{isExample ? 'Example property imagery' : 'Property photos'} · Select an image to enlarge</p>
    <Modal open={!!open} title={name + ' photo preview'} onClose={() => setOpen(null)} panelClassName="stay-gallery-dialog">
      {open && <img src={open.url} alt={open.alt} />}
    </Modal>
  </div>
}
