import { useState } from 'react'
import { Building2, CheckCircle2, MapPin, Search, XCircle } from 'lucide-react'
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
  Textarea,
} from '../../components/ui'
import { LocationMedia } from '../../components/LocationMedia'
import api, { apiErrorMessage } from '../../lib/api'
import { useDocumentTitle, useFetch, useList } from '../../lib/hooks'
import { LOCATION_STATUS, durationLabel, formatClock, formatCurrency } from '../../lib/format'

export default function LocationsPage() {
  useDocumentTitle('Moderasi lokasi')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const list = useList('/admin/locations', { per_page: 10, ...(status ? { status } : {}) })
  const [selectedId, setSelectedId] = useState(null)
  const detail = useFetch(selectedId ? `/admin/locations/${selectedId}` : '', { enabled: Boolean(selectedId) })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [approveOpen, setApproveOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [reason, setReason] = useState('')

  const location = detail.data?.data

  const apply = (event) => {
    event.preventDefault()
    list.resetParams({ per_page: 10, ...(status ? { status } : {}), ...(q.trim() ? { q: q.trim() } : {}) })
  }

  const close = () => {
    setSelectedId(null)
    setApproveOpen(false)
    setRejectOpen(false)
    setReason('')
    setError('')
  }

  const moderate = async (action, rejectionReason) => {
    setBusy(action)
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`/admin/locations/${selectedId}/moderate`, {
        action,
        ...(action === 'reject' ? { rejection_reason: rejectionReason } : {}),
      })
      setMessage(data.message)
      setApproveOpen(false)
      setRejectOpen(false)
      setReason('')
      list.reload()
      detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Moderasi lokasi gagal diproses.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Moderasi lokasi"
        description="Tinjau lokasi yang diajukan provider. Lokasi hanya dapat disetujui bila provider terverifikasi dan tarif sudah tersedia."
      />

      {message && <Alert variant="success">{message}</Alert>}

      <form onSubmit={apply} className="card p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Nama atau alamat lokasi" aria-label="Cari lokasi" className="pl-10" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status lokasi" className="sm:w-56">
            <option value="">Semua status</option>
            {Object.entries(LOCATION_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            Terapkan
          </Button>
        </div>
      </form>

      {list.loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card h-64 animate-pulse bg-stone-100" aria-hidden="true" />
          ))}
        </div>
      ) : list.error ? (
        <div className="card p-4">
          <Alert variant="error">{list.error}</Alert>
          <Button variant="secondary" className="mt-3" onClick={list.reload}>
            Coba lagi
          </Button>
        </div>
      ) : list.items.length === 0 ? (
        <div className="card">
          <EmptyState icon={Building2} title="Tidak ada lokasi" description="Belum ada lokasi yang cocok dengan filter ini." />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.items.map((item) => (
            <article key={item.id} className="card overflow-hidden">
              <div className="relative h-36 bg-stone-100">
                <LocationMedia location={item} />
                <span className="absolute left-3 top-3">
                  <StatusBadge
                    status={item.status}
                    labels={Object.fromEntries(Object.entries(LOCATION_STATUS).map(([key, meta]) => [key, meta.label]))}
                  />
                </span>
              </div>
              <div className="p-4">
                <p className="text-sm font-bold text-stone-900">{item.name}</p>
                <p className="mt-1 flex items-start gap-1 text-xs text-stone-600">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {item.address}, {item.city}
                </p>
                <p className="mt-1 text-xs text-stone-500">{item.provider?.business_name || 'Provider'}</p>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-600">
                  <span>{item.rates_count || 0} tarif</span>
                  <span>{item.bookings_count || 0} reservasi</span>
                  {item.min_price != null && <span>Mulai {formatCurrency(item.min_price)}</span>}
                </div>
                <Button variant="secondary" className="mt-4 w-full" onClick={() => setSelectedId(item.id)}>
                  Tinjau lokasi
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <Modal
        open={Boolean(selectedId)}
        onClose={close}
        title={location?.name || 'Detail lokasi'}
        description={location ? `${location.address}, ${location.city}` : 'Memuat data lokasi'}
        size="lg"
        footer={
          location ? (
            <>
              <Button variant="secondary" onClick={close}>
                Tutup
              </Button>
              <Button variant="ghost" className="text-rose-700 hover:bg-rose-50" onClick={() => setRejectOpen(true)}>
                <XCircle className="h-4 w-4" aria-hidden="true" /> Tolak
              </Button>
              <Button onClick={() => setApproveOpen(true)} disabled={location.status === 'approved'}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Setujui
              </Button>
            </>
          ) : null
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        {detail.loading && !location ? (
          <div className="h-48 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
        ) : location ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={location.status}
                labels={Object.fromEntries(Object.entries(LOCATION_STATUS).map(([key, meta]) => [key, meta.label]))}
              />
              <span className="text-xs text-stone-600">
                {location.is_24_hours
                  ? 'Buka 24 jam'
                  : `${formatClock(location.opening_time)} sampai ${formatClock(location.closing_time)}`}
              </span>
              {location.provider && <span className="text-xs text-stone-600">Provider: {location.provider.business_name}</span>}
            </div>

            {(location.photos || []).length > 0 && (
              <div className="grid gap-2 sm:grid-cols-3">
                {location.photos.slice(0, 3).map((photo) => (
                  <img key={photo.id} src={photo.url} alt={`Foto ${location.name}`} className="h-28 w-full rounded-xl object-cover" loading="lazy" />
                ))}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ['Alamat', location.address],
                ['Kota', location.city],
                ['Provinsi', location.province],
                ['Telepon', location.phone],
                ['Fasilitas', (location.facilities || []).join(', ')],
                ['Titik peta', `${location.latitude}, ${location.longitude}`],
                ['Rating', `${Number(location.rating_avg || 0).toFixed(1)} dari ${location.reviews_count || 0} ulasan`],
                ['Status buka', location.is_open_now ? 'Buka sekarang' : 'Tutup sekarang'],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
                  <p className="mt-1 text-sm font-medium text-stone-800">{value || '-'}</p>
                </div>
              ))}
            </div>

            {location.description && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Deskripsi</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-stone-700">{location.description}</p>
              </div>
            )}

            <div>
              <h3 className="text-sm font-bold text-stone-900">Tarif kendaraan</h3>
              {(location.rates || []).length === 0 ? (
                <p className="mt-2 rounded-xl bg-rose-50 px-3.5 py-3 text-xs text-rose-800 ring-1 ring-rose-200">
                  Belum ada tarif. Lokasi tidak dapat disetujui sebelum tarif tersedia.
                </p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-xl border border-stone-200">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th scope="col">Kendaraan</th>
                        <th scope="col">Tarif dasar</th>
                        <th scope="col">Tambahan</th>
                        <th scope="col">Kapasitas</th>
                        <th scope="col">Tersedia</th>
                      </tr>
                    </thead>
                    <tbody>
                      {location.rates.map((rate) => (
                        <tr key={rate.id}>
                          <td className="font-medium text-stone-800">{rate.vehicle_type || '-'}</td>
                          <td>
                            {formatCurrency(rate.base_price)}
                            <span className="block text-xs text-stone-500">per {durationLabel(rate.duration_unit_minutes)}</span>
                          </td>
                          <td>
                            {formatCurrency(rate.additional_price)}
                            <span className="block text-xs text-stone-500">per {durationLabel(rate.additional_unit_minutes)}</span>
                          </td>
                          <td>{rate.capacity}</td>
                          <td>{rate.available ?? '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-stone-50 p-4 text-xs leading-relaxed text-stone-600">
              Penyetujuan memerlukan provider terverifikasi dan minimal satu tarif. Semua keputusan tercatat pada audit
              log dan diberitahukan ke provider.
            </div>
          </div>
        ) : (
          <Alert variant="error">{detail.error || 'Data lokasi tidak ditemukan.'}</Alert>
        )}
      </Modal>

      <ConfirmDialog
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        onConfirm={() => moderate('approve')}
        loading={busy === 'approve'}
        title="Setujui lokasi parkir"
        description="Lokasi akan tayang pada pencarian publik dan dapat dipesan pengguna. Pastikan tarif dan foto sudah sesuai."
        confirmLabel="Setujui lokasi"
      />

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Tolak lokasi"
        description="Alasan akan dikirim ke provider dan ditampilkan pada halaman pengelolaan lokasi."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectOpen(false)} disabled={busy === 'reject'}>
              Batal
            </Button>
            <Button
              variant="danger"
              loading={busy === 'reject'}
              disabled={reason.trim().length < 5}
              onClick={() => moderate('reject', reason.trim())}
            >
              Tolak lokasi
            </Button>
          </>
        }
      >
        <Field label="Alasan penolakan" htmlFor="location-reject-reason" hint="Minimal 5 karakter.">
          <Textarea
            id="location-reject-reason"
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={1000}
            required
          />
        </Field>
      </Modal>
    </div>
  )
}
