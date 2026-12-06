import { Link, useLocation } from 'react-router-dom'
import { Grid3X3, Menu, Moon, User } from 'lucide-react'


import {navigationQuery} from '../services/searchState'

interface Props {
  currency: string
  onCurrency: () => void
}

const nav = [
  {
    label: 'Explore',
    to: '/explore',
    d: 'M74.02-480q0-84.2 31.98-158.27 31.98-74.08 86.93-128.91 54.96-54.84 129.04-86.94 74.07-32.1 158.27-32.1 137.48 0 242.81 79.88 105.34 79.88 144.02 204.88 4.71 14.2-2 27.25-6.72 13.06-21.16 16.54-13.43 3.71-24.99-4.38-11.55-8.1-16.51-21.3-22-72.32-73.28-128.27-51.28-55.95-122.61-85.47v17.76q0 34.76-24 60.53-24 25.76-58.76 25.76h-86.28v86.52q0 17-13.5 27.88-13.5 10.88-30.5 10.88H311.2v87.28h74.73q14.68 0 24.37 9.82 9.7 9.81 9.7 24.49v89.97h-66.28L151.39-558.76q-5 20-7 39.26-2 19.26-2 39.02 0 124.89 78.91 218.6 78.92 93.71 200.13 113.58 13.68 2.71 21.42 14.01 7.74 11.29 6.54 24.49-1.43 14.67-12.23 23.27-10.79 8.6-25.46 5.64-144.66-24.54-241.17-136.16Q74.02-328.67 74.02-480Zm753.31 355.07L716.96-234.3q-20.76 14.52-44.91 22.16-24.14 7.64-49.42 7.64-71.96 0-122.41-50.34-50.46-50.33-50.46-122.41t50.46-122.41Q550.67-550 622.75-550t122.41 50.34q50.34 50.33 50.34 122.29 0 25.52-8.14 49.54-8.14 24.03-21.66 45.79l109.37 109.37q10.43 10.19 10.81 23.87.38 13.67-9.81 23.87-10.2 10.43-24.37 10.43-14.18 0-24.37-10.43ZM696.68-303.2q30.45-30.56 30.45-74.17t-30.45-74.05q-30.44-30.45-74.05-30.45t-74.05 30.45q-30.45 30.44-30.45 74.05t30.45 74.17q30.44 30.57 74.05 30.57t74.05-30.57Z',
  },
  {
    label: 'Flights',
    to: '/flights',
    d: 'M404.7-415.74 135.57-306.93q-21.92 8.71-41.73-4.36-19.82-13.08-19.82-37.75v-19.44q0-11.72 5.24-20.93 5.24-9.22 14.2-15.94l311.24-219v-186.56q0-30.68 22.19-52.99 22.2-22.32 53.11-22.32t53.11 22.32q22.19 22.31 22.19 52.99v186.56l311.48 219q8.72 6.72 14.08 15.94 5.36 9.21 5.36 20.93v19.44q0 24.67-19.94 37.75-19.93 13.07-41.85 4.36L555.3-415.74v164.83l108.05 75.28q7.72 5.24 12.19 13.58 4.48 8.33 4.48 17.29v20.43q0 18.92-14.81 30.25-14.82 11.34-33.25 5.86L480-134.46 328.04-88.22q-18.43 5.48-33.25-5.86-14.81-11.33-14.81-30.25v-20.43q0-8.96 4.48-17.29 4.47-8.34 12.19-13.58l108.05-75.28v-164.83Z',
  },
  {
    label: 'Hotels',
    to: '/hotels',
    d: 'M67.19-191.87q-14.02 0-23.35-9.46-9.34-9.46-9.34-23.41v-531.69q0-14.04 9.51-23.34t23.53-9.3q14.03 0 23.24 9.3 9.22 9.3 9.22 23.34V-391h355.63v-244.93q0-28.1 19.96-48.12 19.96-20.02 48.41-20.02h251q62.08 0 106.29 44.21 44.21 44.21 44.21 106.29v329.07q0 14.04-9.39 23.33-9.4 9.3-23.42 9.3-14.02 0-23.35-9.46-9.34-9.46-9.34-23.41v-98.13H100v98.37q0 14.04-9.35 23.33-9.35 9.3-23.46 9.3ZM193.96-478.9q-31.39-31.34-31.39-77.53 0-46.2 31.33-77.42 31.34-31.22 77.53-31.22 46.2 0 77.42 31.17 31.22 31.16 31.22 77.35 0 46.2-31.17 77.59-31.16 31.39-77.35 31.39-46.2 0-77.59-31.33ZM521.37-391H860v-162.48q0-35.15-24.97-60.12T775-638.57H521.37V-391ZM303.93-523.93q13.5-13.5 13.5-32.5t-13.5-32.5q-13.5-13.5-32.5-13.5t-32.5 13.5q-13.5 13.5-13.5 32.5t13.5 32.5q13.5 13.5 32.5 13.5t32.5-13.5Zm-32.5-32.5Zm249.94-82.14V-391v-247.57Z',
  },
  {
    label: 'Vacation rentals',
    to: '/vacation-rentals',
    d: 'M155.22-185.5v-332.87l-56.18 43.13q-11.3 8.72-24.44 6.72-13.14-2-21.74-12.84-8.6-10.84-6.48-24.15 2.12-13.32 13.08-21.79l95.76-73.11v-83.66q0-13.86 9.52-23.24 9.53-9.39 24-9.39 13.74 0 22.86 9.25 9.12 9.24 9.12 22.91v33.93l218.26-165.46q18.42-13.43 41.04-13.43 22.61 0 40.76 13.43L901.07-526.3q10.98 8.1 12.58 21.6 1.61 13.5-6.87 24.59-8.67 10.67-21.27 12.13-12.6 1.46-23.55-7.02l-57.42-43.37v332.87q0 28.1-19.96 48.11-19.96 20.02-48.41 20.02H223.35q-28.1 0-48.12-20.02-20.01-20.01-20.01-48.11Zm65.5 2.87h225.69V-310q0-14.04 9.52-23.33 9.51-9.3 23.53-9.3 14.02 0 23.24 9.3 9.21 9.29 9.21 23.33v127.37h227.13v-385.89L479.76-765.96 220.72-568.52v385.89Zm0 0h518.32-518.32ZM193.09-766.7q-16.2 0-26.3-11.71-10.09-11.72-5.09-25.68 12.19-37.11 43.62-59.64t69.57-22.53q14.76 0 27.47-7.31 12.72-7.3 19.29-20.89 5.96-9.95 14.53-17.91 8.58-7.96 20.78-7.96 16.04 0 25.97 11.84 9.94 11.84 4.94 25.79-12.96 37.11-44.23 59.53-31.28 22.41-68.83 22.41-14.77 0-26.98 7.98-12.2 7.98-19.92 20.45-5.71 10.2-14.5 17.92-8.78 7.71-20.32 7.71Z',
  },
]

