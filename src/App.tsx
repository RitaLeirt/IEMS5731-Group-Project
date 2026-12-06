import { lazy, Suspense, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom'
import { flightLanguages, FlightLocaleProvider, useFlightLanguage } from './components/FlightPreferences'
import Header from './components/Header'
import Modal from './components/Modal'
import {convertMoney} from '../shared/money.mjs'
import {useApi} from './services/api'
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

const supportedCurrencies = [['Chinese Yuan','CNY'], ['Taiwan Dollar','TWD'], ['US Dollar','USD']] as const

const priceFilterKeys = ['minPrice','maxPrice','minNightlyPrice','maxNightlyPrice']

function Shell() {
  const location = useLocation()
  const [currencyModal, setCurrencyModal] = useState(false)
  const [languageModal,setLanguageModal] = useState(false)
  const [language,setLanguage] = useFlightLanguage()
  const [draftLanguage,setDraftLanguage] = useState(language)
  const openLanguage = () => {
    setDraftLanguage(language)
    setLanguageModal(true)
  }
  const navigate=useNavigate()
  const params=new URLSearchParams(location.search)
  const search=readSearch(params)
  const currency=search.currency
  const [draftCurrency,setDraftCurrency] = useState(currency)
  const openCurrency = () => {
    setDraftCurrency(currency)
    setCurrencyModal(true)
  }
  const exploreBrowse = location.pathname === '/explore' && !params.has('selected')
  const updateSearch=(next:SearchState)=>navigate('/flights/results?'+paramsFor(next))
  const hasPriceFilter = priceFilterKeys.some(key => params.has(key))
  const fx = useApi<{rates: Record<string,string>}>(hasPriceFilter ? '/exchange-rates' : null)
  const fxStatus = fx.error ? <p role="alert">Exchange rates could not be loaded. <button onClick={fx.retry}>Retry</button></p>
    : fx.loading ? <p role="status">Loading exchange rates...</p> : null
  const setCurrency=(code:string)=>{
    if(code !== currency && hasPriceFilter && !fx.data){
      setDraftCurrency(code)
      setCurrencyModal(true)
      return
    }
    const rates = Object.fromEntries(Object.entries(fx.data?.rates ?? {}).map(([key,value])=>[key,BigInt(value)]))
    for(const key of priceFilterKeys){
      if(currency===code || !params.has(key))continue
      const inMinorUnits=key==='minPrice'||key==='maxPrice',factor=inMinorUnits?1:100
      const amount=Math.round(Number(params.get(key))*factor)
      if(Number.isSafeInteger(amount)&&amount>=0&&['USD','CNY','TWD'].includes(currency))params.set(key,String(convertMoney({amountMinor:amount,currency},code,rates).amountMinor/factor))
    }
    params.set('currency',code)
    navigate({pathname:location.pathname,search:params.toString()})
    setCurrencyModal(false)
  }
  return (
    <div className="app-shell">
      <Header currency={currencySymbol(currency)} onCurrency={openCurrency} />
      <main className="app-main">
        <Suspense fallback={<p role="status" className="route-loading">Loading page…</p>}>
        <Routes>
          <Route path="/" element={<Navigate to="/flights" replace />} />
          <Route path="/travel" element={<Navigate to="/flights" replace />} />
          <Route path="/flights" element={<FlightsHome search={search} onSearch={updateSearch} />} />
          <Route path="/flights/results" element={<FlightJourney onSearch={updateSearch} search={search} onCurrency={setCurrency}/>} />
          <Route path="/calendar" element={<CalendarPage search={search} setSearch={updateSearch} />} />
          <Route path="/explore" element={<Explore currency={currency} onCurrency={openCurrency} onLanguage={openLanguage} languageLabel={flightLanguages.find(([code])=>code===language)?.[1]} />} />
          <Route path="/hotels/:id" element={<HotelDetail />} />
          <Route path="/hotels" element={<Hotels />} />
          <Route path="/vacation-rentals" element={<VacationRentals onCurrency={openCurrency} />} />
          <Route path="/vacation-rentals/:id" element={<RentalDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
        </Suspense>
      </main>
      <Modal open={languageModal} title="Select your language" onClose={()=>setLanguageModal(false)} footer={<>
        <button onClick={()=>setLanguageModal(false)}>Cancel</button>
        <button onClick={()=>{setLanguage(draftLanguage);try {localStorage.setItem('flight-language',draftLanguage)} catch { /* In-memory preference. */ } setLanguageModal(false)}}>OK</button>
      </>}>
        <div className="language-list" role="radiogroup" aria-label="Languages">
          {flightLanguages.map(([code,name])=><label key={code}>
            <input type="radio" name="explore-language" checked={code===draftLanguage} onChange={()=>setDraftLanguage(code)}/>
            {name}
          </label>)}
        </div>
      </Modal>
      <Modal open={currencyModal && exploreBrowse} title="Select your currency" onClose={()=>setCurrencyModal(false)} footer={<>
        <button className="link-btn" onClick={()=>setCurrencyModal(false)}>Cancel</button>
        <button className="primary-btn" onClick={()=>setCurrency(draftCurrency)}>OK</button>
      </>}>
        {fxStatus}
        <div className="currency-list" role="radiogroup" aria-label="Currencies">
          {supportedCurrencies.map(([name,code])=><label key={code}>
            <input type="radio" name="explore-currency" checked={draftCurrency===code} onChange={()=>setDraftCurrency(code)}/>
            <span className="currency-name">{name}</span><b>{code}</b>
          </label>)}
        </div>
      </Modal>
      <Modal open={currencyModal && !exploreBrowse} title="Select currency" onClose={() => setCurrencyModal(false)}>
        <p className="section-label">POPULAR</p>
        {fxStatus}
          <div className="currency-grid">
          {supportedCurrencies.map(([name, code]) => (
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
  return <BrowserRouter><FlightLocaleProvider><Shell /></FlightLocaleProvider></BrowserRouter>
}
