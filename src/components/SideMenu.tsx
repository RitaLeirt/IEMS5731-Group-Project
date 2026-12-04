import { Link, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  onCurrency: () => void
}

export default function SideMenu({ open, onClose, onCurrency }: Props) {
  const { pathname } = useLocation()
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
          <Link to="/explore" onClick={onClose}>Explore</Link>
          <Link to="/flights" onClick={onClose}>Flights</Link>
          <Link to="/hotels" onClick={onClose}>Hotels</Link>
          <Link to="/vacation-rentals" onClick={onClose}>Vacation rentals</Link>
        </nav>
        <div className="drawer-divider" />
        <div className="drawer-group">
          <span>{isHotel ? 'Tracked hotel prices' : 'Flight deals'}</span>
          <span>{isHotel ? 'Tracked hotel prices' : 'Tracked flight prices'}</span>
          <button onClick={onCurrency}>Change currency</button>
          <button onClick={onClose}>Change language</button>
          <button onClick={onClose}>Change location</button>
        </div>
        <div className="drawer-divider" />
        <div className="drawer-group">
          <Link to="/settings" onClick={onClose}>{isHotel ? 'Travel settings' : 'Flights settings'}</Link>
          <button onClick={onClose}>Feedback</button>
          <button onClick={onClose}>Help</button>
        </div>
      </aside>
    </div>
  )
}