export default function Header({ currency, onCurrency }: Props) {
  const { pathname,search } = useLocation()
  const bookingParams = new URLSearchParams(search)
  const booking = pathname === '/flights/results' && (bookingParams.has('offer') || bookingParams.has('quote'))
  const exploreBrowse = pathname === '/explore' && !new URLSearchParams(search).get('selected')
  const hotelResults = pathname === '/hotels'

  return (
    <header className={exploreBrowse ? 'app-header explore-browse-header' : hotelResults ? 'app-header google-hotels-header' : 'app-header'}>
      <button type="button" className="icon-btn" aria-label="Main menu" aria-disabled="true"><Menu size={20} aria-hidden="true" /></button>
      {hotelResults ? (
        <Link to="/explore" className="google-wordmark" aria-label="Google home"><span>G</span><span>o</span><span>o</span><span>g</span><span>l</span><span>e</span></Link>
      ) : (
        <Link to="/explore" className="brand" aria-label="FlightDemo home">Flight<b>Demo</b></Link>
      )}
      {booking ? <nav className="booking-breadcrumb" aria-label="Flight navigation"><Link to={'/flights?'+navigationQuery(search,'/flights')}>Flights</Link><span aria-hidden="true"> / </span>Itinerary</nav> : <nav className="main-nav">
        {nav.map((item) => {
          const active = pathname.startsWith(item.to)
          const query = navigationQuery(search,item.to)
          const target = item.to === '/flights' ? '/flights/results?' + (query ? query + '&' : '') + 'source=flights' : item.to + '?' + query
          const label = hotelResults && item.to === '/vacation-rentals' ? 'Holiday rentals' : item.label
          return (
            <Link key={item.to} to={target} className={`nav-pill ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
              <svg viewBox="0 -960 960 960" width="20" height="20" fill="currentColor" aria-hidden="true"><path d={item.d} /></svg> <span>{label}</span>
            </Link>
          )
        })}
      </nav>}
      <div className="header-actions">
        {hotelResults ? (
          <>
            <button className="icon-btn" disabled aria-label="Google apps"><Grid3X3 size={20} /></button>
            <button className="hotel-google-avatar" disabled aria-label="Account"><User size={18} /></button>
          </>
        ) : (
          <>
            <button className="icon-btn" disabled title="Appearance unavailable in the course demo" aria-label="Change appearance"><Moon size={20} /></button>
            <button className="text-btn" onClick={onCurrency}>{currency}</button>
            <button className="icon-btn" disabled aria-label="Google apps"><Grid3X3 size={20} /></button>
            <button className="avatar" disabled aria-label="Account"><User size={18} /></button>
          </>
        )}
      </div>
    </header>
  )
}
