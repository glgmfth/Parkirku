import { useState } from 'react'
import { FileText, Plus, Trash2 } from 'lucide-react'
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  SectionCard,
  Select,
  StatusBadge,
  Textarea,
} from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useDocumentTitle, useFetch } from '../../lib/hooks'
import { DOCUMENT_TYPES, formatDateTime } from '../../lib/format'

export default function DocumentsPage() {
  useDocumentTitle('Dokumen usaha')
  const documents = useFetch('/provider/documents')
  const [open, setOpen] = useState(false)
  const [type, setType] = useState('identity')
  const [note, setNote] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const items = documents.data?.data || []

  const submit = async (event) => {
    event.preventDefault()
    if (!file) {
      setError('Pilih berkas dokumen terlebih dahulu.')
      return
    }
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const formData = new FormData()
      formData.append('type', type)
      formData.append('file', file)
      if (note.trim()) formData.append('note', note.trim())
      const { data } = await api.post('/provider/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setMessage(data.message)
      setOpen(false)
      setFile(null)
      setNote('')
      documents.reload()
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Dokumen gagal diunggah.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.delete(`/provider/documents/${deleting.id}`)
      setMessage(data.message)
      setDeleting(null)
      documents.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Dokumen gagal dihapus.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dokumen usaha"
        description="Unggah identitas pemilik, izin usaha, atau dokumen pajak untuk verifikasi provider."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Unggah dokumen
          </Button>
        }
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <SectionCard bodyClassName="p-0">
        {documents.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : documents.error ? (
          <div className="p-4">
            <Alert variant="error">{documents.error}</Alert>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Belum ada dokumen"
            description="Verifikasi memerlukan minimal satu dokumen. Format yang diterima: JPG, PNG, atau PDF maksimal 5 MB."
            action={<Button onClick={() => setOpen(true)}>Unggah dokumen</Button>}
          />
        ) : (
          <ul className="divide-y divide-stone-100">
            {items.map((document) => (
              <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-stone-900">{document.original_name}</p>
                    <p className="text-xs text-stone-600">
                      {DOCUMENT_TYPES[document.type] || document.type} · diunggah {formatDateTime(document.created_at)}
                    </p>
                    {document.note && <p className="mt-1 text-xs text-stone-500">{document.note}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    status={document.status}
                    labels={{ pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' }}
                  />
                  <a href={document.file_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                    Buka
                  </a>
                  <Button
                    variant="ghost"
                    className="btn-sm text-rose-700 hover:bg-rose-50"
                    onClick={() => setDeleting(document)}
                    aria-label={`Hapus ${document.original_name}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <div className="rounded-xl bg-stone-100 p-4 text-xs leading-relaxed text-stone-600">
        Dokumen disimpan pada penyimpanan publik aplikasi. Jangan mengunggah berkas yang memuat data sensitif di luar
        keperluan verifikasi usaha.
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Unggah dokumen"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" form="document-form" loading={saving}>
              Unggah
            </Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <form id="document-form" onSubmit={submit} className="space-y-4">
          <Field label="Jenis dokumen" htmlFor="document-type" error={fieldErrors.type}>
            <Select id="document-type" value={type} onChange={(event) => setType(event.target.value)}>
              {Object.entries(DOCUMENT_TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Berkas" htmlFor="document-file" error={fieldErrors.file} hint="JPG, PNG, atau PDF maksimal 5 MB.">
            <Input
              id="document-file"
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              required
            />
          </Field>
          <Field label="Catatan (opsional)" htmlFor="document-note" error={fieldErrors.note}>
            <Textarea id="document-note" rows={3} value={note} onChange={(event) => setNote(event.target.value)} maxLength={255} />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        title="Hapus dokumen"
        description={deleting ? `${deleting.original_name} akan dihapus permanen.` : ''}
        confirmLabel="Hapus dokumen"
      />
    </div>
  )
}
