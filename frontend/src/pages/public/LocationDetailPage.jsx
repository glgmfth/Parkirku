import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock3,
  CreditCard,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Ticket,
  Users,
} from 'lucide-react'
import clsx from 'clsx'
import {
  Alert,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  SectionCard,
  Select,
  Spinner,
  StarRating,
  Textarea,
} from '../../components/ui'
import { LocationMap } from '../../components/maps'
import { LocationMedia } from '../../components/LocationMedia'
import { useDocumentTitle, useFetch } from '../../lib/hooks'
import { addMinutes, durationLabel, formatCurrency, formatDateTime, toDateTimeInput } from '../../lib/format'
import { useAuthStore } from '../../stores/authStore'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'

function defaultStart() {
  const date = new Date()
  date.setMinutes(date.getMinutes() + 60)
  date.setMinutes(Math.ceil(date.getMinutes() / 15) * 15, 0, 0)
  return date
}

function estimatePrice(rate, minutes) {
  if (!rate) return 0
  const unit = Math.max(1, Number(rate.duration_unit_minutes) || 60)
  const baseUnits = Math.ceil(minutes / unit)
  let price = Number(rate.base_price) || 0
  if (baseUnits > 1) {
    const extraUnits = baseUnits - 1
    const extraBlock = Math.max(1, Number(rate.additional_unit_minutes) || 60)
    price += Math.ceil((extraUnits * unit) / extraBlock) * (Number(rate.additional_price) || 0)
  }
  return price
}

