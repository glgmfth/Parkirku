import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CarFront,
  CheckCircle2,
  Clock3,
  CreditCard,
  ExternalLink,
  MapPin,
  MessageSquarePlus,
  QrCode,
  RefreshCw,
  Star,
  XCircle,
} from 'lucide-react'
import {
  Alert,
  Button,
  ConfirmDialog,
  DefinitionList,
  ErrorState,
  Field,
  Modal,
  PageHeader,
  SectionCard,
  Select,
  StarRating,
  StatusBadge,
  Textarea,
} from '../../components/ui'
import { BookingStatusBadge, QrTicket } from '../../components/booking'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useDocumentTitle, useFetch } from '../../lib/hooks'
import { PAYMENT_STATUS, durationLabel, formatCurrency, formatDateTime, statusMeta } from '../../lib/format'

export default function BookingDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const detail = useFetch(id ? `/bookings/${id}` : '')
  const booking = detail.data?.data
  useDocumentTitle(booking ? `Reservasi ${booking.booking_code}` : 'Detail reservasi')

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [payment, setPayment] = useState(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [extendOpen, setExtendOpen] = useState(false)
  const [extendMinutes, setExtendMinutes] = useState(60)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  if (detail.loading && !booking) {
    return (
      <div className="card h-64 animate-pulse bg-stone-100" aria-label="Memuat detail reservasi" />
    )
  }

  if (detail.error || !booking) {
    return (
      <div className="space-y-4">
        <Link to="/app/bookings" className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Reservasi saya
        </Link>
        <div className="card">
          <ErrorState message={detail.error || 'Reservasi tidak ditemukan.'} onRetry={detail.reload} />
        </div>
      </div>
    )
  }

  const activePayment = payment || booking.latest_payment || null
  const canPay = booking.status === 'pending_payment'
  const canExtend = ['confirmed', 'active'].includes(booking.status)
  const canCancel = booking.can_cancel ?? ['pending_payment', 'confirmed'].includes(booking.status)
  const canReview = booking.status === 'completed' && !booking.has_review

  const reload = async (nextMessage) => {
    if (nextMessage) setMessage(nextMessage)
    await detail.reload()
  }

  const createPayment = async () => {
    setBusy('pay')
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`/bookings/${booking.id}/pay`, { payment_method: 'qris' })
      setPayment(data.data)
      setMessage(data.message)
      detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Instruksi pembayaran gagal dibuat.'))
    } finally {
      setBusy('')
    }
  }

  const simulatePayment = async (record) => {
    setBusy('mock')
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`/payments/${record.id}/mock-pay`)
      setMessage(data.message)
      setPayment(null)
      await detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Pembayaran simulasi gagal.'))
    } finally {
      setBusy('')
    }
  }

  const cancel = async () => {
    setBusy('cancel')
    setError('')
    try {
      const { data } = await api.post(`/bookings/${booking.id}/cancel`, { reason: cancelReason.trim() || undefined })
      setCancelOpen(false)
      setCancelReason('')
      setMessage(data.message)
      await detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Reservasi gagal dibatalkan.'))
    } finally {
      setBusy('')
    }
  }

  const extend = async (event) => {
    event.preventDefault()
    setBusy('extend')
    setError('')
    setFieldErrors({})
    try {
      const { data } = await api.post(`/bookings/${booking.id}/extend`, { duration_minutes: Number(extendMinutes) })
      setExtendOpen(false)
      setMessage(data.message)
      if (data.data?.payment) setPayment(data.data.payment)
      await detail.reload()
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Perpanjangan gagal dibuat.'))
    } finally {
      setBusy('')
    }
  }

  const submitReview = async (event) => {
    event.preventDefault()
    setBusy('review')
    setError('')
    try {
      const { data } = await api.post('/reviews', {
        booking_id: booking.id,
        rating: Number(rating),
        comment: comment.trim() || undefined,
      })
      setReviewOpen(false)
      setMessage(data.message)
      await detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Ulasan gagal dikirim.'))
    } finally {
      setBusy('')
    }
  }

  const timeline = [
    { label: 'Reservasi dibuat', time: booking.created_at, done: true },
    { label: 'Batas pembayaran', time: booking.expires_at, done: booking.status !== 'pending_payment' },
    { label: 'Jadwal mulai', time: booking.start_time, done: Boolean(booking.actual_checkin) },
    { label: 'Check-in kendaraan', time: booking.actual_checkin, done: Boolean(booking.actual_checkin) },
    { label: 'Jadwal selesai', time: booking.end_time, done: Boolean(booking.actual_checkout) },
    { label: 'Check-out kendaraan', time: booking.actual_checkout, done: Boolean(booking.actual_checkout) },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/app/bookings" className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Reservasi saya
        </Link>
        <Button variant="secondary" className="btn-sm" onClick={detail.reload} loading={detail.loading}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Muat ulang
        </Button>
      </div>

      <PageHeader
        eyebrow="Detail reservasi"
        title={booking.location?.name || 'Reservasi parkir'}
        description={`Kode ${booking.booking_code}. Simpan halaman ini untuk pembayaran, perpanjangan, dan tiket QR.`}
        actions={<BookingStatusBadge status={booking.status} />}
      />

      {location.state?.justCreated && (
        <Alert variant="success">
          Reservasi berhasil dibuat. Selesaikan pembayaran sebelum <strong>{formatDateTime(booking.expires_at)}</strong>{' '}
          agar slot tidak dilepas otomatis.
        </Alert>
      )}
      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr] lg:items-start">
        <div className="space-y-4">
          <SectionCard title="Ringkasan reservasi" bodyClassName="p-5">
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
                { label: 'Kendaraan', value: `${booking.vehicle?.plate_number || '-'} (${booking.vehicle_type?.name || '-'})` },
                { label: 'Durasi', value: durationLabel(booking.duration_minutes) },
                { label: 'Mulai', value: formatDateTime(booking.start_time) },
                { label: 'Selesai', value: formatDateTime(booking.end_time) },
                { label: 'Check-in', value: booking.actual_checkin ? formatDateTime(booking.actual_checkin) : 'Belum check-in' },
                { label: 'Check-out', value: booking.actual_checkout ? formatDateTime(booking.actual_checkout) : 'Belum check-out' },
                { label: 'Catatan', value: booking.notes || '-' },
                { label: 'Dibuat', value: formatDateTime(booking.created_at) },
              ]}
            />

            <div className="mt-5 rounded-xl bg-stone-50 p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-stone-600">Tarif dasar</span>
                <span className="font-semibold text-stone-900">{formatCurrency(booking.base_amount)}</span>
              </div>
              {booking.discount_amount > 0 && (
                <div className="mt-1.5 flex items-center justify-between gap-3 text-sm text-emerald-800">
                  <span>Potongan promo</span>
                  <span className="font-semibold">-{formatCurrency(booking.discount_amount)}</span>
                </div>
              )}
              {booking.extension_amount > 0 && (
                <div className="mt-1.5 flex items-center justify-between gap-3 text-sm">
                  <span className="text-stone-600">Perpanjangan</span>
                  <span className="font-semibold text-stone-900">{formatCurrency(booking.extension_amount)}</span>
                </div>
              )}
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-stone-200 pt-2 text-sm">
                <span className="font-semibold text-stone-800">Total</span>
                <span className="text-lg font-extrabold text-stone-950">{formatCurrency(booking.total_price)}</span>
              </div>
            </div>

            {booking.cancel_reason && (
              <p className="mt-3 text-xs text-rose-700">Alasan pembatalan: {booking.cancel_reason}</p>
            )}
          </SectionCard>

          <SectionCard title="Riwayat status" description="Waktu dicatat oleh server saat kejadian berlangsung." bodyClassName="p-5">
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

          {(booking.extensions || []).length > 0 && (
            <SectionCard title="Perpanjangan" bodyClassName="p-0">
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th scope="col">Selesai sebelumnya</th>
                      <th scope="col">Selesai baru</th>
                      <th scope="col">Durasi</th>
                      <th scope="col">Biaya</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {booking.extensions.map((extension) => (
                      <tr key={extension.id}>
                        <td>{formatDateTime(extension.previous_end_time)}</td>
                        <td>{formatDateTime(extension.new_end_time)}</td>
                        <td>{durationLabel(extension.duration_minutes)}</td>
                        <td>{formatCurrency(extension.amount)}</td>
                        <td>
                          <StatusBadge
                            status={extension.status}
                            labels={{ pending: 'Menunggu bayar', paid: 'Lunas', active: 'Aktif', cancelled: 'Dibatalkan' }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          {booking.review && (
            <SectionCard title="Ulasan Anda" bodyClassName="p-5">
              <div className="flex items-center gap-2">
                <StarRating value={booking.review.rating} label="Rating ulasan" />
                <span className="text-xs text-stone-600">{formatDateTime(booking.review.created_at)}</span>
              </div>
              {booking.review.comment && <p className="mt-2 text-sm leading-relaxed text-stone-700">{booking.review.comment}</p>}
            </SectionCard>
          )}
        </div>

        <div className="space-y-4">
          <QrTicket booking={booking} />

          {canPay && (
            <SectionCard title="Pembayaran" description="Reservasi dikonfirmasi otomatis setelah pembayaran lunas." bodyClassName="p-5">
              {activePayment ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-stone-600">Status</span>
                    <StatusBadge status={activePayment.status} labels={Object.fromEntries(Object.entries(PAYMENT_STATUS).map(([key, meta]) => [key, meta.label]))} />
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-stone-600">Jumlah</span>
                    <span className="font-bold text-stone-900">{formatCurrency(activePayment.amount)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-stone-600">Gateway</span>
                    <span className="font-medium text-stone-800">{activePayment.gateway === 'mock' ? 'Mock (sandbox lokal)' : activePayment.gateway}</span>
                  </div>
                  <p className="text-xs text-stone-600">Batas bayar {formatDateTime(activePayment.expires_at || booking.expires_at)}</p>

                  {activePayment.status === 'pending' && activePayment.is_mock && (
                    <Button className="w-full" loading={busy === 'mock'} onClick={() => simulatePayment(activePayment)}>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Simulasikan pembayaran berhasil
                    </Button>
                  )}

                  {activePayment.status === 'pending' && !activePayment.is_mock && (
                    <div className="space-y-2">
                      {activePayment.redirect_url ? (
                        <a href={activePayment.redirect_url} target="_blank" rel="noreferrer" className="btn btn-primary w-full">
                          Buka halaman pembayaran <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      ) : (
                        <Alert variant="info">Instruksi pembayaran tersedia dari gateway. Muat ulang halaman setelah membayar.</Alert>
                      )}
                      <Button variant="secondary" className="w-full" onClick={detail.reload}>
                        <RefreshCw className="h-4 w-4" aria-hidden="true" /> Cek status pembayaran
                      </Button>
                    </div>
                  )}

                  {activePayment.status === 'paid' && (
                    <Alert variant="success">Pembayaran lunas. Reservasi siap digunakan.</Alert>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm leading-relaxed text-stone-600">
                    Pesanan menunggu pembayaran. Buat instruksi pembayaran lalu selesaikan sebelum batas waktu.
                  </p>
                  <Button className="w-full" loading={busy === 'pay'} onClick={createPayment}>
                    <CreditCard className="h-4 w-4" aria-hidden="true" /> Buat instruksi pembayaran
                  </Button>
                </div>
              )}
            </SectionCard>
          )}

          <SectionCard title="Tindakan" bodyClassName="p-5">
            <div className="space-y-2">
              {canExtend && (
                <Button variant="secondary" className="w-full" onClick={() => setExtendOpen(true)}>
                  <CalendarClock className="h-4 w-4" aria-hidden="true" /> Perpanjang parkir
                </Button>
              )}
              {canReview && (
                <Button variant="secondary" className="w-full" onClick={() => setReviewOpen(true)}>
                  <Star className="h-4 w-4" aria-hidden="true" /> Beri ulasan
                </Button>
              )}
              <Link to={`/app/complaints?booking=${booking.id}`} className="btn btn-secondary w-full">
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" /> Ajukan komplain
              </Link>
              {canCancel && (
                <Button
                  variant="ghost"
                  className="w-full text-rose-700 hover:bg-rose-50"
                  onClick={() => setCancelOpen(true)}
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" /> Batalkan reservasi
                </Button>
              )}
              {!canPay && (
                <Button variant="secondary" className="w-full" onClick={detail.reload} loading={detail.loading}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> Perbarui status
                </Button>
              )}
            </div>
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-stone-50 p-3 text-xs leading-relaxed text-stone-600">
              <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              Tunjukkan QR kepada petugas. Check-in hanya dapat dilakukan pada reservasi terkonfirmasi dan dalam
              rentang waktu yang diizinkan.
            </div>
          </SectionCard>
        </div>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={cancel}
        loading={busy === 'cancel'}
        title="Batalkan reservasi"
        description="Slot akan dilepas. Jika pembayaran sudah lunas, permintaan refund dibuat otomatis untuk ditinjau admin."
        confirmLabel="Batalkan reservasi"
      >
        <Field label="Alasan pembatalan (opsional)" htmlFor="cancel-reason">
          <Textarea
            id="cancel-reason"
            rows={3}
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            maxLength={255}
            placeholder="Contoh: rencana berubah"
          />
        </Field>
      </ConfirmDialog>

      <Modal
        open={extendOpen}
        onClose={() => setExtendOpen(false)}
        title="Perpanjang durasi parkir"
        description="Perpanjangan dihitung dari waktu selesai saat ini dan mengikuti tarif lokasi."
        footer={
          <>
            <Button variant="secondary" onClick={() => setExtendOpen(false)} disabled={busy === 'extend'}>
              Batal
            </Button>
            <Button type="submit" form="extend-form" loading={busy === 'extend'}>
              Buat perpanjangan
            </Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-3">{error}</Alert>}
        <form id="extend-form" onSubmit={extend}>
          <Field label="Tambahan durasi" htmlFor="extend-duration" error={fieldErrors.duration_minutes}>
            <Select id="extend-duration" value={extendMinutes} onChange={(event) => setExtendMinutes(Number(event.target.value))}>
              {[30, 60, 120, 180, 240, 360].map((minutes) => (
                <option key={minutes} value={minutes}>
                  {durationLabel(minutes)}
                </option>
              ))}
            </Select>
          </Field>
          <p className="mt-3 text-xs leading-relaxed text-stone-600">
            Jika perpanjangan berbayar, instruksi pembayaran akan dibuat dan harus diselesaikan agar waktu selesai baru
            aktif. Ketersediaan slot diperiksa ulang oleh server.
          </p>
        </form>
      </Modal>

      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title="Beri ulasan"
        description="Ulasan dipublikasikan setelah Anda menyelesaikan parkir."
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewOpen(false)} disabled={busy === 'review'}>
              Batal
            </Button>
            <Button type="submit" form="review-form" loading={busy === 'review'}>
              Kirim ulasan
            </Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-3">{error}</Alert>}
        <form id="review-form" onSubmit={submitReview} className="space-y-4">
          <div>
            <p className="field-label">Rating</p>
            <StarRating value={rating} onChange={setRating} size="lg" label="Rating parkir" />
          </div>
          <Field label="Komentar (opsional)" htmlFor="review-comment">
            <Textarea
              id="review-comment"
              rows={4}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={1000}
              placeholder="Ceritakan pengalaman parkir Anda"
            />
          </Field>
        </form>
      </Modal>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-100 px-4 py-3 text-xs text-stone-600">
        <span className="inline-flex items-center gap-1.5">
          <AlertCircle className="h-4 w-4" aria-hidden="true" /> Status dapat berubah otomatis saat pembayaran diverifikasi.
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CarFront className="h-4 w-4" aria-hidden="true" /> {booking.vehicle?.plate_number}
        </span>
      </div>
    </div>
  )
}
