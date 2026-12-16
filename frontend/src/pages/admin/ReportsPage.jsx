import { useState } from 'react'
import { BarChart3, Building2, CalendarRange, MapPin, Percent, TrendingUp, Users, Wallet } from 'lucide-react'
import {
  Alert,
  Button,
  Field,
  Input,
  PageHeader,
  SectionCard,
  Select,
  StatCard,
} from '../../components/ui'
import { useDocumentTitle, useFetch } from '../../lib/hooks'
import { formatCurrency, formatNumber } from '../../lib/format'

function RevenueChart({ rows = [] }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.revenue) || 0))

  return (
    <div>
      <div className="flex h-44 items-end gap-1.5" aria-hidden="true">
        {rows.map((row) => {
          const height = Math.max(3, Math.round(((Number(row.revenue) || 0) / max) * 100))
          return (
            <div
              key={row.period}
              className="flex h-full flex-1 flex-col justify-end"
              title={`${row.period}: ${formatCurrency(row.revenue)}`}
            >
              <div
                className={`w-full rounded-t transition ${
                  Number(row.revenue) > 0 ? 'bg-brand-600 hover:bg-brand-800' : 'bg-brand-100'
                }`}
                style={{ height: `${height}%` }}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-stone-500">
        <span>{rows[0]?.period || '-'}</span>
        <span>{rows[rows.length - 1]?.period || '-'}</span>
      </div>
      <details className="mt-3 rounded-xl bg-stone-50 p-3">
        <summary className="cursor-pointer text-xs font-semibold text-stone-700">Lihat angka pendapatan</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col">Periode</th>
                <th scope="col">Transaksi</th>
                <th scope="col">Pendapatan</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.period}>
                  <td>{row.period}</td>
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
  useDocumentTitle('Laporan platform')
  const [form, setForm] = useState({ start_date: '', end_date: '', group_by: 'day' })
  const [params, setParams] = useState({})
  const summary = useFetch('/admin/reports/summary', { params })
  const revenue = useFetch('/admin/reports/revenue', {
    params: { ...params, ...(form.group_by ? { group_by: form.group_by } : {}) },
  })
  const topProviders = useFetch('/admin/reports/top-providers', { params: { limit: 10 } })
  const cities = useFetch('/admin/reports/locations-by-city')
  const data = summary.data?.data
  const revenueRows = revenue.data?.data?.rows || []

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
        title="Laporan platform"
        description="Ringkasan pengguna, provider, lokasi, reservasi, pembayaran, komisi, dan refund pada rentang tanggal terpilih."
      />

      <form onSubmit={apply} className="card p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[160px_160px_150px_auto_auto] lg:items-end">
          <Field label="Mulai" htmlFor="admin-report-start">
            <Input
              id="admin-report-start"
              type="date"
              value={form.start_date}
              onChange={(event) => setForm({ ...form, start_date: event.target.value })}
            />
          </Field>
          <Field label="Selesai" htmlFor="admin-report-end">
            <Input
              id="admin-report-end"
              type="date"
              value={form.end_date}
              onChange={(event) => setForm({ ...form, end_date: event.target.value })}
            />
          </Field>
          <Field label="Kelompok" htmlFor="admin-report-group">
            <Select
              id="admin-report-group"
              value={form.group_by}
              onChange={(event) => setForm({ ...form, group_by: event.target.value })}
            >
              <option value="day">Harian</option>
              <option value="month">Bulanan</option>
            </Select>
          </Field>
          <Button type="submit" loading={summary.loading || revenue.loading}>
            <CalendarRange className="h-4 w-4" aria-hidden="true" /> Terapkan
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setForm({ start_date: '', end_date: '', group_by: 'day' })
              setParams({})
            }}
          >
            Bulan ini
          </Button>
        </div>
      </form>

      {summary.error && <Alert variant="error">{summary.error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Pendapatan rentang',
            value: formatCurrency(data?.payments?.gross_revenue),
            hint: `${data?.payments?.paid_count ?? 0} pembayaran lunas`,
            icon: Wallet,
            tone: 'brand',
          },
          { label: 'Pendapatan total', value: formatCurrency(data?.payments?.revenue_total), icon: TrendingUp, tone: 'brand' },
          { label: 'Komisi platform', value: formatCurrency(data?.commissions?.total), icon: Percent, tone: 'stone' },
          {
            label: 'Pengguna aktif',
            value: formatNumber(data?.users?.active),
            hint: `${data?.users?.total ?? 0} akun terdaftar`,
            icon: Users,
            tone: 'stone',
          },
        ].map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Kesehatan ekosistem" bodyClassName="p-5">
          <dl className="space-y-3 text-sm">
            {[
              ['Provider terverifikasi', `${data?.providers?.approved ?? 0} dari ${data?.providers?.total ?? 0}`],
              ['Provider menunggu tinjauan', data?.providers?.pending_review ?? 0],
              ['Lokasi tayang', `${data?.locations?.approved ?? 0} dari ${data?.locations?.total ?? 0}`],
              ['Lokasi menunggu moderasi', data?.locations?.pending ?? 0],
              ['Reservasi hari ini', data?.bookings?.today ?? 0],
              ['Reservasi aktif', data?.bookings?.active ?? 0],
              ['Komisi belum settle', formatCurrency(data?.commissions?.pending)],
              ['Refund menunggu', data?.refunds?.requested ?? 0],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3">
                <dt className="text-stone-600">{label}</dt>
                <dd className="font-semibold text-stone-900">{value}</dd>
              </div>
            ))}
          </dl>
        </SectionCard>

        <SectionCard title="Reservasi dan refund" bodyClassName="p-5">
          <dl className="space-y-3 text-sm">
            {[
              ['Total reservasi', data?.bookings?.total ?? 0],
              ['Menunggu pembayaran', data?.bookings?.pending_payment ?? 0],
              ['Terkonfirmasi', data?.bookings?.confirmed ?? 0],
              ['Selesai', data?.bookings?.completed ?? 0],
              ['Dibatalkan', data?.bookings?.cancelled ?? 0],
              ['Refund disetujui', data?.refunds?.approved ?? 0],
              ['Refund selesai', formatCurrency(data?.refunds?.total_processed_amount)],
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
        title="Pendapatan per periode"
        description={data?.range ? `${data.range.start} sampai ${data.range.end}` : 'Pembayaran lunas pada rentang laporan.'}
        bodyClassName="p-5"
      >
        {revenue.loading && revenueRows.length === 0 ? (
          <div className="h-44 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
        ) : revenueRows.length === 0 ? (
          <p className="py-8 text-center text-sm text-stone-600">Belum ada pembayaran pada rentang ini.</p>
        ) : (
          <RevenueChart rows={revenueRows} />
        )}
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Provider dengan pendapatan tertinggi" icon={Building2} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Provider</th>
                  <th scope="col">Transaksi</th>
                  <th scope="col">Pendapatan</th>
                </tr>
              </thead>
              <tbody>
                {(topProviders.data?.data || []).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-sm text-stone-600">
                      Belum ada data pembayaran.
                    </td>
                  </tr>
                ) : (
                  topProviders.data.data.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <p className="font-medium text-stone-800">{row.business_name}</p>
                        <p className="text-xs text-stone-500">{row.city || '-'}</p>
                      </td>
                      <td>{formatNumber(row.transactions)}</td>
                      <td className="font-semibold text-stone-900">{formatCurrency(row.revenue)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Lokasi per kota" icon={MapPin} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Kota</th>
                  <th scope="col">Lokasi</th>
                  <th scope="col">Transaksi</th>
                  <th scope="col">Pendapatan</th>
                </tr>
              </thead>
              <tbody>
                {(cities.data?.data || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-stone-600">
                      Belum ada lokasi terdaftar.
                    </td>
                  </tr>
                ) : (
                  cities.data.data.map((row) => (
                    <tr key={row.city}>
                      <td className="font-medium text-stone-800">{row.city || '-'}</td>
                      <td>{formatNumber(row.locations_count)}</td>
                      <td>{formatNumber(row.transactions)}</td>
                      <td className="font-semibold text-stone-900">{formatCurrency(row.revenue)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      <p className="flex items-center gap-2 rounded-xl bg-stone-100 px-4 py-3 text-xs text-stone-600">
        <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
        Semua angka dihitung langsung dari basis data transaksi, bukan data contoh.
      </p>
    </div>
  )
}
