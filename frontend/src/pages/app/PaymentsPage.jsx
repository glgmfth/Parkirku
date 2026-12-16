import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CreditCard, Receipt, RefreshCw } from 'lucide-react'
import {
  Alert,
  Button,
  DataTable,
  EmptyState,
  Modal,
  PageHeader,
  Pagination,
  SectionCard,
  Select,
  StatusBadge,
  Tabs,
} from '../../components/ui'
import api, { apiErrorMessage } from '../../lib/api'
import { useList } from '../../lib/hooks'
import { PAYMENT_STATUS, formatCurrency, formatDateTime, statusMeta } from '../../lib/format'

const tabs = [
  { key: 'all', label: 'Semua' },
  { key: 'pending', label: 'Menunggu' },
  { key: 'paid', label: 'Lunas' },
  { key: 'refunded', label: 'Refund' },
  { key: 'failed', label: 'Gagal' },
]

export default function PaymentsPage() {
  const [status, setStatus] = useState('all')
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const list = useList('/payments', { per_page: 10, ...(status !== 'all' ? { status } : {}) })

  const changeStatus = (value) => {
    setStatus(value)
    list.resetParams({ per_page: 10, ...(value !== 'all' ? { status: value } : {}) })
  }

  const simulate = async () => {
    if (!selected) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`/payments/${selected.id}/mock-pay`)
      setSelected(data.data)
      setMessage(data.message)
      list.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Pembayaran simulasi gagal.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transaksi"
        description="Riwayat pembayaran reservasi Anda, termasuk pembayaran tertunda dan pengembalian dana."
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <Tabs tabs={tabs} active={status} onChange={changeStatus} />

      <SectionCard bodyClassName="p-0">
        <DataTable
          caption="Daftar transaksi pembayaran"
          columns={[
            {
              label: 'Transaksi',
              render: (row) => (
                <div>
                  <p className="font-semibold text-stone-900">{row.transaction_code}</p>
                  <p className="text-xs text-stone-500">{formatDateTime(row.created_at)}</p>
                </div>
              ),
            },
            {
              label: 'Reservasi',
              render: (row) => (
                <div>
                  <p className="font-medium text-stone-800">{row.booking_code || '-'}</p>
                  <p className="text-xs text-stone-500">{row.booking?.location?.name || ''}</p>
                </div>
              ),
            },
            {
              label: 'Gateway',
              render: (row) => (row.is_mock ? 'Mock' : row.gateway || '-'),
            },
            {
              label: 'Jumlah',
              render: (row) => <span className="font-bold text-stone-900">{formatCurrency(row.amount)}</span>,
            },
            {
              label: 'Status',
              render: (row) => <StatusBadge status={row.status} labels={Object.fromEntries(Object.entries(PAYMENT_STATUS).map(([key, meta]) => [key, meta.label]))} />,
            },
            {
              label: '',
              className: 'text-right',
              render: (row) => (
                <Button variant="ghost" className="btn-sm" onClick={() => setSelected(row)}>
                  Detail
                </Button>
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
              icon={Receipt}
              title="Belum ada transaksi"
              description="Pembayaran akan muncul setelah Anda membuat reservasi dan meminta instruksi pembayaran."
              action={
                <Link to="/app/search" className="btn btn-primary btn-sm">
                  Cari parkir
                </Link>
              }
            />
          }
        />
      </SectionCard>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Detail pembayaran"
        description={selected ? `Transaksi ${selected.transaction_code}` : ''}
        footer={
          <>
            {selected?.status === 'pending' && selected?.is_mock && (
              <Button loading={busy} onClick={simulate}>
                <CreditCard className="h-4 w-4" aria-hidden="true" /> Simulasikan lunas
              </Button>
            )}
            {selected?.redirect_url && selected?.status === 'pending' && (
              <a href={selected.redirect_url} target="_blank" rel="noreferrer" className="btn btn-primary">
                Buka halaman pembayaran
              </a>
            )}
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Tutup
            </Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-stone-600">Status</span>
              <StatusBadge status={selected.status} labels={Object.fromEntries(Object.entries(PAYMENT_STATUS).map(([key, meta]) => [key, meta.label]))} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-stone-600">Jumlah</span>
              <span className="text-base font-extrabold text-stone-900">{formatCurrency(selected.amount)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-stone-600">Metode</span>
              <span className="font-medium text-stone-800">{selected.payment_method || '-'}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-stone-600">Gateway</span>
              <span className="font-medium text-stone-800">{selected.is_mock ? 'Mock (simulasi lokal)' : selected.gateway}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-stone-600">Reservasi</span>
              {selected.booking_id ? (
                <Link to={`/app/bookings/${selected.booking_id}`} className="font-semibold text-brand-800 hover:underline">
                  {selected.booking_code || 'Buka reservasi'}
                </Link>
              ) : (
                <span>-</span>
              )}
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-stone-600">Dibuat</span>
              <span className="text-stone-800">{formatDateTime(selected.created_at)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-stone-600">Dibayar</span>
              <span className="text-stone-800">{formatDateTime(selected.paid_at)}</span>
            </div>
            {selected.expires_at && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-stone-600">Batas bayar</span>
                <span className="text-stone-800">{formatDateTime(selected.expires_at)}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-stone-600">Status gateway</span>
              <span className="text-stone-800">{selected.gateway_reference || '-'}</span>
            </div>
            <div className="rounded-xl bg-stone-50 p-3 text-xs leading-relaxed text-stone-600">
              Pembayaran diverifikasi melalui webhook gateway. Untuk mode mock, tombol simulasi menandai pembayaran lunas
              dan mengonfirmasi reservasi secara langsung.
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
