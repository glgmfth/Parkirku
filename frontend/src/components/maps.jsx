import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { MapPin } from 'lucide-react'
import clsx from 'clsx'

const DEFAULT_CENTER = [-6.2, 106.816666]
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

function FitBounds({ points }) {
  const map = useMap()
  useEffect(() => {
    if (!points.length) return
    if (points.length === 1) {
      map.setView(points[0], 14)
      return
    }
    map.fitBounds(points, { padding: [32, 32] })
  }, [map, points])
  return null
}

function ClickHandler({ onChange }) {
  useMapEvents({
    click(event) {
      onChange?.({ lat: event.latlng.lat, lng: event.latlng.lng })
    },
  })
  return null
}

export function LocationMap({ locations = [], height = 360, className, detailBasePath = '/parkir' }) {
  const points = locations
    .filter((location) => location.latitude != null && location.longitude != null)
    .map((location) => [Number(location.latitude), Number(location.longitude)])

  return (
    <div
      className={clsx('overflow-hidden rounded-2xl ring-1 ring-stone-200', className)}
      style={{ height }}
      aria-label="Peta sebaran lokasi parkir"
    >
      <MapContainer center={points[0] || DEFAULT_CENTER} zoom={points.length ? 13 : 11} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <FitBounds points={points} />
        {locations.map((location) => {
          if (location.latitude == null || location.longitude == null) return null
          return (
            <CircleMarker
              key={location.id}
              center={[Number(location.latitude), Number(location.longitude)]}
              radius={10}
              pathOptions={{ color: '#98270f', fillColor: '#fd5426', fillOpacity: 0.9, weight: 2 }}
            >
              <Popup>
                <div className="min-w-[180px] space-y-1">
                  <p className="text-sm font-bold text-stone-900">{location.name}</p>
                  <p className="text-xs text-stone-600">
                    {location.city}
                    {location.min_price != null ? `, mulai Rp ${Number(location.min_price).toLocaleString('id-ID')}` : ''}
                  </p>
                  <Link className="text-xs font-semibold text-brand-700 underline" to={`${detailBasePath}/${location.slug}`}>
                    Lihat detail lokasi
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}

export function MapPicker({ latitude, longitude, onChange, height = 300 }) {
  const lat = Number(latitude)
  const lng = Number(longitude)
  const valid = Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0
  const center = valid ? [lat, lng] : DEFAULT_CENTER

  return (
    <div className="relative overflow-hidden rounded-2xl ring-1 ring-stone-200" style={{ height }}>
      <MapContainer center={center} zoom={valid ? 15 : 11} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <ClickHandler onChange={onChange} />
        {valid && (
          <CircleMarker
            center={[lat, lng]}
            radius={10}
            pathOptions={{ color: '#98270f', fillColor: '#fd5426', fillOpacity: 1, weight: 2 }}
          />
        )}
      </MapContainer>
      <p className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-medium text-stone-700 shadow-sm">
        <MapPin className="mr-1 inline h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
        Klik peta untuk memilih titik lokasi
      </p>
    </div>
  )
}
