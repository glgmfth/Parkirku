import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { EmptyState, PageHeader, Pagination, SectionCard, StarRating, StatusBadge } from '../../components/ui'
import { useList } from '../../lib/hooks'
import { formatDateTime } from '../../lib/format'

export default function ReviewsPage() {
  const list = useList('/reviews', { per_page: 10 })

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ulasan saya"
        description="Ulasan yang Anda kirim setelah menyelesaikan parkir. Ulasan dapat disembunyikan admin jika melanggar ketentuan."
      />

      <SectionCard bodyClassName="p-0">
        {list.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : list.error ? (
          <div className="p-4">
            <p className="text-sm text-rose-700">{list.error}</p>
            <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={list.reload}>
              Coba lagi
            </button>
          </div>
        ) : list.items.length === 0 ? (
          <EmptyState
            icon={Star}
            title="Belum ada ulasan"
            description="Setelah reservasi selesai, buka detail reservasi dan berikan rating serta komentar untuk lokasi parkir."
            action={
              <Link to="/app/bookings?status=completed" className="btn btn-primary btn-sm">
                Lihat reservasi selesai
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-stone-100">
            {list.items.map((review) => (
              <li key={review.id} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900">{review.location?.name || 'Lokasi parkir'}</p>
                    <p className="text-xs text-stone-500">
                      {review.booking_code ? `Reservasi ${review.booking_code} · ` : ''}
                      {formatDateTime(review.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StarRating value={review.rating} label="Rating ulasan" />
                    <StatusBadge status={review.status} labels={{ published: 'Tayang', hidden: 'Disembunyikan' }} />
                  </div>
                </div>
                {review.comment && <p className="mt-2 text-sm leading-relaxed text-stone-700">{review.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <Pagination meta={list.meta} onPageChange={list.setPage} />
    </div>
  )
}
