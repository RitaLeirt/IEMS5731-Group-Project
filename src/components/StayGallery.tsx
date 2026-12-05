import { useState } from 'react'
import { Maximize2 } from 'lucide-react'
import Modal from './Modal'

export default function StayGallery({ image, name }: { image: string; name: string }) {
  const [open, setOpen] = useState(false)
  const description = 'Sample illustration of ' + name
  return <div className="stay-gallery">
    <figure className="stay-photo">
      <button type="button" onClick={() => setOpen(true)} aria-label="Enlarge property illustration">
        <img src={image} alt={description} />
        <span aria-hidden="true"><Maximize2 size={17} /></span>
      </button>
      <figcaption>Sample property illustration</figcaption>
    </figure>
    <Modal open={open} title={name + ' photo preview'} onClose={() => setOpen(false)} panelClassName="stay-gallery-dialog">
      <img src={image} alt={description} />
    </Modal>
  </div>
}
