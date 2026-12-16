import { useState } from 'react'
import { MessageSquare, Search } from 'lucide-react'
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
  Textarea,
} from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useDocumentTitle, useList } from '../../lib/hooks'
import { COMPLAINT_STATUS, formatDateTime } from '../../lib/format'

export default function ComplaintsPage() {
  useDocumentTitle('Komplain platform')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const list = useList('/admin/complaints', { per_page: 12, ...(status ? { status } : {}) })
  const [selected, setSelected] = useState(null)
  const [response, setResponse] = useState('')
  const [nextStatus, setNextStatus] = useState('resolved')
  const [fieldErrors, setFieldErrors] = useState({})
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const apply = (event) => {
    event.preventDefault()
    list.resetParams({ per_page: 12, ...(status ? { status } : {}), ...(q.trim() ? { q: q.trim() } : {}) })
  }

  const open = (complaint) => {
    setSelected(complaint)
    setResponse(complaint.response || '')
    setNextStatus(complaint.status === 'resolved' || complaint.status === 'rejected' ? complaint.status : 'resolved')
    setFieldErrors({})
    setError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const { data } = await api.post(`/admin/complaints/${selected.id}/respond`, {
        response: response.trim(),
        status: nextStatus,
      })
      setMessage(data.message)
      setSelected(null)
      list.reload()
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Tanggapan komplain gagal dikirim.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Komplain pengguna"
        description="Tanggapi komplain terkait reservasi, pembayaran, atau layanan lokasi. Pengguna menerima notifikasi setelah tanggapan dikirim."
      />

      {message && <Alert variant="success">{message}</Alert>}

      <form onSubmit={apply} className="card p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Subjek atau nama pengguna" aria-label="Cari komplain" className="pl-10" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status komplain" className="sm:w-52">
            <option value="">Semua status</option>
            {Object.entries(COMPLAINT_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            Terapkan
          </Button>
        </div>
      </form>

      <div className="space-y-3">
        {list.loading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card h-32 animate-pulse bg-stone-100" aria-hidden="true" />
          ))
        ) : list.error ? (
          <div className="card p-4">
            <Alert variant="error">{list.error}</Alert>
            <Button variant="secondary" className="mt-3" onClick={list.reload}>
              Coba lagi
            </Button>
          </div>
        ) : list.items.length === 0 ? (
          <div className="card">
            <EmptyState icon={MessageSquare} title="Tidak ada komplain" description="Belum ada komplain yang cocok dengan filter ini." />
          </div>
        ) : (
          list.items.map((complaint) => (
            <article key={complaint.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900">{complaint.subject}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {complaint.user?.name || 'Pengguna'}
                    {complaint.booking?.booking_code ? `, reservasi ${complaint.booking.booking_code}` : ''}
                    {`, ${formatDateTime(complaint.created_at)}`}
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
                {complaint.response && (
                  <div className="mt-3 rounded-xl bg-stone-50 p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Tanggapan terakhir</p>
                    <p className="mt-1 line-clamp-2 text-sm text-stone-700">{complaint.response}</p>
                  </div>
                )}
                <Button
                  variant="secondary"
                  className="btn-sm mt-3"
                  onClick={() => open(complaint)}
                  disabled={complaint.status === 'resolved'}
                >
                  {complaint.status === 'resolved' ? 'Sudah diselesaikan' : 'Tanggapi'}
                </Button>
              </div>
            </article>
          ))
        )}
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.subject || 'Tanggapi komplain'}
        description={
          selected
            ? `${selected.user?.name || 'Pengguna'}${selected.user?.email ? `, ${selected.user.email}` : ''}${
                selected.booking?.booking_code ? `, reservasi ${selected.booking.booking_code}` : ''
              }`
            : ''
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelected(null)} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" form="complaint-response-form" loading={saving}>
              Kirim tanggapan
            </Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        {selected && (
          <div className="space-y-4">
            <p className="whitespace-pre-line rounded-xl bg-stone-50 p-4 text-sm leading-relaxed text-stone-700">
              {selected.message}
            </p>
            <form id="complaint-response-form" onSubmit={submit} className="space-y-4">
              <Field label="Tanggapan" htmlFor="complaint-response" error={fieldErrors.response}>
                <Textarea
                  id="complaint-response"
                  rows={5}
                  value={response}
                  onChange={(event) => setResponse(event.target.value)}
                  invalid={Boolean(fieldErrors.response)}
                  required
                  maxLength={2000}
                  placeholder="Jelaskan tindakan yang sudah atau akan dilakukan"
                />
              </Field>
              <Field label="Status setelah tanggapan" htmlFor="complaint-status" error={fieldErrors.status}>
                <Select id="complaint-status" value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}>
                  <option value="in_progress">Diproses</option>
                  <option value="resolved">Selesai</option>
                  <option value="rejected">Ditolak</option>
                </Select>
              </Field>
            </form>
          </div>
        )}
      </Modal>
    </div>
  )
}
