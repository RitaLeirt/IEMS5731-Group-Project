import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import Header from './components/Header'
import SideMenu from './components/SideMenu'
import Modal from './components/Modal'
import FlightsHome from './pages/FlightsHome'
import SearchResults from './pages/SearchResults'
import Explore from './pages/Explore'
import Hotels from './pages/Hotels'
import VacationRentals from './pages/VacationRentals'
import RentalDetail from './pages/RentalDetail'
import Settings from './pages/Settings'
import CalendarPage from './pages/CalendarPage'
import { currencySymbol } from './mock/data'
import type { Cabin, TripType } from './types'

export interface SearchState {
  origin: string
  destination: string
  tripType: TripType
  cabin: Cabin
  depart: string
  returnDate: string
}

const defaultSearch: SearchState = {
  origin: 'Shanghai (PVG)',
  destination: 'Hong Kong (HKG)',
  tripType: 'round_trip',
  cabin: 'economy',
  depart: '2027-01-07',
  returnDate: '2027-01-14',
}

function Shell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [currencyModal, setCurrencyModal] = useState(false)
  const [currency, setCurrency] = useState('USD')
  const [search, setSearch] = useState<SearchState>(() => {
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
      <div className="demo-banner">Educational Demo — Simulated Flight Data · 非 Google 官方产品</div>
      <Header onMenu={() => setMenuOpen(true)} currency={currencySymbol(currency)} onCurrency={() => setCurrencyModal(true)} />
      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} onCurrency={() => { setMenuOpen(false); setCurrencyModal(true) }} />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Navigate to="/flights" replace />} />
          <Route path="/flights" element={<FlightsHome search={search} onSearch={updateSearch} />} />
          <Route path="/flights/results" element={<SearchResults search={search} setSearch={setSearch} />} />
          <Route path="/calendar" element={<CalendarPage search={search} setSearch={setSearch} />} />
          <Route path="/explore" element={<Explore search={search} />} />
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
