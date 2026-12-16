import { useState } from 'react'
import { BarChart3, CalendarRange, MapPin, Percent, TrendingUp, Wallet } from 'lucide-react'
import {
  Alert,
  Button,
  Field,
  Input,
  PageHeader,
  SectionCard,
  StatCard,
  StatusBadge,
} from '../../components/ui'
import { useDocumentTitle, useFetch } from '../../lib/hooks'
import { LOCATION_STATUS, formatCurrency, formatNumber } from '../../lib/format'

function TrendChart({ rows = [] }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.revenue) || 0))

  return (
    <div>
      <div className="flex h-44 items-end gap-1.5" aria-hidden="true">
        {rows.map((row) => {
          const height = Math.max(3, Math.round(((Number(row.revenue) || 0) / max) * 100))
          return (
            <div key={row.date} className="group flex h-full flex-1 flex-col justify-end" title={`${row.date}: ${formatCurrency(row.revenue)}`}>
              <div
                className={`w-full rounded-t transition ${
                  Number(row.revenue) > 0 ? 'bg-brand-600 group-hover:bg-brand-800' : 'bg-brand-100'
                }`}
                style={{ height: `${height}%` }}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-stone-500">
        <span>{rows[0]?.date || '-'}</span>
        <span>{rows[rows.length - 1]?.date || '-'}</span>
      </div>
      <details className="mt-3 rounded-xl bg-stone-50 p-3">
        <summary className="cursor-pointer text-xs font-semibold text-stone-700">Lihat angka tren 14 hari</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col">Tanggal</th>
                <th scope="col">Transaksi</th>
                <th scope="col">Pendapatan</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.date}>
                  <td>{row.date}</td>
                  <td>{formatNumber(row.transactions)}</td>
                  <td>{formatCurrency(row.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

export default function ReportsPage() {
  useDocumentTitle('Pendapatan')
  const [form, setForm] = useState({ start_date: '', end_date: '' })
  const [params, setParams] = useState({})
  const summary = useFetch('/provider/reports/summary', { params })
  const revenue = useFetch('/provider/reports/revenue', { params: { ...params, group_by: 'day' } })
  const data = summary.data?.data
  const rows = revenue.data?.data?.rows || []

  const apply = (event) => {
    event.preventDefault()
    const next = {}
    if (form.start_date) next.start_date = form.start_date
    if (form.end_date) next.end_date = form.end_date
    setParams(next)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pendapatan usaha"
        description="Ringkasan pembayaran lunas dari seluruh lokasi Anda, beserta tren dan kontribusi per lokasi."
      />

      <form onSubmit={apply} className="card p-4">
        <div className="grid gap-3 sm:grid-cols-[180px_180px_auto_auto] sm:items-end">
          <Field label="Mulai" htmlFor="report-start">
            <Input
              id="report-start"
              type="date"
              value={form.start_date}
              onChange={(event) => setForm({ ...form, start_date: event.target.value })}
            />
          </Field>
          <Field label="Selesai" htmlFor="report-end">
            <Input
              id="report-end"
              type="date"
              value={form.end_date}
              onChange={(event) => setForm({ ...form, end_date: event.target.value })}
            />
          </Field>
          <Button type="submit" loading={summary.loading || revenue.loading}>
            <CalendarRange className="h-4 w-4" aria-hidden="true" /> Terapkan rentang
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setForm({ start_date: '', end_date: '' })
              setParams({})
            }}
          >
            Bulan ini
          </Button>
        </div>
      </form>

      {summary.error && <Alert variant="error">{summary.error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.loading && !data
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="card h-[116px] animate-pulse bg-stone-100" aria-hidden="true" />
            ))
          : [
              { label: 'Pendapatan hari ini', value: formatCurrency(data?.revenue_today), icon: Wallet, tone: 'brand' },
              { label: 'Pendapatan bulan ini', value: formatCurrency(data?.revenue_month), icon: TrendingUp, tone: 'brand' },
              { label: 'Pendapatan rentang', value: formatCurrency(data?.revenue_range), icon: CalendarRange, tone: 'stone' },
              { label: 'Pendapatan bersih', value: formatCurrency(data?.provider_earnings), icon: Percent, tone: 'brand' },
            ].map((card) => (
              <StatCard key={card.label} {...card} hint={data?.range ? `${data.range.start} sampai ${data.range.end}` : undefined} />
            ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr] lg:items-start">
        <SectionCard title="Tren pendapatan 14 hari" description="Pembayaran lunas yang tercatat per tanggal." bodyClassName="p-5">
          {revenue.loading && rows.length === 0 ? (
            <div className="h-44 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
          ) : (
            <TrendChart rows={data?.trend || []} />
          )}
        </SectionCard>

        <SectionCard title="Operasional" bodyClassName="p-5">
          <dl className="space-y-3 text-sm">
            {[
              ['Total reservasi', formatNumber(data?.bookings_total)],
              ['Reservasi hari ini', formatNumber(data?.bookings_today)],
              ['Sedang parkir', formatNumber(data?.active_bookings)],
              ['Reservasi selesai', formatNumber(data?.completed_bookings)],
              ['Kapasitas aktif', formatNumber(data?.capacity)],
              ['Okupansi saat ini', `${Number(data?.occupancy_percentage || 0).toFixed(1)}%`],
              ['Komisi belum settle', formatCurrency(data?.pending_commission)],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3">
                <dt className="text-stone-600">{label}</dt>
                <dd className="font-semibold text-stone-900">{value}</dd>
              </div>
            ))}
          </dl>
        </SectionCard>
      </div>

      <SectionCard
        title="Kinerja per lokasi"
        description="Pendapatan dihitung dari pembayaran lunas, bukan estimasi."
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col">Lokasi</th>
                <th scope="col">Status</th>
                <th scope="col">Reservasi</th>
                <th scope="col">Selesai</th>
                <th scope="col">Pendapatan</th>
              </tr>
            </thead>
            <tbody>
              {(data?.by_location || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-stone-600">
                    Belum ada data lokasi pada rentang ini.
                  </td>
                </tr>
              ) : (
                data.by_location.map((location) => (
                  <tr key={location.id}>
                    <td>
                      <p className="font-semibold text-stone-900">{location.name}</p>
                      <p className="flex items-center gap-1 text-xs text-stone-500">
                        <MapPin className="h-3 w-3" aria-hidden="true" /> {location.city || '-'}
                      </p>
                    </td>
                    <td>
                      <StatusBadge
                        status={location.status}
                        labels={Object.fromEntries(Object.entries(LOCATION_STATUS).map(([key, meta]) => [key, meta.label]))}
                      />
                    </td>
                    <td>{formatNumber(location.bookings_count)}</td>
                    <td>{formatNumber(location.completed_bookings_count)}</td>
                    <td className="font-bold text-stone-900">{formatCurrency(location.revenue)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <p className="flex items-center gap-2 rounded-xl bg-stone-100 px-4 py-3 text-xs text-stone-600">
        <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
        Pendapatan bersih adalah bagian Anda setelah komisi platform. Pencairan dilakukan admin dan tercatat di menu Komisi.
      </p>
    </div>
  )
}
