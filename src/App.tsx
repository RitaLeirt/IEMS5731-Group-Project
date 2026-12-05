import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom'
import Header from './components/Header'
import SideMenu from './components/SideMenu'
import Modal from './components/Modal'
import FlightsHome from './pages/FlightsHome'
import FlightJourney from './pages/FlightJourney'
import HotelDetail from './pages/HotelDetail'
import Explore from './pages/Explore'
import Hotels from './pages/Hotels'
import VacationRentals from './pages/VacationRentals'
import RentalDetail from './pages/RentalDetail'
import Settings from './pages/Settings'
import CalendarPage from './pages/CalendarPage'
import { currencySymbol } from './mock/data'
import { cabinLabels } from './services/journey'
import type { ExploreFilters } from './services/exploreService'
import type { Cabin, TripType } from './types'

export interface SearchState {
  origin: string
  destination: string
  tripType: TripType
  cabin: Cabin
  depart: string
  returnDate: string
  exploreFilters?: ExploreFilters
}

const defaultSearch: SearchState = {
  origin: 'Shanghai (PVG)',
  destination: 'Hong Kong (HKG)',
  tripType: 'round_trip',
  cabin: 'economy',
  depart: '2027-01-07',
  returnDate: '2027-01-14',
}

function searchFromLink(query:string):SearchState|undefined {
  const params = new URLSearchParams(query)
  const destination = params.get('destination')
  const cabin = params.get('cabin') as Cabin | null
  const depart = params.get('depart')
  const returnDate = params.get('returnDate')
  const isDate = (value:string|null):value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
  if (!destination || !cabin || !Object.prototype.hasOwnProperty.call(cabinLabels,cabin) || !isDate(depart) || !isDate(returnDate) || returnDate < depart) return
  return {...defaultSearch,destination,cabin,depart,returnDate,exploreFilters:{
    stops:params.get('stops')||'',budget:params.get('budget')||'',maxHours:params.get('maxHours')||'',
    airline:params.get('airline')||'',alliance:params.get('alliance')||'',carryOn:params.get('carryOn')==='1'?1:0,
  }}
}

function Shell() {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [currencyModal, setCurrencyModal] = useState(false)
  const [currency, setCurrency] = useState('USD')
  const [search, setSearch] = useState<SearchState>(() => {
    const linked = location.pathname === '/flights/results' ? searchFromLink(location.search) : undefined
    if (linked) return linked
    try {
      const raw = localStorage.getItem('flight-demo-search')
      return raw ? { ...defaultSearch, ...JSON.parse(raw) } : defaultSearch
    } catch { return defaultSearch }
  })
  const navigate = useNavigate()

  useEffect(() => {
    localStorage.setItem('flight-demo-search', JSON.stringify(search))
  }, [search])

  const updateSearch = (next: SearchState) => {
    setSearch(next)
    navigate('/flights/results')
  }

  return (
    <div className="app-shell">
      <Header onMenu={() => setMenuOpen(true)} currency={currencySymbol(currency)} onCurrency={() => setCurrencyModal(true)} />
      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} onCurrency={() => { setMenuOpen(false); setCurrencyModal(true) }} />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Navigate to="/flights" replace />} />
          <Route path="/travel" element={<Navigate to="/flights" replace />} />
          <Route path="/flights" element={<FlightsHome search={search} onSearch={updateSearch} />} />
          <Route path="/flights/results" element={<FlightJourney onSearch={updateSearch} search={search} />} />
          <Route path="/calendar" element={<CalendarPage search={search} setSearch={setSearch} />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/hotels/:id" element={<HotelDetail />} />
          <Route path="/hotels" element={<Hotels />} />
          <Route path="/vacation-rentals" element={<VacationRentals />} />
          <Route path="/vacation-rentals/:id" element={<RentalDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
      <Modal open={currencyModal} title="Select currency" onClose={() => setCurrencyModal(false)}>
        <p className="section-label">POPULAR</p>
        <div className="currency-grid">
          {[
            ['British Pound', 'GBP'], ['Chinese Yuan', 'CNY'], ['Euro', 'EUR'],
            ['Hong Kong Dollar', 'HKD'], ['Japanese Yen', 'JPY'], ['US Dollar', 'USD'],
          ].map(([name, code]) => (
            <button key={code} className={currency === code ? 'selected' : ''} onClick={() => setCurrency(code)}>
              <span>{name}</span><b>{code}</b>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  )
}

export default function App() {
  return <BrowserRouter><Shell /></BrowserRouter>
}
