import { Link, useLocation } from 'react-router-dom'
import { Grid3X3, Menu, Moon, User, Compass, Plane, BedDouble, House } from 'lucide-react'

import {navigationQuery} from '../services/searchState'

interface Props {
  onMenu: () => void
  currency: string
  onCurrency: () => void
}

const nav = [
  { icon: Compass, label: 'Explore', to: '/explore' },
  { icon: Plane, label: 'Flights', to: '/flights' },
  { icon: BedDouble, label: 'Hotels', to: '/hotels' },
  { icon: House, label: 'Vacation rentals', to: '/vacation-rentals' },
]

export default function Header({ onMenu, currency, onCurrency }: Props) {
  const { pathname,search } = useLocation()
  const exploreBrowse = pathname === '/explore' && !new URLSearchParams(search).get('selected')


  return (
    <header className={exploreBrowse ? 'app-header explore-browse-header' : 'app-header'}>
      <button className="icon-btn" onClick={onMenu} aria-label="Main menu"><Menu size={20} /></button>
      <div className="brand">Flight<b>Demo</b></div>
      <nav className="main-nav">
        {nav.map((item) => {
          const active = pathname.startsWith(item.to)
          return (
            <Link key={item.to} to={item.to+'?'+navigationQuery(search,item.to)} className={`nav-pill ${active ? 'active' : ''}`}>
              <item.icon size={17} aria-hidden="true"/> {item.label}
            </Link>
          )
        })}
      </nav>
      <div className="header-actions">
        <button className="icon-btn" disabled title="Appearance unavailable in the course demo" aria-label="Change appearance"><Moon size={20} /></button>
        <button className="text-btn" onClick={onCurrency}>{currency}</button>
        <button className="icon-btn" disabled aria-label="Google apps"><Grid3X3 size={20} /></button>
        <button className="avatar" disabled aria-label="Account"><User size={18} /></button>
      </div>
    </header>
  )
}
