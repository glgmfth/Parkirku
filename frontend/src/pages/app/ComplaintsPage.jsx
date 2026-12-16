import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MessageSquare, Plus } from 'lucide-react'
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  StatusBadge,
  Textarea,
} from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useFetch, useList } from '../../lib/hooks'
import { COMPLAINT_STATUS, formatDateTime } from '../../lib/format'

const emptyForm = { subject: '', message: '', booking_id: '' }

export default function ComplaintsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const list = useList('/complaints', { per_page: 10 })
  const bookings = useFetch('/bookings', { params: { per_page: 50 } })
  const preselected = searchParams.get('booking')

  useEffect(() => {
    if (preselected) {
      setForm((current) => ({ ...current, booking_id: preselected }))
      setOpen(true)
    }
  }, [preselected])

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const { data } = await api.post('/complaints', {
        subject: form.subject.trim(),
        message: form.message.trim(),
        booking_id: form.booking_id ? Number(form.booking_id) : undefined,
      })
      setMessage(data.message)
      setOpen(false)
      setForm(emptyForm)
      setSearchParams({})
      list.reload()
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Komplain gagal dikirim.'))
    } finally {
      setSaving(false)
    }
  }

  const close = () => {
    setOpen(false)
    setError('')
    if (preselected) setSearchParams({})
  }

  const bookingOptions = bookings.data?.data || []

  return (
    <div className="space-y-5">
      <PageHeader
        title="Komplain"
        description="Sampaikan kendala reservasi, pembayaran, atau layanan lokasi. Tim admin akan menanggapi melalui halaman ini."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Ajukan komplain
          </Button>
        }
      />

      {message && <Alert variant="success">{message}</Alert>}

      <div className="space-y-3">
        {list.loading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card h-36 animate-pulse bg-stone-100" aria-hidden="true" />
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
            <EmptyState
              icon={MessageSquare}
              title="Belum ada komplain"
              description="Jika ada masalah dengan reservasi atau layanan lokasi, ajukan komplain agar ditindaklanjuti admin."
              action={<Button onClick={() => setOpen(true)}>Ajukan komplain</Button>}
            />
          </div>
        ) : (
          list.items.map((complaint) => (
            <article key={complaint.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900">{complaint.subject}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {complaint.booking?.booking_code ? `Reservasi ${complaint.booking.booking_code} · ` : ''}
                    {formatDateTime(complaint.created_at)}
                  </p>
                </div>
                <StatusBadge
                  status={complaint.status}
                  labels={Object.fromEntries(Object.entries(COMPLAINT_STATUS).map(([key, meta]) => [key, meta.label]))}
                  tones={Object.fromEntries(Object.entries(COMPLAINT_STATUS).map(([key, meta]) => [key, meta.tone]))}
                />
              </div>
              <div className="px-5 py-4">
                <p className="whitespace-pre-line text-sm leading-relaxed text-stone-700">{complaint.message}</p>
                {complaint.response ? (
                  <div className="mt-4 rounded-xl bg-stone-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Tanggapan admin</p>
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-stone-700">{complaint.response}</p>
                    <p className="mt-2 text-xs text-stone-500">{formatDateTime(complaint.responded_at)}</p>
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800 ring-1 ring-amber-200">
                    Komplain sedang menunggu tanggapan admin.
                  </p>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <Modal
        open={open}
        onClose={close}
        title="Ajukan komplain"
        description="Sertakan informasi yang cukup agar admin dapat menindaklanjuti."
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" form="complaint-form" loading={saving}>
              Kirim komplain
            </Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <form id="complaint-form" onSubmit={submit} className="space-y-4">
          <Field label="Kaitkan reservasi (opsional)" htmlFor="complaint-booking" error={fieldErrors.booking_id}>
            <select
              id="complaint-booking"
              className="field-input pr-8"
              value={form.booking_id}
              onChange={(event) => setForm({ ...form, booking_id: event.target.value })}
            >
              <option value="">Tidak terkait reservasi</option>
              {bookingOptions.map((booking) => (
                <option key={booking.id} value={booking.id}>
                  {booking.booking_code} - {booking.location?.name || 'Lokasi'}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subjek" htmlFor="complaint-subject" error={fieldErrors.subject}>
            <Input
              id="complaint-subject"
              value={form.subject}
              onChange={(event) => setForm({ ...form, subject: event.target.value })}
              maxLength={150}
              invalid={Boolean(fieldErrors.subject)}
              required
              placeholder="Contoh: QR tidak dapat divalidasi"
            />
          </Field>
          <Field label="Uraian" htmlFor="complaint-message" error={fieldErrors.message}>
            <Textarea
              id="complaint-message"
              rows={5}
              value={form.message}
              onChange={(event) => setForm({ ...form, message: event.target.value })}
              maxLength={2000}
              invalid={Boolean(fieldErrors.message)}
              required
              placeholder="Jelaskan kejadian, waktu, dan lokasi bila relevan"
            />
          </Field>
        </form>
      </Modal>
    </div>
  )
}
