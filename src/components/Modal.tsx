import {useEffect,useRef,type ReactNode} from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  panelClassName?: string
  showCloseButton?: boolean
  hideHeader?: boolean
}

export default function Modal({ open, title, onClose, children, footer, panelClassName, hideHeader, showCloseButton = true }: Props) {
  const panel=useRef<HTMLDivElement>(null)
  const close=useRef(onClose)
  close.current=onClose
  useEffect(()=>{
    if(!open)return
    const previous=document.activeElement as HTMLElement|null
    const initial = panel.current?.querySelector<HTMLElement>('[data-modal-initial-focus="true"]')
      ?? panel.current?.querySelector<HTMLElement>('button:not(:disabled), select:not(:disabled)')
    initial?.focus()
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){close.current();return}
      if(e.key!=='Tab')return
      const controls=panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not([type="radio"]),input[type="radio"]:checked,select,a[href]')
      if(!controls?.length)return
      const first=controls[0],last=controls[controls.length-1]
      if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus()}
    }
    document.addEventListener('keydown',key)
    return ()=>{document.removeEventListener('keydown',key);previous?.focus()}
  },[open])
  if (!open) return null
  return (
    <div className="modal-layer" role="dialog" aria-modal="true" aria-label={title}>
      <button className="modal-backdrop" onClick={onClose} aria-label="Close dialog" />
      <div className={['modal-card',panelClassName].filter(Boolean).join(' ')} ref={panel}>
        {!hideHeader && <div className="modal-head">
          <h2>{title}</h2>
          {showCloseButton && <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>}
        </div>}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  )
}
