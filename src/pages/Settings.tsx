import { useState } from 'react'

export default function Settings() {
  const [settings, setSettings] = useState({ flight: false, hotel: true, tips: true })
  const rows = [
    ['flight', 'Flight price alerts', 'Get emails when tracked flight prices change.'],
    ['hotel', 'Hotel price alerts', 'Get emails when tracked hotel prices change.'],
    ['tips', 'Travel tips', 'Occasional destination and planning tips.'],
  ] as const

  return (
    <div className="settings-page">
      <h1>Travel settings</h1>
      <section className="settings-card">
        <h2>Travel email subscriptions</h2><p>Demo preferences for this visit. Email delivery is unavailable.</p>
        {rows.map(([key, title, desc]) => (
          <div className="setting-row" key={key}>
            <div><b>{title}</b><p>{desc}</p></div>
            <button className={`switch ${settings[key] ? 'on' : ''}`} role="switch" aria-checked={settings[key]} onClick={() => setSettings((s) => ({ ...s, [key]: !s[key] }))}><span /></button>
          </div>
        ))}
      </section>
    </div>
  )
}
