import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import { useMemo, useState } from 'react'
import { Minus, Plus, Expand, Navigation } from 'lucide-react'

export interface MapMarker {
  id: string
  lat: number
  lng: number
  label: string
  price?: string
  active?: boolean
}

interface Props {
  markers: MapMarker[]
  onSelect?: (id: string) => void
  compact?: boolean
  variant?: 'flight' | 'rental'
}

const TIANDITU_TK = import.meta.env.VITE_TIANDITU_TK

const icon = (active: boolean) =>
  L.divIcon({
    className: 'map-marker-wrap',
    html: `<div class="map-marker ${active ? 'active' : ''}"><span>${active ? '●' : '✈'}</span></div>`,
    iconSize: [76, 32],
    iconAnchor: [38, 16],
  })

export default function MapPanel({ markers, onSelect, compact, variant = 'flight' }: Props) {
  const [zoom, setZoom] = useState(4)
  const [activeId, setActiveId] = useState<string | null>(null)
  const center = useMemo<[number, number]>(() => {
    if (!markers.length) return [22.3, 114.1]
    return [
      markers.reduce((s, m) => s + m.lat, 0) / markers.length,
      markers.reduce((s, m) => s + m.lng, 0) / markers.length,
    ]
  }, [markers])

  const select = (id: string) => {
    setActiveId(id)
    onSelect?.(id)
  }

  return (
    <section className={`map-panel ${compact ? 'compact' : ''} ${variant === 'rental' ? 'rental' : ''}`} aria-label="Map">
      {TIANDITU_TK && TIANDITU_TK !== 'your_tianditu_key_here' ? (
        <MapContainer center={center} zoom={zoom} className="map-canvas" zoomControl={false}>
          <TileLayer
            attribution='Map data © 国家地理信息公共服务平台（天地图）'
            url={`https://t{0-7}.tianditu.gov.cn/DataServer?T=vec_w&x={x}&y={y}&l={z}&tk=${TIANDITU_TK}`}
          />
          {markers.map((m) => (
            <Marker
              key={m.id}
              position={[m.lat, m.lng]}
              icon={icon(m.active || m.id === activeId)}
              eventHandlers={{ click: () => select(m.id) }}
            >
              <Popup><b>{m.label}</b><br />{m.price ?? 'View details'}</Popup>
            </Marker>
          ))}
        </MapContainer>
      ) : (
        <div className="schematic-map" aria-label="Schematic map; add Tianditu key for real tiles">
          <div className="map-grid" />
          <div className="map-water">SOUTH CHINA SEA</div>
          {markers.map((m) => {
            const x = 12 + Math.min(76, Math.max(4, ((m.lng - 95) / 40) * 78))
            const y = 18 + Math.min(72, Math.max(4, ((24 - m.lat) / 22) * 72))
            return (
              <button
                key={m.id}
                className={`schematic-marker ${m.active || m.id === activeId ? 'active' : ''}`}
                style={{ left: `${x}%`, top: `${y}%` }}
                onClick={() => select(m.id)}
              >
                <span className="marker-icon">✈</span>
                <b>{m.label}</b>
                {m.price && <small>{m.price}</small>}
              </button>
            )
          })}
          <div className="map-attribution">Schematic demo map · Compliant tiles available with Tianditu key</div>
        </div>
      )}
      <div className="map-controls">
        <button onClick={() => setZoom((z) => Math.min(18, z + 1))} aria-label="Zoom in"><Plus size={18} /></button>
        <button onClick={() => setZoom((z) => Math.max(1, z - 1))} aria-label="Zoom out"><Minus size={18} /></button>
        <button aria-label="Recenter"><Navigation size={18} /></button>
        <button aria-label="Fullscreen"><Expand size={18} /></button>
      </div>
      <div className="map-legend">Map data compliance: Tianditu / Tencent / AMap / Baidu only</div>
    </section>
  )
}
