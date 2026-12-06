import { lazy, Suspense, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom'
import { FlightLocaleProvider } from './components/FlightPreferences'
import Header from './components/Header'
import SideMenu from './components/SideMenu'
import Modal from './components/Modal'
import {convertMoney} from '../shared/money.mjs'
import {currencySymbol} from './mock/data'
import { readSearch, paramsFor, type SearchState } from './services/searchState'
export type {SearchState} from './services/searchState'

const FlightsHome = lazy(() => import('./pages/FlightsHome'))
const FlightJourney = lazy(() => import('./pages/FlightJourney'))
const HotelDetail = lazy(() => import('./pages/HotelDetail'))
const Explore = lazy(() => import('./pages/Explore'))
const Hotels = lazy(() => import('./pages/Hotels'))
const VacationRentals = lazy(() => import('./pages/VacationRentals'))
const RentalDetail = lazy(() => import('./pages/RentalDetail'))
const Settings = lazy(() => import('./pages/Settings'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))

function Shell() {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [currencyModal, setCurrencyModal] = useState(false)
  const navigate=useNavigate()
  const params=new URLSearchParams(location.search)
  const search=readSearch(params)
  const currency=search.currency
  const updateSearch=(next:SearchState)=>navigate('/flights/results?'+paramsFor(next))
  const setCurrency=(code:string)=>{
    for(const key of ['minPrice','maxPrice','minNightlyPrice','maxNightlyPrice']){
      if(!params.has(key))continue
      const inMinorUnits=key==='minPrice'||key==='maxPrice',factor=inMinorUnits?1:100
      const amount=Math.round(Number(params.get(key))*factor)
      if(Number.isSafeInteger(amount)&&amount>=0&&['USD','CNY','TWD'].includes(currency))params.set(key,String(convertMoney({amountMinor:amount,currency},code).amountMinor/factor))
    }
    params.set('currency',code)
    navigate({pathname:location.pathname,search:params.toString()})
    setCurrencyModal(false)
  }
  return (
    <div className="app-shell">
      <Header onMenu={() => setMenuOpen(true)} currency={currencySymbol(currency)} onCurrency={() => setCurrencyModal(true)} />
      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} onCurrency={() => { setMenuOpen(false); setCurrencyModal(true) }} />
      <main className="app-main">
        <Suspense fallback={<p role="status" className="route-loading">Loading page…</p>}>
        <Routes>
          <Route path="/" element={<Navigate to="/flights" replace />} />
          <Route path="/travel" element={<Navigate to="/flights" replace />} />
          <Route path="/flights" element={<FlightsHome search={search} onSearch={updateSearch} />} />
          <Route path="/flights/results" element={<FlightLocaleProvider><FlightJourney onSearch={updateSearch} search={search} onCurrency={setCurrency}/></FlightLocaleProvider>} />
          <Route path="/calendar" element={<CalendarPage search={search} setSearch={updateSearch} />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/hotels/:id" element={<HotelDetail />} />
          <Route path="/hotels" element={<Hotels />} />
          <Route path="/vacation-rentals" element={<VacationRentals />} />
          <Route path="/vacation-rentals/:id" element={<RentalDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
        </Suspense>
      </main>
      <Modal open={currencyModal} title="Select currency" onClose={() => setCurrencyModal(false)}>
        <p className="section-label">POPULAR</p>
        <div className="currency-grid">
          {[
            ['Chinese Yuan','CNY'], ['Taiwan Dollar','TWD'], ['US Dollar','USD'],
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
