import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { CalendarDays, CarFront, MapPin, QrCode } from 'lucide-react'
import clsx from 'clsx'
import { CopyButton, StatusBadge } from './ui'
import { BOOKING_STATUS, formatCurrency, formatDateTime, durationLabel, statusMeta } from '../lib/format'

export function BookingStatusBadge({ status }) {
  const meta = statusMeta(status, BOOKING_STATUS)
  return <StatusBadge status={status} labels={{ [status]: meta.label }} tones={{ [status]: meta.tone }} />
}

export function QrTicket({ booking, compact = false }) {
  if (!booking?.qr_token) return null

  return (
    <div className={clsx('rounded-2xl bg-stone-950 p-5 text-white', compact ? '' : 'sm:p-6')}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-brand-300">Tiket parkir digital</p>
          <p className="mt-1 text-lg font-extrabold tracking-tight">{booking.booking_code}</p>
        </div>
        <QrCode className="h-6 w-6 text-brand-300" aria-hidden="true" />
      </div>

      <div className="mt-4 flex flex-col items-center gap-3 rounded-xl bg-white p-4 sm:flex-row sm:items-center">
        <div className="rounded-lg bg-white p-2">
          <QRCodeSVG
            value={booking.qr_token}
            size={compact ? 128 : 152}
            level="M"
            includeMargin={false}
            aria-label={`QR reservasi ${booking.booking_code}`}
          />
        </div>
        <div className="min-w-0 text-center sm:text-left">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Tunjukkan QR ini</p>
          <p className="mt-1 text-sm font-medium leading-relaxed text-stone-700">
            Petugas memindai QR atau memasukkan kode booking untuk check-in dan check-out.
          </p>
          <div className="mt-2 flex justify-center sm:justify-start">
            <CopyButton value={booking.booking_code} label="Salin kode" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function BookingCard({ booking, to, showQr = false }) {
  const meta = statusMeta(booking.status, BOOKING_STATUS)
  const payment = booking.latest_payment

  return (
    <article className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="plate">{booking.booking_code}</span>
            <BookingStatusBadge status={booking.status} />
          </div>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-stone-900">
            <MapPin className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
            {booking.location?.name || 'Lokasi parkir'}
          </p>
          <p className="mt-0.5 text-xs text-stone-600">{booking.location?.address}</p>
        </div>
        {booking.total_price != null && (
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Total</p>
            <p className="text-base font-extrabold text-stone-900">{formatCurrency(booking.total_price)}</p>
            {payment?.status && (
              <p className="mt-0.5 text-[11px] text-stone-500">
                {payment.status === 'paid' ? 'Sudah dibayar' : payment.status === 'pending' ? 'Belum dibayar' : payment.status}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-3 px-4 py-3 text-sm sm:grid-cols-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Mulai</p>
          <p className="mt-0.5 font-medium text-stone-800">{formatDateTime(booking.start_time)}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Selesai</p>
          <p className="mt-0.5 font-medium text-stone-800">{formatDateTime(booking.end_time)}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Durasi</p>
          <p className="mt-0.5 font-medium text-stone-800">{durationLabel(booking.duration_minutes)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 bg-stone-50/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
          <span className="inline-flex items-center gap-1">
            <CarFront className="h-3.5 w-3.5" aria-hidden="true" />
            {booking.vehicle?.plate_number || 'Kendaraan'}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            {booking.vehicle_type?.name || booking.vehicle?.vehicle_type?.name || 'Jenis kendaraan'}
          </span>
          {showQr && booking.qr_token && (
            <span className="badge bg-stone-200 text-stone-700">QR siap</span>
          )}
        </div>
        {to && (
          <Link to={to} className="btn btn-secondary btn-sm">
            {meta.label === 'Menunggu pembayaran' ? 'Selesaikan pembayaran' : 'Lihat detail'}
          </Link>
        )}
      </div>
    </article>
  )
}
