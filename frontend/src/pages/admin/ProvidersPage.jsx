import { useState } from 'react'
import { CheckCircle2, FileText, Search, ShieldCheck, XCircle } from 'lucide-react'
import {
  Alert,
  Button,
  ConfirmDialog,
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
import api, { apiErrorMessage } from '../../lib/api'
import { useDocumentTitle, useFetch, useList } from '../../lib/hooks'
import { DOCUMENT_TYPES, PROVIDER_STATUS, formatDateTime } from '../../lib/format'

export default function ProvidersPage() {
  useDocumentTitle('Verifikasi provider')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const list = useList('/admin/providers', { per_page: 10, ...(status ? { status } : {}) })
  const [selectedId, setSelectedId] = useState(null)
  const detail = useFetch(selectedId ? `/admin/providers/${selectedId}` : '', { enabled: Boolean(selectedId) })
  const documents = useFetch(selectedId ? `/admin/providers/${selectedId}/documents` : '', { enabled: Boolean(selectedId) })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [approveOpen, setApproveOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [reason, setReason] = useState('')

  const provider = detail.data?.data

  const apply = (event) => {
    event.preventDefault()
    list.resetParams({ per_page: 10, ...(status ? { status } : {}), ...(q.trim() ? { q: q.trim() } : {}) })
  }

  const close = () => {
    setSelectedId(null)
    setApproveOpen(false)
    setRejectOpen(false)
    setReason('')
    setError('')
  }

  const verify = async (action, rejectionReason) => {
    setBusy(action)
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`/admin/providers/${selectedId}/verify`, {
        action,
        ...(action === 'reject' ? { rejection_reason: rejectionReason } : {}),
      })
      setMessage(data.message)
      setApproveOpen(false)
      setRejectOpen(false)
      setReason('')
      list.reload()
      detail.reload()
      documents.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Verifikasi provider gagal diproses.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Verifikasi provider"
        description="Tinjau data usaha dan dokumen sebelum menyetujui provider. Provider terverifikasi dapat mengajukan lokasi parkir."
      />

      {message && <Alert variant="success">{message}</Alert>}

      <form onSubmit={apply} className="card p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Nama usaha, pemilik, atau telepon" aria-label="Cari provider" className="pl-10" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status provider" className="sm:w-56">
            <option value="">Semua status</option>
            {Object.entries(PROVIDER_STATUS).map(([value, meta]) => (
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
          <EmptyState icon={ShieldCheck} title="Tidak ada provider" description="Belum ada provider yang cocok dengan filter ini." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Usaha</th>
                  <th scope="col">Pemilik</th>
                  <th scope="col">Kota</th>
                  <th scope="col">Dokumen</th>
                  <th scope="col">Lokasi</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <p className="font-semibold text-stone-900">{item.business_name}</p>
                      <p className="text-xs text-stone-500">{item.phone}</p>
                    </td>
                    <td>
                      <p className="text-stone-800">{item.owner_name}</p>
                      <p className="text-xs text-stone-500">{item.user?.email}</p>
                    </td>
                    <td>{item.city || '-'}</td>
                    <td>{item.documents_count ?? 0}</td>
                    <td>{item.locations_count ?? 0}</td>
                    <td>
                      <StatusBadge
                        status={item.verification_status}
                        labels={Object.fromEntries(Object.entries(PROVIDER_STATUS).map(([key, meta]) => [key, meta.label]))}
                      />
                    </td>
                    <td className="text-right">
                      <Button variant="secondary" className="btn-sm" onClick={() => setSelectedId(item.id)}>
                        Tinjau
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
        onClose={close}
        title={provider?.business_name || 'Detail provider'}
        description={provider ? `${provider.owner_name}, ${provider.city || ''}` : 'Memuat data provider'}
        size="lg"
        footer={
          provider ? (
            <>
              <Button variant="secondary" onClick={close}>
                Tutup
              </Button>
              {provider.verification_status !== 'suspended' && (
                <>
                  <Button variant="ghost" className="text-rose-700 hover:bg-rose-50" onClick={() => setRejectOpen(true)}>
                    <XCircle className="h-4 w-4" aria-hidden="true" /> Tolak
                  </Button>
                  <Button onClick={() => setApproveOpen(true)} disabled={provider.verification_status === 'approved'}>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Setujui
                  </Button>
                </>
              )}
            </>
          ) : null
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        {detail.loading && !provider ? (
          <div className="h-48 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
        ) : provider ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={provider.verification_status}
                labels={Object.fromEntries(Object.entries(PROVIDER_STATUS).map(([key, meta]) => [key, meta.label]))}
              />
              <span className="text-xs text-stone-500">Terdaftar {formatDateTime(provider.created_at)}</span>
              {provider.verified_at && <span className="text-xs text-stone-500">Diverifikasi {formatDateTime(provider.verified_at)}</span>}
            </div>

            {provider.rejection_reason && (
              <Alert variant="error">Alasan penolakan sebelumnya: {provider.rejection_reason}</Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ['Nama usaha', provider.business_name],
                ['Nama pemilik', provider.owner_name],
                ['Alamat usaha', provider.business_address],
                ['Kota', provider.city],
                ['Provinsi', provider.province],
                ['Telepon', provider.phone],
                ['Email akun', provider.user?.email],
                ['Status akun', provider.user?.status],
                ['Bank', provider.bank?.name],
                ['Nomor rekening', provider.bank?.account_number],
                ['Pemilik rekening', provider.bank?.account_holder],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
                  <p className="mt-1 text-sm font-medium text-stone-800">{value || '-'}</p>
                </div>
              ))}
            </div>

            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <FileText className="h-4 w-4 text-brand-700" aria-hidden="true" /> Dokumen usaha
              </h3>
              {documents.loading ? (
                <div className="mt-2 h-16 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
              ) : (documents.data?.data || []).length === 0 ? (
                <p className="mt-2 rounded-xl bg-amber-50 px-3.5 py-3 text-xs text-amber-800 ring-1 ring-amber-200">
                  Provider belum mengunggah dokumen. Verifikasi sebaiknya ditunda sampai dokumen tersedia.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-200">
                  {documents.data.data.map((document) => (
                    <li key={document.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-stone-800">{document.original_name}</p>
                        <p className="text-xs text-stone-500">
                          {DOCUMENT_TYPES[document.type] || document.type} | {formatDateTime(document.created_at)}
                        </p>
                        {document.note && <p className="mt-1 text-xs text-stone-500">{document.note}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={document.status} labels={{ pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' }} />
                        {document.file_url && (
                          <a href={document.file_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                            Buka berkas
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="text-sm font-bold text-stone-900">Lokasi parkir</h3>
              {(provider.locations || []).length === 0 ? (
                <p className="mt-2 text-sm text-stone-600">Provider belum memiliki lokasi parkir.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {provider.locations.map((location) => (
                    <li key={location.id} className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-4 py-2.5 text-sm">
                      <span className="font-medium text-stone-800">{location.name}</span>
                      <span className="text-xs text-stone-500">{location.city}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <Alert variant="error">{detail.error || 'Data provider tidak ditemukan.'}</Alert>
        )}
      </Modal>

      <ConfirmDialog
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        onConfirm={() => verify('approve')}
        loading={busy === 'approve'}
        title="Setujui provider"
        description="Provider akan ditandai terverifikasi dan seluruh dokumen yang menunggu ikut disetujui. Keputusan dicatat pada audit log."
        confirmLabel="Setujui provider"
      />

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Tolak verifikasi provider"
        description="Alasan akan dikirim ke provider dan ditampilkan pada profil usaha mereka."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectOpen(false)} disabled={busy === 'reject'}>
              Batal
            </Button>
            <Button
              variant="danger"
              loading={busy === 'reject'}
              disabled={reason.trim().length < 5}
              onClick={() => verify('reject', reason.trim())}
            >
              Tolak provider
            </Button>
          </>
        }
      >
        <Field label="Alasan penolakan" htmlFor="provider-reject-reason" hint="Minimal 5 karakter, jelas dan dapat ditindaklanjuti.">
          <Textarea
            id="provider-reject-reason"
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={1000}
            required
          />
        </Field>
      </Modal>
    </div>
  )
}
