import { Link } from 'react-router-dom'
import { CarFront, Clock3, MapPin, Navigation, Star } from 'lucide-react'
import clsx from 'clsx'
import { LocationMedia } from './LocationMedia'
import { formatCurrency } from '../lib/format'

export function LocationCard({ location, detailBasePath = '/parkir', compact = false }) {
  const price = location.min_price
  const availability = location.available_now

  return (
    <article className="card group overflow-hidden transition hover:shadow-lg">
      <Link to={`${detailBasePath}/${location.slug}`} className="block focus:outline-none">
        <div className={clsx('relative overflow-hidden bg-stone-100', compact ? 'h-32' : 'h-44')}>
          <LocationMedia location={location} />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            <span className="badge bg-white/95 text-stone-800 shadow-sm ring-1 ring-stone-900/10">
              <MapPin className="h-3 w-3" aria-hidden="true" /> {location.city}
            </span>
            {location.distance_km != null && (
              <span className="badge bg-stone-900/90 text-white shadow-sm">
                <Navigation className="h-3 w-3" aria-hidden="true" /> {location.distance_km} km
              </span>
            )}
          </div>
          {availability != null && (
            <span
              className={clsx(
                'absolute bottom-3 right-3 badge shadow-sm',
                availability > 0 ? 'bg-emerald-700 text-white' : 'bg-rose-700 text-white'
              )}
            >
              <CarFront className="h-3.5 w-3.5" aria-hidden="true" />
              {availability > 0 ? `${availability} slot tersedia` : 'Penuh saat ini'}
            </span>
          )}
        </div>

        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 text-sm font-bold leading-snug text-stone-900 group-hover:text-brand-800">
              {location.name}
            </h3>
            {location.rating_avg != null && Number(location.rating_avg) > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-stone-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                {Number(location.rating_avg).toFixed(1)}
              </span>
            )}
          </div>
          <p className="mt-1 line-clamp-1 text-xs text-stone-600">{location.address}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              {location.is_24_hours ? 'Buka 24 jam' : `${String(location.opening_time || '').slice(0, 5)} - ${String(location.closing_time || '').slice(0, 5)}`}
            </span>
            {location.reviews_count > 0 && <span>{location.reviews_count} ulasan</span>}
            {location.rates_count > 0 && <span>{location.rates_count} jenis kendaraan</span>}
          </div>

          <div className="mt-3 flex items-end justify-between gap-3 border-t border-stone-100 pt-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Mulai dari</p>
              <p className="text-base font-extrabold text-stone-900">
                {price != null ? formatCurrency(price) : 'Tarif belum tersedia'}
                {price != null && <span className="text-xs font-medium text-stone-500"> / unit</span>}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-800">
              Lihat detail
            </span>
          </div>
        </div>
      </Link>
    </article>
  )
}
