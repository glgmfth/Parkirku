import { useState } from 'react'
import { CreditCard, Search } from 'lucide-react'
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
import { useDocumentTitle, useFetch, useList } from '../../lib/hooks'
import { PAYMENT_STATUS, formatCurrency, formatDateTime } from '../../lib/format'

export default function PaymentsPage() {
  useDocumentTitle('Pembayaran platform')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [date, setDate] = useState('')
  const [applied, setApplied] = useState({})
  const list = useList('/admin/payments', { per_page: 12, ...applied })
  const [selectedId, setSelectedId] = useState(null)
  const detail = useFetch(selectedId ? `/admin/payments/${selectedId}` : '', { enabled: Boolean(selectedId) })
  const payment = detail.data?.data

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
        title="Pembayaran platform"
        description="Riwayat transaksi pembayaran seluruh provider. Pembayaran dikonfirmasi melalui webhook gateway atau simulasi mock."
      />

      <form onSubmit={apply} className="card p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_190px_170px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Kode transaksi atau booking" aria-label="Cari pembayaran" className="pl-10" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status pembayaran">
            <option value="">Semua status</option>
            {Object.entries(PAYMENT_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Filter tanggal pembayaran" />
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
          <EmptyState icon={CreditCard} title="Tidak ada pembayaran" description="Belum ada transaksi yang cocok dengan filter ini." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Transaksi</th>
                  <th scope="col">Reservasi</th>
                  <th scope="col">Gateway</th>
                  <th scope="col">Jumlah</th>
                  <th scope="col">Dibuat</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <p className="font-semibold text-stone-900">{row.transaction_code}</p>
                      <p className="text-xs text-stone-500">{row.payment_method || '-'}</p>
                    </td>
                    <td className="font-medium text-stone-800">{row.booking_code || `#${row.booking_id}`}</td>
                    <td>{row.is_mock ? 'Mock' : row.gateway}</td>
                    <td className="font-bold text-stone-900">{formatCurrency(row.amount)}</td>
                    <td className="text-xs text-stone-600">{formatDateTime(row.created_at)}</td>
                    <td>
                      <StatusBadge
                        status={row.status}
                        labels={Object.fromEntries(Object.entries(PAYMENT_STATUS).map(([key, meta]) => [key, meta.label]))}
                      />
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
        title={payment ? `Transaksi ${payment.transaction_code}` : 'Detail pembayaran'}
        footer={
          <Button variant="secondary" onClick={() => setSelectedId(null)}>
            Tutup
          </Button>
        }
      >
        {detail.loading && !payment ? (
          <div className="h-40 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
        ) : payment ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={payment.status}
                labels={Object.fromEntries(Object.entries(PAYMENT_STATUS).map(([key, meta]) => [key, meta.label]))}
              />
              <span className="text-sm font-extrabold text-stone-900">{formatCurrency(payment.amount)}</span>
            </div>
            <DefinitionList
              columns={2}
              items={[
                { label: 'Reservasi', value: payment.booking_code || `#${payment.booking_id}` },
                { label: 'Metode', value: payment.payment_method || '-' },
                { label: 'Gateway', value: payment.is_mock ? 'Mock (simulasi lokal)' : payment.gateway },
                { label: 'Referensi gateway', value: payment.gateway_reference || '-' },
                { label: 'Dibuat', value: formatDateTime(payment.created_at) },
                { label: 'Dibayar', value: formatDateTime(payment.paid_at) },
                { label: 'Batas bayar', value: formatDateTime(payment.expires_at) },
                { label: 'Mode produksi', value: payment.is_production ? 'Ya' : 'Tidak' },
              ]}
            />
            {payment.redirect_url && (
              <a href={payment.redirect_url} target="_blank" rel="noreferrer" className="btn btn-secondary w-full">
                Buka halaman gateway
              </a>
            )}
          </div>
        ) : (
          <Alert variant="error">{detail.error || 'Pembayaran tidak ditemukan.'}</Alert>
        )}
      </Modal>
    </div>
  )
}
