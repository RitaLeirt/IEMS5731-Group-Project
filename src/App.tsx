import { useState } from 'react'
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
import {convertMoney} from '../shared/money.mjs'
import {currencySymbol} from './mock/data'
import { readSearch, paramsFor, type SearchState } from './services/searchState'
export type {SearchState} from './services/searchState'

const LANGUAGES: [string, boolean][] = [
  ['Afrikaans', false],
  ['Bosanski', false],
  ['Català', false],
  ['Čeština', false],
  ['Dansk', false],
  ['Deutsch', false],
  ['Eesti', false],
  ['English (United Kingdom)', true],
  ['English (United States)', false],
  ['Español (España)', false],
  ['Español (Latinoamérica)', false],
  ['Euskara', false],
  ['Filipino', false],
  ['Français', false],
  ['Galego', false],
  ['Hrvatski', false],
  ['Indonesia', false],
  ['Italiano', false],
  ['Latviešu', false],
  ['Lietuvių', false],
  ['Magyar', false],
  ['Melayu', false],
  ['Nederlands', false],
  ['Norsk', false],
  ['Polski', false],
  ['Português (Brasil)', false],
  ['Português (Portugal)', false],
  ['Română', false],
  ['Slovenčina', false],
  ['Slovenščina', false],
  ['Suomi', false],
  ['Svenska', false],
  ['Tiếng Việt', false],
  ['Türkçe', false],
  ['Ελληνικά', false],
  ['Български', false],
  ['Русский', false],
  ['Српски', false],
  ['Українська', false],
  ['עברית', false],
  ['اردو', false],
  ['العربية', false],
  ['हिन्दी', false],
  ['ไทย', false],
  ['中文（简体）', false],
  ['中文（繁體）', false],
  ['日本語', false],
  ['한국어', false],
]

function Shell() {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [currencyModal, setCurrencyModal] = useState(false)
  const [languageModal, setLanguageModal] = useState(false)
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
      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} onCurrency={() => { setMenuOpen(false); setCurrencyModal(true) }} onLanguage={() => { setMenuOpen(false); setLanguageModal(true) }} />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Navigate to="/flights" replace />} />
          <Route path="/travel" element={<Navigate to="/flights" replace />} />
          <Route path="/flights" element={<FlightsHome search={search} onSearch={updateSearch} />} />
          <Route path="/flights/results" element={<FlightJourney onSearch={updateSearch} search={search} />} />
          <Route path="/calendar" element={<CalendarPage search={search} setSearch={updateSearch} />} />
          <Route path="/explore" element={<Explore currency={currency} onCurrency={() => setCurrencyModal(true)} onLanguage={() => setLanguageModal(true)} />} />
          <Route path="/hotels/:id" element={<HotelDetail />} />
          <Route path="/hotels" element={<Hotels />} />
          <Route path="/vacation-rentals" element={<VacationRentals />} />
          <Route path="/vacation-rentals/:id" element={<RentalDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
      <Modal open={currencyModal} title="Select your currency" onClose={() => setCurrencyModal(false)} footer={<>
        <button className="link-btn" onClick={() => setCurrencyModal(false)}>Cancel</button>
        <button className="primary-btn" onClick={() => setCurrencyModal(false)}>OK</button>
      </>}>
        <div className="currency-list" role="radiogroup" aria-label="Currencies">
          <p className="section-label">Suggested currencies</p>
          {[
            ['British Pound','GBP'], ['Euro','EUR'], ['Japanese Yen','JPY'], ['New Taiwan Dollar','TWD'], ['US Dollar','USD'], ['Chinese Yuan','CNY'],
          ].map(([name, code]) => (
            <label key={code} className={currency === code ? 'selected' : ''}>
              <input type="radio" name="currency" defaultChecked={currency === code} onClick={() => setCurrency(code)} />
              <span className="currency-name">{name}</span><b>{code}</b>
            </label>
          ))}
        </div>
      </Modal>
      <Modal open={languageModal} title="Select your language" onClose={() => setLanguageModal(false)} footer={<>
        <button className="link-btn" onClick={() => setLanguageModal(false)}>Cancel</button>
        <button className="primary-btn" onClick={() => setLanguageModal(false)}>OK</button>
      </>}>
        <div className="language-list" role="radiogroup" aria-label="Languages">
          {LANGUAGES.map(([name, selected]) => (
            <label key={name} className={selected ? 'selected' : ''}>
              <input type="radio" name="language" defaultChecked={selected} /> <span>{name}</span>
            </label>
          ))}
        </div>
      </Modal>
    </div>
  )
}

export default function App() {
  return <BrowserRouter><Shell /></BrowserRouter>
}
