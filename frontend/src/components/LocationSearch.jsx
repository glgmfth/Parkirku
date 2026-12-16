import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Filter, LocateFixed, MapPin, RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { Button, EmptyState, ErrorState, Field, Input, Pagination, Select } from './ui'
import { LocationCard } from './location'
import { LocationMap } from './maps'
import { useFetch } from '../lib/hooks'
import { formatCurrency } from '../lib/format'

const sortOptions = [
  { value: 'newest', label: 'Terbaru' },
  { value: 'rating', label: 'Rating tertinggi' },
  { value: 'price_asc', label: 'Tarif terendah' },
  { value: 'price_desc', label: 'Tarif tertinggi' },
]

export function LocationSearch({ detailBasePath = '/parkir', showMap = true, initialQuery = '' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [q, setQ] = useState(searchParams.get('q') || initialQuery)
  const [city, setCity] = useState(searchParams.get('city') || '')
  const [vehicleTypeId, setVehicleTypeId] = useState(searchParams.get('vehicle_type_id') || '')
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || '')
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest')
  const [coords, setCoords] = useState(() =>
    searchParams.get('latitude') && searchParams.get('longitude')
      ? { latitude: searchParams.get('latitude'), longitude: searchParams.get('longitude') }
      : null
  )
  const [geoMessage, setGeoMessage] = useState('')

  const page = Number(searchParams.get('page') || 1)
  const activeQuery = useMemo(() => {
    const params = {}
    if (searchParams.get('q')) params.q = searchParams.get('q')
    if (searchParams.get('city')) params.city = searchParams.get('city')
    if (searchParams.get('vehicle_type_id')) params.vehicle_type_id = searchParams.get('vehicle_type_id')
    if (searchParams.get('max_price')) params.max_price = searchParams.get('max_price')
    if (searchParams.get('sort')) params.sort = searchParams.get('sort')
    if (searchParams.get('latitude')) params.latitude = searchParams.get('latitude')
    if (searchParams.get('longitude')) params.longitude = searchParams.get('longitude')
    if (searchParams.get('radius_km')) params.radius_km = searchParams.get('radius_km')
    if (page > 1) params.page = page
    return params
  }, [searchParams, page])

  const results = useFetch('/locations', { params: { ...activeQuery, per_page: 9 } })
  const vehicleTypes = useFetch('/vehicle-types')

  const locations = results.data?.data || []
  const meta = results.data?.meta
  const hasFilters = Boolean(
    activeQuery.q || activeQuery.city || activeQuery.vehicle_type_id || activeQuery.max_price || activeQuery.latitude
  )

  const applyFilters = (event) => {
    event?.preventDefault()
    const next = {}
    if (q.trim()) next.q = q.trim()
    if (city.trim()) next.city = city.trim()
    if (vehicleTypeId) next.vehicle_type_id = vehicleTypeId
    if (maxPrice) next.max_price = maxPrice
    if (sort !== 'newest') next.sort = sort
    if (coords) {
      next.latitude = coords.latitude
      next.longitude = coords.longitude
      next.radius_km = 15
    }
    setSearchParams(next)
  }

  const reset = () => {
    setQ('')
    setCity('')
    setVehicleTypeId('')
    setMaxPrice('')
    setSort('newest')
    setCoords(null)
    setGeoMessage('')
    setSearchParams({})
  }

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Perangkat ini tidak mendukung pembacaan lokasi.')
      return
    }
    setGeoMessage('Membaca lokasi perangkat...')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          latitude: String(position.coords.latitude),
          longitude: String(position.coords.longitude),
        })
        setGeoMessage('Lokasi perangkat berhasil dibaca. Tekan Cari untuk memperbarui hasil.')
      },
      () => setGeoMessage('Izin lokasi ditolak. Anda tetap dapat mencari berdasarkan nama kota.'),
      { enableHighAccuracy: false, timeout: 10000 }
    )
  }

  return (
    <div className="space-y-5">
      <form onSubmit={applyFilters} className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Nama lokasi, alamat, atau kota"
              aria-label="Kata kunci pencarian lokasi"
              className="pl-10"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:w-auto lg:grid-cols-3">
            <Select value={vehicleTypeId} onChange={(event) => setVehicleTypeId(event.target.value)} aria-label="Jenis kendaraan">
              <option value="">Semua kendaraan</option>
              {(vehicleTypes.data?.data || []).map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </Select>
            <Input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(event) => setMaxPrice(event.target.value)}
              placeholder="Tarif maks."
              aria-label="Tarif maksimum per unit"
            />
            <Select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Urutkan hasil">
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1 lg:flex-none">
              <Search className="h-4 w-4" aria-hidden="true" /> Cari
            </Button>
            <Button type="button" variant="secondary" onClick={useMyLocation} aria-label="Gunakan lokasi perangkat">
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
            </Button>
            {hasFilters && (
              <Button type="button" variant="ghost" onClick={reset} aria-label="Hapus semua filter">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Field label="" htmlFor="city-filter" className="w-full sm:w-56">
              <Input
                id="city-filter"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="Filter kota"
              />
            </Field>
            {coords && (
              <span className="badge bg-brand-50 text-brand-800 ring-1 ring-brand-200">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Radius 15 km dari lokasi Anda
              </span>
            )}
          </div>
          <p className="flex items-center gap-1.5 text-xs text-stone-600">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Harga yang ditampilkan adalah tarif dasar per unit kendaraan.
          </p>
        </div>
        {geoMessage && <p className="mt-2 text-xs text-stone-600">{geoMessage}</p>}
      </form>

      {showMap && locations.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-stone-900">Sebaran hasil</h2>
            <p className="text-xs text-stone-600">Klik penanda untuk membuka detail</p>
          </div>
          <LocationMap locations={locations} height={300} detailBasePath={detailBasePath} />
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-stone-900">
            {hasFilters ? 'Hasil pencarian' : 'Lokasi parkir tayang'}
          </h2>
          <p className="mt-0.5 text-sm text-stone-600">
            {results.loading
              ? 'Memuat lokasi...'
              : `${meta?.total ?? 0} lokasi ditemukan${activeQuery.max_price ? ` dengan tarif maksimum ${formatCurrency(activeQuery.max_price)}` : ''}.`}
          </p>
        </div>
        {activeQuery.city && (
          <span className="badge bg-stone-100 text-stone-700 ring-1 ring-stone-200">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {activeQuery.city}
          </span>
        )}
      </div>

      {results.error ? (
        <div className="card">
          <ErrorState message={results.error} onRetry={results.reload} />
        </div>
      ) : results.loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="card h-80 animate-pulse bg-stone-100" aria-hidden="true" />
          ))}
        </div>
      ) : locations.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Filter}
            title="Tidak ada lokasi yang cocok"
            description="Ubah kata kunci, longgarkan tarif maksimum, atau hapus filter kota untuk melihat semua lokasi."
            action={
              <Button variant="secondary" onClick={reset}>
                Hapus filter
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {locations.map((location) => (
            <LocationCard key={location.id} location={location} detailBasePath={detailBasePath} />
          ))}
        </div>
      )}

      <Pagination
        meta={meta}
        onPageChange={(nextPage) => {
          const next = { ...Object.fromEntries(searchParams.entries()), page: nextPage }
          setSearchParams(next)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    </div>
  )
}
