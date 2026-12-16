import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarDays, Plus, Search } from 'lucide-react'
import { Button, EmptyState, ErrorState, Input, PageHeader, Pagination, Tabs } from '../../components/ui'
import { BookingCard } from '../../components/booking'
import { useList } from '../../lib/hooks'

const statusTabs = [
  { key: 'all', label: 'Semua' },
  { key: 'pending_payment', label: 'Menunggu bayar' },
  { key: 'confirmed', label: 'Terkonfirmasi' },
  { key: 'active', label: 'Sedang parkir' },
  { key: 'completed', label: 'Selesai' },
  { key: 'cancelled', label: 'Dibatalkan' },
]

export default function BookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') || 'all'
  const [q, setQ] = useState(searchParams.get('q') || '')
  const list = useList('/bookings', {
    per_page: 10,
    ...(status !== 'all' ? { status } : {}),
    ...(searchParams.get('q') ? { q: searchParams.get('q') } : {}),
  })

  useEffect(() => {
    const next = { per_page: 10 }
    if (status !== 'all') next.status = status
    if (searchParams.get('q')) next.q = searchParams.get('q')
    list.resetParams(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, searchParams.get('q')])

  const changeTab = (value) => {
    const next = {}
    if (value !== 'all') next.status = value
    if (searchParams.get('q')) next.q = searchParams.get('q')
    setSearchParams(next)
  }

  const submitSearch = (event) => {
    event.preventDefault()
    const next = {}
    if (status !== 'all') next.status = status
    if (q.trim()) next.q = q.trim()
    setSearchParams(next)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reservasi saya"
        description="Semua reservasi yang pernah Anda buat beserta status pembayaran dan kunjungan."
        actions={
          <Link to="/app/search" className="btn btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" /> Reservasi baru
          </Link>
        }
      />

      <div className="card p-4">
        <form onSubmit={submitSearch} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Cari kode booking"
              aria-label="Cari kode booking"
              className="pl-10"
            />
          </div>
          <Button type="submit" variant="secondary">
            Cari
          </Button>
        </form>
      </div>

      <Tabs tabs={statusTabs} active={status} onChange={changeTab} />

      {list.error ? (
        <div className="card">
          <ErrorState message={list.error} onRetry={list.reload} />
        </div>
      ) : list.loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card h-52 animate-pulse bg-stone-100" aria-hidden="true" />
          ))}
        </div>
      ) : list.items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={CalendarDays}
            title={searchParams.get('q') ? 'Reservasi tidak ditemukan' : 'Belum ada reservasi'}
            description={
              searchParams.get('q')
                ? 'Periksa kembali kode booking atau hapus filter status.'
                : 'Cari lokasi parkir dan buat reservasi pertama Anda. Slot ditahan sampai batas pembayaran.'
            }
            action={
              <Link to="/app/search" className="btn btn-primary">
                Cari parkir
              </Link>
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {list.items.map((booking) => (
            <BookingCard key={booking.id} booking={booking} to={`/app/bookings/${booking.id}`} showQr />
          ))}
        </div>
      )}

      <Pagination meta={list.meta} onPageChange={list.setPage} />
    </div>
  )
}
