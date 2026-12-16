import { useState } from 'react'
import { BadgeDollarSign, Percent, Wallet } from 'lucide-react'
import { Alert, EmptyState, PageHeader, Pagination, SectionCard, StatCard, StatusBadge } from '../../components/ui'
import { useDocumentTitle, useFetch, useList } from '../../lib/hooks'
import { COMMISSION_STATUS, formatCurrency, formatDateTime } from '../../lib/format'

export default function CommissionsPage() {
  useDocumentTitle('Komisi')
  const [status, setStatus] = useState('')
  const list = useList('/provider/commissions', { per_page: 10, ...(status ? { status } : {}) })
  const summary = useFetch('/provider/commissions/summary')
  const data = summary.data?.data

  return (
    <div className="space-y-5">
      <PageHeader
        title="Komisi dan pencairan"
        description="Rincian komisi platform pada setiap pembayaran lunas. Pencairan dilakukan admin dan statusnya diperbarui otomatis."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Pendapatan kotor', value: formatCurrency(data?.gross_revenue), icon: Wallet, tone: 'brand' },
          { label: 'Komisi platform', value: formatCurrency(data?.commission_total), icon: Percent, tone: 'stone' },
          { label: 'Pendapatan bersih', value: formatCurrency(data?.provider_earnings), icon: BadgeDollarSign, tone: 'brand' },
          {
            label: 'Menunggu pencairan',
            value: formatCurrency(data?.pending?.provider_amount),
            hint: `${data?.pending?.count ?? 0} transaksi`,
            icon: Percent,
            tone: 'amber',
          },
        ].map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>

      {list.error && <Alert variant="error">{list.error}</Alert>}

      <div className="flex flex-wrap items-center gap-2">
        {[
          { value: '', label: 'Semua' },
          { value: 'pending', label: 'Belum disettle' },
          { value: 'settled', label: 'Sudah disettle' },
          { value: 'cancelled', label: 'Dibatalkan' },
        ].map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => {
              setStatus(tab.value)
              list.resetParams({ per_page: 10, ...(tab.value ? { status: tab.value } : {}) })
            }}
            className={
              status === tab.value
                ? 'rounded-full bg-brand-700 px-4 py-1.5 text-xs font-semibold text-white'
                : 'rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-stone-700 ring-1 ring-inset ring-stone-300 hover:bg-stone-50'
            }
            aria-pressed={status === tab.value}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <SectionCard bodyClassName="p-0">
        {list.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : list.items.length === 0 ? (
          <EmptyState
            icon={Percent}
            title="Belum ada komisi"
            description="Komisi tercatat setelah pembayaran reservasi lunas. Data akan muncul di halaman ini."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Reservasi</th>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Persentase</th>
                  <th scope="col">Komisi</th>
                  <th scope="col">Bagian Anda</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((commission) => (
                  <tr key={commission.id}>
                    <td className="font-semibold text-stone-900">{commission.booking_code || `#${commission.booking_id}`}</td>
                    <td className="text-xs text-stone-600">{formatDateTime(commission.created_at)}</td>
                    <td>{Number(commission.commission_percentage)}%</td>
                    <td>{formatCurrency(commission.commission_amount)}</td>
                    <td className="font-semibold text-stone-900">{formatCurrency(commission.provider_amount)}</td>
                    <td>
                      <StatusBadge
                        status={commission.status}
                        labels={Object.fromEntries(Object.entries(COMMISSION_STATUS).map(([key, meta]) => [key, meta.label]))}
                        tones={Object.fromEntries(Object.entries(COMMISSION_STATUS).map(([key, meta]) => [key, meta.tone]))}
                      />
                      {commission.settled_at && (
                        <p className="mt-1 text-[10px] text-stone-500">{formatDateTime(commission.settled_at)}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <p className="rounded-xl bg-stone-100 px-4 py-3 text-xs leading-relaxed text-stone-600">
        Pencairan diproses admin berdasarkan rekap komisi. Status berubah menjadi sudah disettle setelah admin menandai
        pencairan. Hubungi admin melalui komplain bila ada ketidaksesuaian.
      </p>
    </div>
  )
}
