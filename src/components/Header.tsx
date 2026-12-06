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

function GoogleLogo() {
  const letter = (ch: string, color: string, key: number) => (
    <span key={key} style={{ color }}>{ch}</span>
  )
  return (
    <span className="google-logo" aria-label="Google" role="img">
      {letter('G', '#4285F4', 0)}
      {letter('o', '#EA4335', 1)}
      {letter('o', '#FBBC05', 2)}
      {letter('g', '#4285F4', 3)}
      {letter('l', '#34A853', 4)}
      {letter('e', '#EA4335', 5)}
    </span>
  )
}

export default function Header({ onMenu, currency, onCurrency }: Props) {
  const { pathname,search } = useLocation()
  const exploreBrowse = pathname === '/explore' && !new URLSearchParams(search).get('selected')

  return (
    <header className={exploreBrowse ? 'app-header explore-browse-header' : 'app-header'}>
      <button className="icon-btn" onClick={onMenu} aria-label="Main menu"><Menu size={20} /></button>
      <Link to="/explore" className="brand" aria-label="Google Travel home"><GoogleLogo /></Link>
      <nav className="main-nav">
        {nav.map((item) => {
          const active = pathname.startsWith(item.to)
          return (
            <Link key={item.to} to={item.to+'?'+navigationQuery(search,item.to)} className={`nav-pill ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
              <item.icon size={17} aria-hidden="true" fill="currentColor" strokeWidth={1.5}/> <span>{item.label}</span>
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
