import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import { useMemo, useRef, useState } from 'react'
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
  const panel = useRef<HTMLElement>(null)
  const liveMap = useRef<L.Map | null>(null)
  const [zoom, setZoom] = useState(4)
  const [activeId, setActiveId] = useState<string | null>(null)
  const center = useMemo<[number, number]>(() => {
    if (!markers.length) return [22.3, 114.1]
    return [
      markers.reduce((s, m) => s + m.lat, 0) / markers.length,
      markers.reduce((s, m) => s + m.lng, 0) / markers.length,
    ]
  }, [markers])

  const latSpan = Math.max(.02, ...markers.map(m => Math.abs(m.lat - center[0]) * 2))
  const lngSpan = Math.max(.02, ...markers.map(m => Math.abs(m.lng - center[1]) * 2))
  const scale = 60 * Math.pow(1.22, zoom - 4)
  const changeZoom = (step: number) => {
    if (liveMap.current) liveMap.current.setZoom(liveMap.current.getZoom() + step)
    else setZoom(value => Math.min(8, Math.max(1, value + step)))
  }
  const recenter = () => {
    if (liveMap.current) liveMap.current.setView(center, 11)
    setZoom(4)
  }
  const fullscreen = async () => {
    if (document.fullscreenElement === panel.current) await document.exitFullscreen()
    else await panel.current?.requestFullscreen?.()
  }

  const select = (id: string) => {
    setActiveId(id)
    onSelect?.(id)
  }

  return (
    <section ref={panel} className={`map-panel ${compact ? 'compact' : ''} ${variant === 'rental' ? 'rental' : ''}`} aria-label="Map">
      {TIANDITU_TK && TIANDITU_TK !== 'your_tianditu_key_here' ? (
        <MapContainer ref={liveMap} center={center} zoom={11} className="map-canvas" zoomControl={false}>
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
            const x = 50 + ((m.lng - center[1]) / lngSpan) * scale
            const y = 50 - ((m.lat - center[0]) / latSpan) * scale
            if (x < 9 || x > 91 || y < 8 || y > 92) return null
            return (
              <button
                key={m.id}
                className={`schematic-marker ${m.active || m.id === activeId ? 'active' : ''}`}
                style={{ left: `${x}%`, top: `${y}%` }}
                title={m.label}
                aria-label={[m.label, m.price].filter(Boolean).join(", ")}
                onClick={() => select(m.id)}
              >
                <b>{m.price || m.label}</b>
              </button>
            )
          })}
          <div className="map-attribution">Schematic demo map · Compliant tiles available with Tianditu key</div>
        </div>
      )}
      <div className="map-controls">
        <button onClick={() => changeZoom(1)} aria-label="Zoom in"><Plus size={18} /></button>
        <button onClick={() => changeZoom(-1)} aria-label="Zoom out"><Minus size={18} /></button>
        <button onClick={recenter} aria-label="Recenter"><Navigation size={18} /></button>
        <button onClick={() => void fullscreen().catch(() => {})} aria-label="Fullscreen"><Expand size={18} /></button>
      </div>
      <div className="map-legend">Map data compliance: Tianditu / Tencent / AMap / Baidu only</div>
    </section>
  )
}
