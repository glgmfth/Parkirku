import { useState } from 'react'
import { Star } from 'lucide-react'
import { EmptyState, PageHeader, Pagination, Select, StarRating, StatusBadge } from '../../components/ui'
import { useDocumentTitle, useList } from '../../lib/hooks'
import { formatDateTime } from '../../lib/format'

export default function ReviewsPage() {
  useDocumentTitle('Ulasan lokasi')
  const [status, setStatus] = useState('')
  const [rating, setRating] = useState('')
  const list = useList('/provider/reviews', {
    per_page: 10,
    ...(status ? { status } : {}),
    ...(rating ? { rating } : {}),
  })

  const change = (key, value) => {
    const next = { per_page: 10, ...(status ? { status } : {}), ...(rating ? { rating } : {}) }
    if (key === 'status') {
      setStatus(value)
      if (value) next.status = value
      else delete next.status
    } else {
      setRating(value)
      if (value) next.rating = value
      else delete next.rating
    }
    list.resetParams(next)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ulasan lokasi"
        description="Ulasan pengguna pada seluruh lokasi Anda. Ulasan yang melanggar ketentuan dapat disembunyikan admin."
      />

      <div className="card flex flex-col gap-2 p-4 sm:flex-row">
        <Select value={status} onChange={(event) => change('status', event.target.value)} aria-label="Filter status ulasan" className="sm:w-56">
          <option value="">Semua status</option>
          <option value="published">Tayang</option>
          <option value="hidden">Disembunyikan</option>
        </Select>
        <Select value={rating} onChange={(event) => change('rating', event.target.value)} aria-label="Filter rating" className="sm:w-44">
          <option value="">Semua rating</option>
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>
              {value} bintang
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
            <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={list.reload}>
              Coba lagi
            </button>
          </div>
        ) : list.items.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={Star}
              title="Belum ada ulasan"
              description="Ulasan akan muncul setelah pengguna menyelesaikan parkir dan mengirim penilaian."
            />
          </div>
        ) : (
          list.items.map((review) => (
            <article key={review.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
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
                <p className="mt-3 text-xs italic text-stone-500">Pengguna tidak menuliskan komentar.</p>
              )}
            </article>
          ))
        )}
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />
    </div>
  )
}
