import { useState } from 'react'
import { MessageSquare } from 'lucide-react'
import { Button, EmptyState, Modal, PageHeader, Pagination, Select, StatusBadge } from '../../components/ui'
import { useDocumentTitle, useList } from '../../lib/hooks'
import { COMPLAINT_STATUS, formatDateTime } from '../../lib/format'

export default function ComplaintsPage() {
  useDocumentTitle('Komplain lokasi')
  const [status, setStatus] = useState('')
  const [selected, setSelected] = useState(null)
  const list = useList('/provider/complaints', { per_page: 10, ...(status ? { status } : {}) })

  const changeStatus = (value) => {
    setStatus(value)
    list.resetParams({ per_page: 10, ...(value ? { status: value } : {}) })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Komplain lokasi"
        description="Komplain pengguna yang terkait reservasi di lokasi Anda. Tanggapan resmi dikirim oleh admin."
      />

      <div className="card p-4">
        <Select value={status} onChange={(event) => changeStatus(event.target.value)} aria-label="Filter status komplain" className="sm:w-56">
          <option value="">Semua status</option>
          {Object.entries(COMPLAINT_STATUS).map(([value, meta]) => (
            <option key={value} value={value}>
              {meta.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-3">
        {list.loading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card h-32 animate-pulse bg-stone-100" aria-hidden="true" />
          ))
        ) : list.error ? (
          <div className="card p-4">
            <p className="text-sm text-rose-700">{list.error}</p>
            <Button variant="secondary" className="mt-3" onClick={list.reload}>
              Coba lagi
            </Button>
          </div>
        ) : list.items.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={MessageSquare}
              title="Tidak ada komplain"
              description="Komplain dari pengguna terkait lokasi Anda akan tampil di halaman ini."
            />
          </div>
        ) : (
          list.items.map((complaint) => (
            <article key={complaint.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900">{complaint.subject}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {complaint.booking?.booking_code ? `Reservasi ${complaint.booking.booking_code}, ` : ''}
                    {complaint.user?.name || 'Pengguna'}, {formatDateTime(complaint.created_at)}
                  </p>
                </div>
                <StatusBadge
                  status={complaint.status}
                  labels={Object.fromEntries(Object.entries(COMPLAINT_STATUS).map(([key, meta]) => [key, meta.label]))}
                  tones={Object.fromEntries(Object.entries(COMPLAINT_STATUS).map(([key, meta]) => [key, meta.tone]))}
                />
              </div>
              <div className="px-5 py-4">
                <p className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-stone-700">{complaint.message}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button variant="secondary" className="btn-sm" onClick={() => setSelected(complaint)}>
                    Lihat detail
                  </Button>
                  {complaint.response && <span className="text-xs font-medium text-emerald-800">Sudah ditanggapi admin</span>}
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.subject || 'Detail komplain'}
        description={
          selected
            ? `${selected.booking?.booking_code ? `Reservasi ${selected.booking.booking_code}, ` : ''}${selected.user?.name || 'Pengguna'}`
            : ''
        }
        footer={
          <Button variant="secondary" onClick={() => setSelected(null)}>
            Tutup
          </Button>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={selected.status}
                labels={Object.fromEntries(Object.entries(COMPLAINT_STATUS).map(([key, meta]) => [key, meta.label]))}
                tones={Object.fromEntries(Object.entries(COMPLAINT_STATUS).map(([key, meta]) => [key, meta.tone]))}
              />
              <span className="text-xs text-stone-500">{formatDateTime(selected.created_at)}</span>
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-stone-700">{selected.message}</p>
            {selected.response ? (
              <div className="rounded-xl bg-stone-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Tanggapan admin</p>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-stone-700">{selected.response}</p>
                <p className="mt-2 text-xs text-stone-500">{formatDateTime(selected.responded_at)}</p>
              </div>
            ) : (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800 ring-1 ring-amber-200">
                Menunggu tanggapan admin. Anda dapat memantau statusnya di halaman ini.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
