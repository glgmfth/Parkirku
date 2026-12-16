import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock3,
  MapPin,
  QrCode,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import {
  Alert,
  Button,
  DefinitionList,
  ErrorState,
  PageHeader,
  SectionCard,
  StatusBadge,
} from './ui'
import { BookingStatusBadge, QrTicket } from './booking'
import api, { apiErrorMessage } from '../lib/api'
import { useDocumentTitle, useFetch } from '../lib/hooks'
import { BOOKING_STATUS, PAYMENT_STATUS, durationLabel, formatCurrency, formatDateTime, statusMeta } from '../lib/format'

export function BookingOpsDetail({ basePath, backTo, backLabel }) {
  const { id } = useParams()
  const detail = useFetch(id ? `${basePath}/${id}` : '')
  const booking = detail.data?.data
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  useDocumentTitle(booking ? `Reservasi ${booking.booking_code}` : 'Detail reservasi')

  if (detail.loading && !booking) {
    return <div className="card h-72 animate-pulse bg-stone-100" aria-label="Memuat detail reservasi" />
  }

  if (detail.error || !booking) {
    return (
      <div className="space-y-4">
        <Link to={backTo} className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {backLabel}
        </Link>
        <div className="card">
          <ErrorState message={detail.error || 'Reservasi tidak ditemukan.'} onRetry={detail.reload} />
        </div>
      </div>
    )
  }

  const canCheckIn = booking.status === 'confirmed'
  const canCheckOut = booking.status === 'active'
  const timeline = [
    { label: 'Reservasi dibuat', time: booking.created_at, done: true },
    { label: 'Batas pembayaran', time: booking.expires_at, done: booking.status !== 'pending_payment' },
    { label: 'Check-in kendaraan', time: booking.actual_checkin, done: Boolean(booking.actual_checkin) },
    { label: 'Check-out kendaraan', time: booking.actual_checkout, done: Boolean(booking.actual_checkout) },
  ]

  const run = async (action) => {
    setBusy(action)
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`${basePath}/${booking.id}/${action}`)
      setMessage(data.message)
      await detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Tindakan gagal diproses.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={backTo} className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {backLabel}
        </Link>
        <Button variant="secondary" className="btn-sm" onClick={detail.reload} loading={detail.loading}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Muat ulang
        </Button>
      </div>

      <PageHeader
        eyebrow="Operasional reservasi"
        title={booking.location?.name || 'Detail reservasi'}
        description={`Kode ${booking.booking_code}. Validasi identitas kendaraan sebelum memproses check-in atau check-out.`}
        actions={<BookingStatusBadge status={booking.status} />}
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr] lg:items-start">
        <div className="space-y-4">
          <SectionCard title="Data reservasi" bodyClassName="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="plate">{booking.booking_code}</span>
              <BookingStatusBadge status={booking.status} />
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-sm text-stone-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {booking.location?.address}, {booking.location?.city}
            </p>

            <DefinitionList
              className="mt-5"
              columns={2}
              items={[
                { label: 'Pengguna', value: booking.user?.name || '-' },
                { label: 'Kontak', value: booking.user?.phone || booking.user?.email || '-' },
                { label: 'Kendaraan', value: booking.vehicle?.plate_number || '-' },
                {
                  label: 'Rincian kendaraan',
                  value:
                    [booking.vehicle?.brand, booking.vehicle?.model, booking.vehicle?.color]
                      .filter(Boolean)
                      .join(' ') || '-',
                },
                { label: 'Jenis kendaraan', value: booking.vehicle_type?.name || '-' },
                { label: 'Durasi', value: durationLabel(booking.duration_minutes) },
                { label: 'Mulai', value: formatDateTime(booking.start_time) },
                { label: 'Selesai', value: formatDateTime(booking.end_time) },
                { label: 'Check-in', value: booking.actual_checkin ? formatDateTime(booking.actual_checkin) : 'Belum check-in' },
                { label: 'Check-out', value: booking.actual_checkout ? formatDateTime(booking.actual_checkout) : 'Belum check-out' },
                { label: 'Catatan pengguna', value: booking.notes || '-' },
                { label: 'Dibuat', value: formatDateTime(booking.created_at) },
              ]}
            />

            <div className="mt-5 rounded-xl bg-stone-50 p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-stone-600">Tarif dasar</span>
                <span className="font-semibold text-stone-900">{formatCurrency(booking.base_amount)}</span>
              </div>
              {booking.discount_amount > 0 && (
                <div className="mt-1.5 flex items-center justify-between gap-3 text-emerald-800">
                  <span>Potongan promo</span>
                  <span className="font-semibold">-{formatCurrency(booking.discount_amount)}</span>
                </div>
              )}
              {booking.extension_amount > 0 && (
                <div className="mt-1.5 flex items-center justify-between gap-3 text-stone-600">
                  <span>Perpanjangan</span>
                  <span className="font-semibold text-stone-900">{formatCurrency(booking.extension_amount)}</span>
                </div>
              )}
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-stone-200 pt-2">
                <span className="font-semibold text-stone-800">Total</span>
                <span className="text-lg font-extrabold text-stone-950">{formatCurrency(booking.total_price)}</span>
              </div>
            </div>

            {booking.cancel_reason && <p className="mt-3 text-xs text-rose-700">Alasan pembatalan: {booking.cancel_reason}</p>}
          </SectionCard>

          <SectionCard title="Riwayat status" bodyClassName="p-5">
            <ol className="space-y-4">
              {timeline.map((step) => (
                <li key={step.label} className="flex gap-3">
                  <span
                    className={
                      step.done
                        ? 'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white'
                        : 'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-200 text-stone-500'
                    }
                  >
                    {step.done ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-stone-900">{step.label}</p>
                    <p className="text-xs text-stone-600">{step.time ? formatDateTime(step.time) : 'Belum terjadi'}</p>
                  </div>
                </li>
              ))}
            </ol>
          </SectionCard>

          {(booking.payments || []).length > 0 && (
            <SectionCard title="Pembayaran" bodyClassName="p-0">
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th scope="col">Kode transaksi</th>
                      <th scope="col">Gateway</th>
                      <th scope="col">Jumlah</th>
                      <th scope="col">Status</th>
                      <th scope="col">Dibayar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {booking.payments.map((payment) => (
                      <tr key={payment.id}>
                        <td className="font-medium text-stone-800">{payment.transaction_code}</td>
                        <td>{payment.is_mock ? 'Mock' : payment.gateway}</td>
                        <td className="font-semibold text-stone-900">{formatCurrency(payment.amount)}</td>
                        <td>
                          <StatusBadge
                            status={payment.status}
                            labels={Object.fromEntries(Object.entries(PAYMENT_STATUS).map(([key, meta]) => [key, meta.label]))}
                          />
                        </td>
                        <td>{formatDateTime(payment.paid_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}
        </div>

        <div className="space-y-4">
          <SectionCard title="Tindakan petugas" bodyClassName="p-5">
            <div className="space-y-2">
              <Button className="w-full" loading={busy === 'check-in'} disabled={!canCheckIn} onClick={() => run('check-in')}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Check-in kendaraan
              </Button>
              <Button
                variant="secondary"
                className="w-full"
                loading={busy === 'check-out'}
                disabled={!canCheckOut}
                onClick={() => run('check-out')}
              >
                <XCircle className="h-4 w-4" aria-hidden="true" /> Check-out kendaraan
              </Button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-stone-600">
              Check-in tersedia untuk reservasi terkonfirmasi. Check-out tersedia saat kendaraan sedang parkir. Server
              memeriksa status dan waktu reservasi sebelum memproses tindakan.
            </p>
            {!canCheckIn && !canCheckOut && (
              <p className="mt-2 rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600">
                Status saat ini: {statusMeta(booking.status, BOOKING_STATUS).label}. Tidak ada tindakan yang dapat dilakukan.
              </p>
            )}
          </SectionCard>

          {booking.status === 'confirmed' || booking.status === 'active' ? (
            <QrTicket booking={booking} compact />
          ) : (
            <SectionCard title="Tiket digital" bodyClassName="p-5">
              <p className="flex items-start gap-2 text-sm text-stone-600">
                <QrCode className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                QR hanya ditampilkan untuk reservasi yang sudah dibayar dan siap divalidasi.
              </p>
            </SectionCard>
          )}

          <div className="rounded-xl bg-stone-100 p-4 text-xs leading-relaxed text-stone-600">
            <p className="flex items-center gap-1.5 font-semibold text-stone-700">
              <CalendarClock className="h-4 w-4" aria-hidden="true" /> Waktu server
            </p>
            <p className="mt-1">Semua pencatatan check-in dan check-out menggunakan waktu server aplikasi.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
