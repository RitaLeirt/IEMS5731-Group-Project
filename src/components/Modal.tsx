import {useEffect,useRef,type ReactNode} from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  panelClassName?: string
}

export default function Modal({ open, title, onClose, children, footer, panelClassName }: Props) {
  const panel=useRef<HTMLDivElement>(null)
  const close=useRef(onClose)
  close.current=onClose
  useEffect(()=>{
    if(!open)return
    const previous=document.activeElement as HTMLElement|null
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){close.current();return}
      if(e.key!=='Tab')return
      const controls=panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,a[href]')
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
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  )
}
