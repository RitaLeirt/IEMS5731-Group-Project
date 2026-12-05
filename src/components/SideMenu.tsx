import { Link, useLocation } from 'react-router-dom'
import {navigationQuery} from '../services/searchState'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  onCurrency: () => void
  onLanguage: () => void
}

export default function SideMenu({ open, onClose, onCurrency, onLanguage }: Props) {
  const { pathname,search } = useLocation()
  const isHotel = pathname.startsWith('/hotels') || pathname.startsWith('/vacation-rentals')
  if (!open) return null

  return (
    <div className="drawer-layer" role="dialog" aria-label="Side menu">
      <button className="drawer-backdrop" onClick={onClose} aria-label="Close menu" />
      <aside className="drawer">
        <div className="drawer-head">
          <span>Menu</span>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <nav className="drawer-nav">
          <Link to={'/explore?'+navigationQuery(search,'/explore')} onClick={onClose}>Explore</Link>
          <Link to={'/flights?'+navigationQuery(search,'/flights')} onClick={onClose}>Flights</Link>
          <Link to={'/hotels?'+navigationQuery(search,'/hotels')} onClick={onClose}>Hotels</Link>
          <Link to={'/vacation-rentals?'+navigationQuery(search,'/vacation-rentals')} onClick={onClose}>Vacation rentals</Link>
        </nav>
        <div className="drawer-divider" />
        <div className="drawer-group">
          <span>{isHotel ? 'Tracked hotel prices' : 'Flight deals'}</span>
          <span>{isHotel ? 'Tracked hotel prices' : 'Tracked flight prices'}</span>
          <button onClick={onCurrency}>Change currency</button>
          <button onClick={onLanguage}>Change language</button>
          <button disabled title="Unavailable in the course demo">Change location</button>
        </div>
        <div className="drawer-divider" />
        <div className="drawer-group">
          <Link to={'/settings?'+navigationQuery(search,'/settings')} onClick={onClose}>{isHotel ? 'Travel settings' : 'Flights settings'}</Link>
          <button disabled title="Unavailable in the course demo">Feedback</button>
          <button disabled title="Unavailable in the course demo">Help</button>
        </div>
      </aside>
    </div>
  )
}
