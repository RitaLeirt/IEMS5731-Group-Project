import {createContext, useContext, useState} from 'react';
import {Banknote, Globe2, MapPin} from 'lucide-react';
import Modal from './Modal';
import {googleTravelLinks} from '../services/travelLinks';

type Picker = 'language' | 'location' | 'currency';
export const flightLanguages = [['en-US','English (United States)'],['en-GB','English (United Kingdom)'],['zh-CN','简体中文'],['zh-TW','繁體中文']];
const regions = 'AR AU AT BD BE BR CA CN DK EG FI FR DE GR HK IN ID IE IL IT JP KH KR LA MO MY MX MM NL NZ NO PH PT RU SA SG ZA ES SE CH TW TH TR AE GB US VN'.split(' ');
const currencies = ['CNY','TWD','USD'];
const icons = {language:Globe2, location:MapPin, currency:Banknote};
const copy = {
  en: ["Language","Location","Currency","Select your language","Select your location","Select your currency","Cancel","OK","Suggested currencies","All currencies","The final booking currency can vary by provider."],
  'zh-CN': ["语言","地区","货币","选择语言","选择地区","选择货币","取消","确定","推荐货币","所有货币","最终预订所用的货币可能因供应商而异。"],
  'zh-TW': ["語言","地區","貨幣","選擇語言","選擇地區","選擇貨幣","取消","確定","推薦貨幣","所有貨幣","最終預訂使用的貨幣可能因供應商而異。"]
};
const keys: Picker[] = ['language','location','currency'];
function stored(key:string, allowed:string[], fallback:string) {
  try {const value = localStorage.getItem('flight-' + key); return value && allowed.includes(value) ? value : fallback;}
  catch {return fallback;}
}

export const FlightLocale = createContext('en-US');

export function FlightLocaleProvider({children}: {children: React.ReactNode}) {
  const [language,setLanguage] = useState(() => stored('language', flightLanguages.map(row=>row[0]), 'en-US'));
  return <FlightLocale.Provider value={language}><SetLanguage.Provider value={setLanguage}>{children}</SetLanguage.Provider></FlightLocale.Provider>;
}
const SetLanguage = createContext<(code:string)=>void>(()=>{});
export function useFlightLanguage() {
  return [useContext(FlightLocale), useContext(SetLanguage)] as const;
}

export default function FlightPreferences({currency,onCurrency}: {currency:string;onCurrency:(code:string)=>void}) {
  const language = useContext(FlightLocale);
  const setLanguage = useContext(SetLanguage);
  const [region,setRegion] = useState(() => stored('location',regions,'US'));
  const [picker,setPicker] = useState<Picker|null>(null);
  const [draft,setDraft] = useState('');
  const [section,setSection] = useState('');
  const t = language === 'zh-CN' || language === 'zh-TW' ? copy[language] : copy.en;
  const regionName = new Intl.DisplayNames([language],{type:'region'});
  const currencyName = new Intl.DisplayNames([language],{type:'currency'});
  const values = {language,location:region,currency};
  const labels = {language:flightLanguages.find(row=>row[0]===language)?.[1],location:regionName.of(region),currency};
  const title = picker ? t[3 + keys.indexOf(picker)] : '';
  function apply() {
    if (picker === 'currency') onCurrency(draft);
    else if (picker) {
      if (picker === 'language') setLanguage(draft);
      else setRegion(draft);
      try {localStorage.setItem('flight-' + picker,draft);} catch { /* Available for this visit. */ }
    }
    setPicker(null);
  }
  function option(code:string,label:string,group:string) {
    const checked = draft === code && section === group;
    return <label className="flight-pref-option" key={code}>
      <input type="radio" name={'flight-pref-' + picker} checked={checked} data-modal-initial-focus={checked}
        onChange={()=>{setDraft(code); setSection(group);}}/>
      <span className="flight-pref-label">{label}{picker==='currency' && <small>{code}</small>}</span>
    </label>;
  }
  const suggested = region === 'CN' ? 'CNY' : region === 'TW' ? 'TWD' : 'USD';
  return <footer className="flight-preferences">
    <div className="flight-pref-triggers">{keys.map((key,i) => {const Icon=icons[key];return <button type="button" key={key} aria-haspopup="dialog"
      onClick={()=>{setDraft(values[key]);setSection(key === 'currency' ? (currency === suggested ? 'suggested' : 'all') : key);setPicker(key);}}><Icon size={16}/>{t[i]} · {labels[key]}</button>;})}</div>
    <nav aria-label="Travel information">{googleTravelLinks.map(([label,href])=><a key={label} href={href} target="_blank" rel="noreferrer">{label}</a>)}</nav>
    <p>{t[10]} <a href="https://www.google.com/googlefinance/disclaimer" target="_blank" rel="noreferrer">Learn more</a></p>
    <Modal open={!!picker} title={title} onClose={()=>setPicker(null)} panelClassName="flight-pref-dialog" showCloseButton={false}
      footer={<><button type="button" onClick={()=>setPicker(null)}>{t[6]}</button><button type="button" onClick={apply}>{t[7]}</button></>}>
      <div role="radiogroup" aria-label={title}>
      {picker==='language' && flightLanguages.map(([code,label])=>option(code,label,'language'))}
      {picker==='location' && [...regions].sort((a,b)=>regionName.of(a)!.localeCompare(regionName.of(b)!,language)).map(code=>option(code,regionName.of(code)!,'location'))}
      {picker==='currency' && <><h3>{t[8]}</h3>{option(suggested,currencyName.of(suggested)!,'suggested')}
        <h3>{t[9]}</h3>{currencies.map(code=>option(code,currencyName.of(code)!,'all'))}</>}
      </div>
    </Modal>
  </footer>;
}
