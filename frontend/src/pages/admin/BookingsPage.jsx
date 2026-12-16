import { useState } from 'react'
import { CalendarDays, Search } from 'lucide-react'
import {
  Alert,
  Button,
  DefinitionList,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
} from '../../components/ui'
import { BookingStatusBadge } from '../../components/booking'
import { useDocumentTitle, useFetch, useList } from '../../lib/hooks'
import { BOOKING_STATUS, PAYMENT_STATUS, durationLabel, formatCurrency, formatDateTime, statusMeta } from '../../lib/format'

export default function BookingsPage() {
  useDocumentTitle('Reservasi platform')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [date, setDate] = useState('')
  const [applied, setApplied] = useState({})
  const list = useList('/admin/bookings', { per_page: 12, ...applied })
  const [selectedId, setSelectedId] = useState(null)
  const detail = useFetch(selectedId ? `/admin/bookings/${selectedId}` : '', { enabled: Boolean(selectedId) })
  const booking = detail.data?.data

  const apply = (event) => {
    event.preventDefault()
    const next = { per_page: 12 }
    if (status) next.status = status
    if (q.trim()) next.q = q.trim()
    if (date) next.date = date
    setApplied(next)
    list.resetParams(next)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reservasi platform"
        description="Pantau seluruh reservasi lintas provider. Gunakan detail untuk memeriksa status pembayaran dan waktu kunjungan."
      />

      <form onSubmit={apply} className="card p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_190px_170px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Kode booking" aria-label="Cari kode booking" className="pl-10" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status reservasi">
            <option value="">Semua status</option>
            {Object.entries(BOOKING_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Filter tanggal mulai" />
          <Button type="submit" variant="secondary">
            Terapkan
          </Button>
        </div>
      </form>

      <div className="card overflow-hidden">
        {list.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : list.error ? (
          <div className="p-4">
            <Alert variant="error">{list.error}</Alert>
            <Button variant="secondary" className="mt-3" onClick={list.reload}>
              Coba lagi
            </Button>
          </div>
        ) : list.items.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Tidak ada reservasi" description="Belum ada reservasi yang cocok dengan filter ini." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Reservasi</th>
                  <th scope="col">Pengguna</th>
                  <th scope="col">Lokasi</th>
                  <th scope="col">Jadwal</th>
                  <th scope="col">Total</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="plate">{row.booking_code}</span>
                      <p className="mt-1 text-xs text-stone-500">{formatDateTime(row.created_at)}</p>
                    </td>
                    <td>
                      <p className="font-medium text-stone-800">{row.user?.name || '-'}</p>
                      <p className="text-xs text-stone-500">{row.vehicle?.plate_number || ''}</p>
                    </td>
                    <td className="text-xs text-stone-600">
                      <p className="font-medium text-stone-800">{row.location?.name || '-'}</p>
                      <p>{row.location?.city || ''}</p>
                    </td>
                    <td className="text-xs text-stone-600">
                      <p>{formatDateTime(row.start_time)}</p>
                      <p>sampai {formatDateTime(row.end_time)}</p>
                    </td>
                    <td className="font-bold text-stone-900">{formatCurrency(row.total_price)}</td>
                    <td>
                      <BookingStatusBadge status={row.status} />
                    </td>
                    <td className="text-right">
                      <Button variant="secondary" className="btn-sm" onClick={() => setSelectedId(row.id)}>
                        Detail
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <Modal
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={booking ? `Reservasi ${booking.booking_code}` : 'Detail reservasi'}
        description={booking?.location?.name}
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setSelectedId(null)}>
            Tutup
          </Button>
        }
      >
        {detail.loading && !booking ? (
          <div className="h-40 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
        ) : booking ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <BookingStatusBadge status={booking.status} />
              <span className="text-xs text-stone-500">{statusMeta(booking.status, BOOKING_STATUS).label}</span>
            </div>
            <DefinitionList
              columns={2}
              items={[
                { label: 'Pengguna', value: booking.user?.name || '-' },
                { label: 'Kontak', value: booking.user?.phone || booking.user?.email || '-' },
                { label: 'Kendaraan', value: booking.vehicle?.plate_number || '-' },
                { label: 'Jenis kendaraan', value: booking.vehicle_type?.name || '-' },
                { label: 'Lokasi', value: `${booking.location?.name || '-'}, ${booking.location?.city || ''}` },
                { label: 'Durasi', value: durationLabel(booking.duration_minutes) },
                { label: 'Mulai', value: formatDateTime(booking.start_time) },
                { label: 'Selesai', value: formatDateTime(booking.end_time) },
                { label: 'Check-in', value: booking.actual_checkin ? formatDateTime(booking.actual_checkin) : '-' },
                { label: 'Check-out', value: booking.actual_checkout ? formatDateTime(booking.actual_checkout) : '-' },
                { label: 'Total', value: formatCurrency(booking.total_price) },
                { label: 'Batas bayar', value: formatDateTime(booking.expires_at) },
              ]}
            />
            {(booking.payments || []).length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th scope="col">Transaksi</th>
                      <th scope="col">Jumlah</th>
                      <th scope="col">Status</th>
                      <th scope="col">Dibayar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {booking.payments.map((payment) => (
                      <tr key={payment.id}>
                        <td className="text-xs font-medium text-stone-800">{payment.transaction_code}</td>
                        <td>{formatCurrency(payment.amount)}</td>
                        <td>
                          <StatusBadge
                            status={payment.status}
                            labels={Object.fromEntries(Object.entries(PAYMENT_STATUS).map(([key, meta]) => [key, meta.label]))}
                          />
                        </td>
                        <td className="text-xs text-stone-600">{formatDateTime(payment.paid_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <Alert variant="error">{detail.error || 'Reservasi tidak ditemukan.'}</Alert>
        )}
      </Modal>
    </div>
  )
}
