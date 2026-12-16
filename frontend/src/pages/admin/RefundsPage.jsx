import { useState } from 'react'
import { CheckCircle2, Receipt, RotateCcw, XCircle } from 'lucide-react'
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
  Textarea,
} from '../../components/ui'
import api, { apiErrorMessage } from '../../lib/api'
import { useDocumentTitle, useList } from '../../lib/hooks'
import { REFUND_STATUS, formatCurrency, formatDateTime } from '../../lib/format'

export default function RefundsPage() {
  useDocumentTitle('Refund')
  const [status, setStatus] = useState('')
  const list = useList('/admin/refunds', { per_page: 12, ...(status ? { status } : {}) })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [approving, setApproving] = useState(null)
  const [processing, setProcessing] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')

  const changeStatus = (value) => {
    setStatus(value)
    list.resetParams({ per_page: 12, ...(value ? { status: value } : {}) })
  }

  const run = async (refund, action, extra) => {
    setBusy(`${action}-${refund.id}`)
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`/admin/refunds/${refund.id}/${action}`, extra)
      setMessage(data.message)
      setApproving(null)
      setProcessing(null)
      setRejecting(null)
      setReason('')
      list.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Tindakan refund gagal diproses.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengembalian dana"
        description="Tinjau permintaan refund dari pembatalan reservasi. Setujui, tolak dengan alasan, lalu tandai selesai setelah dana dikembalikan."
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="card p-4">
        <Select value={status} onChange={(event) => changeStatus(event.target.value)} aria-label="Filter status refund" className="sm:w-56">
          <option value="">Semua status</option>
          {Object.entries(REFUND_STATUS).map(([value, meta]) => (
            <option key={value} value={value}>
              {meta.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="card overflow-hidden">
        {list.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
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
          <EmptyState
            icon={Receipt}
            title="Tidak ada refund"
            description="Permintaan refund dibuat otomatis saat reservasi yang sudah dibayar dibatalkan."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Reservasi</th>
                  <th scope="col">Pengguna</th>
                  <th scope="col">Jumlah</th>
                  <th scope="col">Alasan</th>
                  <th scope="col">Diminta</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((refund) => (
                  <tr key={refund.id}>
                    <td>
                      <p className="font-semibold text-stone-900">{refund.booking_code || `#${refund.booking_id}`}</p>
                      <p className="text-xs text-stone-500">Refund #{refund.id}</p>
                    </td>
                    <td>
                      <p className="text-stone-800">{refund.user?.name || '-'}</p>
                      <p className="text-xs text-stone-500">{refund.user?.email || ''}</p>
                    </td>
                    <td className="font-bold text-stone-900">{formatCurrency(refund.amount)}</td>
                    <td className="max-w-[220px] text-xs text-stone-600">{refund.reason || '-'}</td>
                    <td className="text-xs text-stone-600">{formatDateTime(refund.created_at)}</td>
                    <td>
                      <StatusBadge
                        status={refund.status}
                        labels={Object.fromEntries(Object.entries(REFUND_STATUS).map(([key, meta]) => [key, meta.label]))}
                        tones={Object.fromEntries(Object.entries(REFUND_STATUS).map(([key, meta]) => [key, meta.tone]))}
                      />
                      {refund.processed_at && (
                        <p className="mt-1 text-[10px] text-stone-500">{formatDateTime(refund.processed_at)}</p>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="flex flex-wrap justify-end gap-1">
                        {refund.status === 'requested' && (
                          <>
                            <Button variant="ghost" className="btn-sm text-emerald-800 hover:bg-emerald-50" onClick={() => setApproving(refund)}>
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Setujui
                            </Button>
                            <Button variant="ghost" className="btn-sm text-rose-700 hover:bg-rose-50" onClick={() => setRejecting(refund)}>
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Tolak
                            </Button>
                          </>
                        )}
                        {refund.status === 'approved' && (
                          <Button variant="ghost" className="btn-sm text-brand-800 hover:bg-brand-50" onClick={() => setProcessing(refund)}>
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Tandai selesai
                          </Button>
                        )}
                        {['rejected', 'processed'].includes(refund.status) && (
                          <span className="text-xs text-stone-500">Tidak ada tindakan</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <ConfirmDialog
        open={Boolean(approving)}
        onClose={() => setApproving(null)}
        onConfirm={() => run(approving, 'approve')}
        loading={busy === `approve-${approving?.id}`}
        title="Setujui refund"
        description={
          approving
            ? `Refund ${formatCurrency(approving.amount)} untuk reservasi ${approving.booking_code || approving.booking_id} akan disetujui.`
            : ''
        }
        confirmLabel="Setujui refund"
      />

      <ConfirmDialog
        open={Boolean(processing)}
        onClose={() => setProcessing(null)}
        onConfirm={() => run(processing, 'process')}
        loading={busy === `process-${processing?.id}`}
        title="Tandai refund selesai"
        description="Konfirmasi ini menandai dana sudah dikembalikan ke pengguna dan menutup proses refund."
        confirmLabel="Tandai selesai"
      />

      <Modal
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title="Tolak refund"
        description="Alasan penolakan dicatat pada audit log dan dapat ditampilkan pada riwayat pengguna."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)} disabled={busy.startsWith('reject')}>
              Batal
            </Button>
            <Button
              variant="danger"
              loading={busy === `reject-${rejecting?.id}`}
              disabled={reason.trim().length < 5}
              onClick={() => run(rejecting, 'reject', { reason: reason.trim() })}
            >
              Tolak refund
            </Button>
          </>
        }
      >
        <Field label="Alasan penolakan" htmlFor="refund-reason" hint="Minimal 5 karakter.">
          <Textarea
            id="refund-reason"
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            required
          />
        </Field>
      </Modal>
    </div>
  )
}
