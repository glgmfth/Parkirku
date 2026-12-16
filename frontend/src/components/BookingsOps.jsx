import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Search } from 'lucide-react'
import { Button, DataTable, EmptyState, Input, Pagination, Select } from './ui'
import { BookingStatusBadge } from './booking'
import { useList } from '../lib/hooks'
import { BOOKING_STATUS, formatCurrency, formatDateTime } from '../lib/format'

const emptyFilters = { q: '', status: '', date: '', location_id: '' }

export function BookingsOps({ basePath, detailBasePath, title, description, locations = null }) {
  const [filters, setFilters] = useState(emptyFilters)
  const [applied, setApplied] = useState({})
  const list = useList(basePath, { per_page: 10, ...applied })

  const apply = (event) => {
    event.preventDefault()
    const next = { per_page: 10 }
    if (filters.status) next.status = filters.status
    if (filters.date) next.date = filters.date
    if (filters.q.trim()) next.q = filters.q.trim()
    if (filters.location_id) next.location_id = filters.location_id
    setApplied(next)
    list.resetParams(next)
  }

  const reset = () => {
    setFilters(emptyFilters)
    setApplied({})
    list.resetParams({ per_page: 10 })
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-stone-600">{description}</p>}
      </div>

      <form onSubmit={apply} className="card p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_180px_170px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input
              value={filters.q}
              onChange={(event) => setFilters({ ...filters, q: event.target.value })}
              placeholder="Kode booking atau nomor polisi"
              aria-label="Cari reservasi"
              className="pl-10"
            />
          </div>
          <Select
            value={filters.status}
            onChange={(event) => setFilters({ ...filters, status: event.target.value })}
            aria-label="Filter status"
          >
            <option value="">Semua status</option>
            {Object.entries(BOOKING_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            value={filters.date}
            onChange={(event) => setFilters({ ...filters, date: event.target.value })}
            aria-label="Filter tanggal mulai"
          />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              Terapkan
            </Button>
            <Button type="button" variant="secondary" onClick={reset}>
              Reset
            </Button>
          </div>
          {locations && locations.length > 0 && (
            <div className="sm:col-span-2 lg:col-span-4">
              <Select
                value={filters.location_id}
                onChange={(event) => setFilters({ ...filters, location_id: event.target.value })}
                aria-label="Filter lokasi"
              >
                <option value="">Semua lokasi</option>
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </form>

      <div className="card overflow-hidden">
        <DataTable
          caption="Daftar reservasi"
          columns={[
            {
              label: 'Reservasi',
              render: (row) => (
                <div>
                  <span className="plate">{row.booking_code}</span>
                  <p className="mt-1 text-xs text-stone-500">{formatDateTime(row.created_at)}</p>
                </div>
              ),
            },
            {
              label: 'Pengguna',
              render: (row) => (
                <div className="min-w-[140px]">
                  <p className="font-medium text-stone-800">{row.user?.name || '-'}</p>
                  <p className="text-xs text-stone-500">{row.user?.phone || row.user?.email || ''}</p>
                </div>
              ),
            },
            {
              label: 'Kendaraan',
              render: (row) => (
                <div>
                  <p className="font-semibold text-stone-900">{row.vehicle?.plate_number || '-'}</p>
                  <p className="text-xs text-stone-500">{row.vehicle_type?.name || row.vehicle?.vehicle_type?.name || ''}</p>
                </div>
              ),
            },
            {
              label: 'Lokasi',
              render: (row) => (
                <div className="min-w-[150px]">
                  <p className="font-medium text-stone-800">{row.location?.name || '-'}</p>
                  <p className="text-xs text-stone-500">{row.location?.city || ''}</p>
                </div>
              ),
            },
            {
              label: 'Jadwal',
              render: (row) => (
                <div className="min-w-[150px] text-xs text-stone-600">
                  <p>{formatDateTime(row.start_time)}</p>
                  <p>sampai {formatDateTime(row.end_time)}</p>
                </div>
              ),
            },
            {
              label: 'Total',
              render: (row) => <span className="font-bold text-stone-900">{formatCurrency(row.total_price)}</span>,
            },
            {
              label: 'Status',
              render: (row) => <BookingStatusBadge status={row.status} />,
            },
            {
              label: '',
              className: 'text-right',
              render: (row) => (
                <Link to={`${detailBasePath}/${row.id}`} className="btn btn-secondary btn-sm">
                  Detail
                </Link>
              ),
            },
          ]}
          rows={list.items}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          empty={
            <EmptyState
              compact
              icon={CalendarDays}
              title="Belum ada reservasi"
              description="Reservasi dari pengguna akan muncul di sini sesuai filter yang dipilih."
            />
          }
        />
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />
    </div>
  )
}