export default function LocationDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const user = useAuthStore((s) => s.user)
  const token = useAuthStore((s) => s.token)
  const inApp = pathname.startsWith('/app/')
  const backTo = inApp ? '/app/search' : '/parkir'

  const [start, setStart] = useState(defaultStart)
  const [duration, setDuration] = useState(120)
  const [rateId, setRateId] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [notes, setNotes] = useState('')
  const [promoCode, setPromoCode] = useState('')
  const [promo, setPromo] = useState(null)
  const [promoBusy, setPromoBusy] = useState(false)
  const [promoError, setPromoError] = useState('')
  const [activePhoto, setActivePhoto] = useState(0)
  const [submitError, setSubmitError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  const isCustomer = user?.role === 'user'
  const end = useMemo(() => addMinutes(start, duration), [start, duration])
  const params = useMemo(
    () => ({ start_time: toDateTimeInput(start), end_time: toDateTimeInput(end) }),
    [start, end]
  )

  const detail = useFetch(slug ? `/locations/${slug}` : '', { params })
  const vehicles = useFetch('/vehicles', { enabled: Boolean(token) && isCustomer })
  const location = detail.data?.data
  useDocumentTitle(location?.name || 'Detail lokasi parkir')

  const rates = (location?.rates || []).filter((rate) => rate.is_active)
  const selectedRate = rates.find((rate) => String(rate.id) === String(rateId)) || rates[0]
  const vehicleList = vehicles.data?.data || []
  const selectedVehicle =
    vehicleList.find((vehicle) => String(vehicle.id) === String(vehicleId)) ||
    vehicleList.find((vehicle) => vehicle.is_primary) ||
    vehicleList[0]
  const estimate = estimatePrice(selectedRate, Number(duration))
  const discount = promo?.discount_amount || 0
  const total = Math.max(0, estimate - discount)

  useEffect(() => {
    setActivePhoto(0)
  }, [location?.id])

  useEffect(() => {
    if (promo && promo.amount !== estimate) {
      setPromo(null)
    }
  }, [estimate, promo])

  const applyPromo = async () => {
    if (!promoCode.trim()) {
      setPromoError('Masukkan kode promo terlebih dahulu.')
      return
    }
    setPromoBusy(true)
    setPromoError('')
    try {
      const { data } = await api.post('/promos/validate', {
        code: promoCode.trim(),
        amount: estimate,
      })
      setPromo({ ...data.data, amount: estimate })
    } catch (error) {
      setPromo(null)
      setPromoError(apiErrorMessage(error, 'Kode promo tidak dapat digunakan.'))
    } finally {
      setPromoBusy(false)
    }
  }

  const submitBooking = async (event) => {
    event.preventDefault()
    setSubmitError('')
    setFieldErrors({})

    if (!selectedVehicle) {
      setSubmitError('Pilih kendaraan terlebih dahulu. Tambahkan kendaraan pada menu Kendaraan Saya jika belum ada.')
      return
    }
    if (!selectedRate) {
      setSubmitError('Tarif untuk kendaraan ini belum tersedia di lokasi.')
      return
    }
    if (selectedRate.available === 0) {
      setSubmitError('Slot untuk jenis kendaraan ini sudah penuh pada rentang waktu yang dipilih.')
      return
    }
    if (promoCode.trim() && !promo) {
      setSubmitError('Terapkan kode promo terlebih dahulu atau kosongkan kolom promo.')
      return
    }

    setSubmitting(true)
    try {
      const { data } = await api.post('/bookings', {
        vehicle_id: selectedVehicle.id,
        parking_location_id: location.id,
        start_time: toDateTimeInput(start),
        duration_minutes: Number(duration),
        promo_code: promo?.promo?.code || undefined,
        notes: notes.trim() || undefined,
      })
      navigate(`/app/bookings/${data.data.id}`, { state: { justCreated: true } })
    } catch (error) {
      setSubmitError(apiErrorMessage(error, 'Reservasi gagal dibuat.'))
      setFieldErrors(apiFieldErrors(error))
    } finally {
      setSubmitting(false)
    }
  }

  if (detail.loading && !location) {
    return (
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-5 py-16 text-sm text-stone-600 lg:px-8">
        <Spinner /> Memuat detail lokasi...
      </div>
    )
  }

  if (detail.error || !location) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 lg:px-8">
        <div className="card">
          <ErrorState message={detail.error || 'Lokasi parkir tidak ditemukan.'} onRetry={detail.reload} />
        </div>
        <div className="mt-4 text-center">
          <Link to={backTo} className="btn btn-secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Kembali ke pencarian
          </Link>
        </div>
      </div>
    )
  }

  const photos = location.photos || []
  const reviewList = location.reviews?.data || location.reviews || []
  const selectedVehicleRate = selectedVehicle
    ? rates.find((rate) => rate.vehicle_type_id === selectedVehicle.vehicle_type_id)
    : null
  const rateMismatch = selectedVehicle && !selectedVehicleRate

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-8 lg:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={backTo} className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Hasil pencarian
        </Link>
        <span className="badge bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Lokasi terverifikasi
        </span>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div className="space-y-6">
          <section>
            <div className="overflow-hidden rounded-2xl bg-stone-100 ring-1 ring-stone-200">
              <div className="h-64 sm:h-80">
                {photos.length > 0 ? (
                  <img
                    src={photos[activePhoto]?.url || photos[0]?.url}
                    alt={`Foto ${location.name}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <LocationMedia location={location} eager />
                )}
              </div>
            </div>
            {photos.length > 1 && (
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {photos.map((photo, index) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setActivePhoto(index)}
                    className={clsx(
                      'h-16 w-20 shrink-0 overflow-hidden rounded-lg ring-2',
                      index === activePhoto ? 'ring-brand-700' : 'ring-transparent hover:ring-stone-300'
                    )}
                    aria-label={`Tampilkan foto ${index + 1}`}
                    aria-pressed={index === activePhoto}
                  >
                    <img src={photo.url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl">{location.name}</h1>
                <p className="mt-1 flex items-start gap-1.5 text-sm text-stone-600">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {location.address}, {location.city}
                  {location.province ? `, ${location.province}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {location.rating_avg > 0 && (
                  <div className="text-right">
                    <p className="flex items-center gap-1 text-lg font-extrabold text-stone-900">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                      {Number(location.rating_avg).toFixed(1)}
                    </p>
                    <p className="text-xs text-stone-600">{location.reviews_count} ulasan</p>
                  </div>
                )}
                <span className={location.is_open_now ? 'badge bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : 'badge bg-rose-50 text-rose-800 ring-1 ring-rose-200'}>
                  {location.is_open_now ? 'Buka sekarang' : 'Tutup saat ini'}
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-600">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="h-4 w-4" aria-hidden="true" />
                {location.is_24_hours
                  ? 'Buka 24 jam'
                  : `${String(location.opening_time || '').slice(0, 5)} - ${String(location.closing_time || '').slice(0, 5)}`}
              </span>
              {location.phone && (
                <a href={`tel:${location.phone}`} className="inline-flex items-center gap-1.5 hover:text-brand-800">
                  <Phone className="h-4 w-4" aria-hidden="true" /> {location.phone}
                </a>
              )}
              {location.provider && (
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4" aria-hidden="true" /> Dikelola {location.provider.business_name}
                </span>
              )}
            </div>

            {location.description && (
              <p className="mt-4 text-sm leading-relaxed text-stone-700">{location.description}</p>
            )}

            {location.facilities?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {location.facilities.map((facility) => (
                  <span key={facility} className="badge bg-stone-100 text-stone-700 ring-1 ring-stone-200">
                    {facility}
                  </span>
                ))}
              </div>
            )}
          </section>

          <SectionCard title="Tarif dan ketersediaan" description="Ketersediaan dihitung untuk rentang waktu yang Anda pilih di formulir reservasi." bodyClassName="p-0">
            {rates.length === 0 ? (
              <EmptyState compact icon={Ticket} title="Tarif belum tersedia" description="Lokasi ini belum memiliki tarif aktif." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th scope="col">Kendaraan</th>
                      <th scope="col">Tarif dasar</th>
                      <th scope="col">Tambahan</th>
                      <th scope="col">Slot tersedia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rates.map((rate) => (
                      <tr key={rate.id}>
                        <td className="font-semibold text-stone-900">{rate.vehicle_type}</td>
                        <td>
                          {formatCurrency(rate.base_price)}
                          <span className="block text-xs text-stone-500">per {durationLabel(rate.duration_unit_minutes)}</span>
                        </td>
                        <td>
                          {formatCurrency(rate.additional_price)}
                          <span className="block text-xs text-stone-500">per {durationLabel(rate.additional_unit_minutes)}</span>
                        </td>
                        <td>
                          {rate.available == null ? (
                            <span className="text-xs text-stone-500">Pilih waktu</span>
                          ) : rate.available > 0 ? (
                            <span className="badge bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200">
                              {rate.available} dari {rate.capacity}
                            </span>
                          ) : (
                            <span className="badge bg-rose-50 text-rose-800 ring-1 ring-rose-200">Penuh</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Lokasi di peta" bodyClassName="p-0">
            <LocationMap locations={[location]} height={280} detailBasePath={backTo} />
          </SectionCard>

          <SectionCard title="Jam operasional" bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th scope="col">Hari</th>
                    <th scope="col">Jam</th>
                  </tr>
                </thead>
                <tbody>
                  {(location.operating_hours || []).map((hour) => (
                    <tr key={hour.day_of_week}>
                      <td className="font-medium text-stone-800">
                        {['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][hour.day_of_week]}
                      </td>
                      <td>
                        {hour.is_closed
                          ? 'Tutup'
                          : `${String(hour.open_time || '').slice(0, 5)} - ${String(hour.close_time || '').slice(0, 5)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard title={`Ulasan pengguna (${location.reviews_count || 0})`} bodyClassName="p-0">
            {reviewList.length === 0 ? (
              <EmptyState
                compact
                icon={Star}
                title="Belum ada ulasan"
                description="Ulasan muncul setelah pengguna menyelesaikan parkir di lokasi ini."
              />
            ) : (
              <ul className="divide-y divide-stone-100">
                {reviewList.map((review) => (
                  <li key={review.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-stone-900">{review.user?.name || 'Pengguna'}</p>
                      <StarRating value={review.rating} label="Rating ulasan" />
                    </div>
                    {review.comment && <p className="mt-2 text-sm leading-relaxed text-stone-700">{review.comment}</p>}
                    <p className="mt-1 text-xs text-stone-500">{formatDateTime(review.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <aside className="lg:sticky lg:top-24">
          <form onSubmit={submitBooking} className="card p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-800">
                <CalendarClock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold text-stone-900">Buat reservasi</h2>
                <p className="text-xs text-stone-600">Harga dihitung otomatis dari durasi.</p>
              </div>
            </div>

            {!token ? (
              <div className="mt-4 space-y-3">
                <p className="text-sm leading-relaxed text-stone-600">
                  Masuk atau buat akun pengguna untuk memesan slot. Anda dapat melihat tarif dan ketersediaan tanpa akun.
                </p>
                <Link
                  to="/login"
                  state={{ from: inApp ? pathname : `/parkir/${location.slug}` }}
                  className="btn btn-primary w-full"
                >
                  Masuk untuk memesan
                </Link>
                <Link
                  to="/register"
                  state={{ from: inApp ? pathname : `/parkir/${location.slug}` }}
                  className="btn btn-secondary w-full"
                >
                  Buat akun pengguna
                </Link>
              </div>
            ) : !isCustomer ? (
              <Alert variant="info" className="mt-4">
                Reservasi hanya dapat dibuat dengan akun pengguna. Akun Anda masuk sebagai {user?.role}.
              </Alert>
            ) : (
              <>
                <div className="mt-4 space-y-3">
                  <Field label="Kendaraan" htmlFor="booking-vehicle" error={fieldErrors.vehicle_id}>
                    <Select
                      id="booking-vehicle"
                      value={selectedVehicle?.id || ''}
                      onChange={(event) => setVehicleId(event.target.value)}
                      invalid={Boolean(fieldErrors.vehicle_id)}
                    >
                      {vehicleList.length === 0 && <option value="">Belum ada kendaraan</option>}
                      {vehicleList.map((vehicle) => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.plate_number} - {vehicle.brand} {vehicle.model}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {vehicleList.length === 0 && (
                    <p className="text-xs text-stone-600">
                      <Link to="/app/vehicles" className="font-semibold text-brand-800 underline">
                        Tambahkan kendaraan
                      </Link>{' '}
                      terlebih dahulu agar dapat memesan.
                    </p>
                  )}
                  {rateMismatch && (
                    <Alert variant="error">
                      Jenis kendaraan ini tidak dilayani di lokasi tersebut. Pilih kendaraan lain atau lokasi lain.
                    </Alert>
                  )}

                  {rates.length > 1 && (
                    <Field label="Tarif kendaraan" htmlFor="booking-rate">
                      <Select id="booking-rate" value={selectedRate?.id || ''} onChange={(event) => setRateId(event.target.value)}>
                        {rates.map((rate) => (
                          <option key={rate.id} value={rate.id}>
                            {rate.vehicle_type} - {formatCurrency(rate.base_price)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  )}

                  <Field label="Waktu mulai" htmlFor="booking-start" error={fieldErrors.start_time}>
                    <Input
                      id="booking-start"
                      type="datetime-local"
                      value={toDateTimeInput(start)}
                      onChange={(event) => setStart(new Date(event.target.value))}
                      min={toDateTimeInput(new Date())}
                      invalid={Boolean(fieldErrors.start_time)}
                      required
                    />
                  </Field>

                  <Field label="Durasi parkir" htmlFor="booking-duration" error={fieldErrors.duration_minutes}>
                    <Select
                      id="booking-duration"
                      value={duration}
                      onChange={(event) => setDuration(Number(event.target.value))}
                      invalid={Boolean(fieldErrors.duration_minutes)}
                    >
                      {[30, 60, 120, 180, 240, 360, 480, 720].map((minutes) => (
                        <option key={minutes} value={minutes}>
                          {durationLabel(minutes)}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <p className="text-xs text-stone-600">
                    Selesai sekitar <span className="font-semibold text-stone-800">{formatDateTime(end)}</span>
                  </p>

                  <Field label="Catatan (opsional)" htmlFor="booking-notes">
                    <Textarea
                      id="booking-notes"
                      rows={2}
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Contoh: membawa kendaraan tinggi"
                      maxLength={500}
                    />
                  </Field>

                  <div className="rounded-xl bg-stone-50 p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Kode promo</p>
                    <div className="mt-1.5 flex gap-2">
                      <Input
                        value={promoCode}
                        onChange={(event) => {
                          setPromoCode(event.target.value.toUpperCase())
                          setPromoError('')
                        }}
                        placeholder="Contoh: HEMAT10"
                        aria-label="Kode promo"
                      />
                      <Button type="button" variant="secondary" onClick={applyPromo} loading={promoBusy} className="shrink-0">
                        Terapkan
                      </Button>
                    </div>
                    {promoError && <p className="field-error">{promoError}</p>}
                    {promo && (
                      <p className="mt-2 text-xs font-medium text-emerald-800">
                        {promo.promo?.name}: potongan {formatCurrency(promo.discount_amount)}.
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 border-t border-stone-200 pt-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-stone-600">Estimasi tarif</span>
                    <span className="font-semibold text-stone-900">{formatCurrency(estimate)}</span>
                  </div>
                  {promo && (
                    <div className="flex items-center justify-between gap-3 text-emerald-800">
                      <span>Potongan promo</span>
                      <span className="font-semibold">-{formatCurrency(discount)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 border-t border-stone-200 pt-2">
                    <span className="font-semibold text-stone-800">Total bayar</span>
                    <span className="text-lg font-extrabold text-stone-950">{formatCurrency(total)}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-stone-500">
                    Total final ditentukan server saat reservasi dibuat. Harga belum termasuk biaya perpanjangan bila
                    durasi parkir bertambah.
                  </p>
                </div>

                {submitError && <Alert variant="error" className="mt-3">{submitError}</Alert>}
                {fieldErrors.parking_location_id && <Alert variant="error" className="mt-3">{fieldErrors.parking_location_id}</Alert>}
                {fieldErrors.start_time && <Alert variant="error" className="mt-3">{fieldErrors.start_time}</Alert>}

                <Button
                  type="submit"
                  loading={submitting}
                  className="mt-4 w-full"
                  disabled={!selectedVehicle || !selectedRate || selectedRate.available === 0 || rateMismatch}
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" /> Buat reservasi
                </Button>
                <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Slot ditahan setelah reservasi dibuat, bayar sebelum batas waktu.
                </p>
              </>
            )}
          </form>

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-stone-100 p-4 text-xs leading-relaxed text-stone-600">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
            Ketersediaan pada formulir mengikuti waktu mulai dan durasi yang Anda pilih, bukan angka rata-rata harian.
          </div>
        </aside>
      </div>
    </div>
  )
}
