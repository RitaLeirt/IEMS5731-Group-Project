import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

interface Props {
  title: string
  open: boolean
  onClose: () => void
  onClear?: () => void
  clearDisabled?: boolean
  id?: string
  children: React.ReactNode
}

export default function FilterPopover({ title, open, onClose, onClear, clearDisabled, id, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div id={id} className="filter-popover" ref={ref} role="dialog" aria-label={title}>
      <div className="popover-head">
        <strong>{title}</strong>
        <button className="icon-btn small" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      <div className="popover-body">{children}</div>
      {onClear && <div className="popover-footer">
        <button className="link-btn" disabled={clearDisabled} onClick={onClear}>Clear</button>
      </div>}
    </div>
  )
}
