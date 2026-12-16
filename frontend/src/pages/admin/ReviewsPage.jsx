import { useState } from 'react'
import { Eye, EyeOff, Search, Star } from 'lucide-react'
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  StarRating,
  StatusBadge,
} from '../../components/ui'
import api, { apiErrorMessage } from '../../lib/api'
import { useDocumentTitle, useList } from '../../lib/hooks'
import { formatDateTime } from '../../lib/format'

export default function ReviewsPage() {
  useDocumentTitle('Moderasi ulasan')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [target, setTarget] = useState(null)
  const list = useList('/admin/reviews', { per_page: 12, ...(status ? { status } : {}) })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const apply = (event) => {
    event.preventDefault()
    list.resetParams({ per_page: 12, ...(status ? { status } : {}), ...(q.trim() ? { q: q.trim() } : {}) })
  }

  const moderate = async () => {
    if (!target) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`/admin/reviews/${target.review.id}/moderate`, {
        action: target.action,
      })
      setMessage(data.message)
      setTarget(null)
      list.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Moderasi ulasan gagal diproses.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Moderasi ulasan"
        description="Sembunyikan ulasan yang melanggar ketentuan atau tampilkan kembali ulasan yang sudah ditinjau."
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <form onSubmit={apply} className="card p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Nama lokasi atau pengguna" aria-label="Cari ulasan" className="pl-10" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status ulasan" className="sm:w-52">
            <option value="">Semua status</option>
            <option value="published">Tayang</option>
            <option value="hidden">Disembunyikan</option>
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
            <EmptyState icon={Star} title="Tidak ada ulasan" description="Belum ada ulasan yang cocok dengan filter ini." />
          </div>
        ) : (
          list.items.map((review) => (
            <article key={review.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900">{review.location?.name || 'Lokasi parkir'}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {review.user?.name || 'Pengguna'}
                    {review.booking_code ? `, reservasi ${review.booking_code}` : ''}
                    {`, ${formatDateTime(review.created_at)}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StarRating value={review.rating} label="Rating ulasan" />
                  <StatusBadge status={review.status} labels={{ published: 'Tayang', hidden: 'Disembunyikan' }} />
                </div>
              </div>
              {review.comment ? (
                <p className="mt-3 text-sm leading-relaxed text-stone-700">{review.comment}</p>
              ) : (
                <p className="mt-3 text-xs italic text-stone-500">Tanpa komentar.</p>
              )}
              <div className="mt-3">
                {review.status === 'published' ? (
                  <Button
                    variant="ghost"
                    className="btn-sm text-rose-700 hover:bg-rose-50"
                    onClick={() => setTarget({ review, action: 'hide' })}
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Sembunyikan
                  </Button>
                ) : (
                  <Button variant="ghost" className="btn-sm text-emerald-800 hover:bg-emerald-50" onClick={() => setTarget({ review, action: 'publish' })}>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Tayangkan
                  </Button>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        onConfirm={moderate}
        loading={busy}
        title={target?.action === 'hide' ? 'Sembunyikan ulasan' : 'Tayangkan ulasan'}
        description={
          target
            ? target.action === 'hide'
              ? 'Ulasan tidak akan tampil pada halaman publik lokasi. Tindakan dicatat pada audit log.'
              : 'Ulasan akan tampil kembali pada halaman publik lokasi.'
            : ''
        }
        confirmLabel={target?.action === 'hide' ? 'Sembunyikan' : 'Tayangkan'}
      />
    </div>
  )
}
