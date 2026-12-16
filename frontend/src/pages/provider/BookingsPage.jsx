import { BookingsOps } from '../../components/BookingsOps'
import { useDocumentTitle, useFetch } from '../../lib/hooks'

export default function BookingsPage() {
  useDocumentTitle('Reservasi masuk')
  const locations = useFetch('/provider/locations', { params: { per_page: 50 } })

  return (
    <BookingsOps
      basePath="/provider/bookings"
      detailBasePath="/app/provider/bookings"
      title="Reservasi masuk"
      description="Reservasi pada seluruh lokasi milik usaha Anda. Saring berdasarkan status, tanggal mulai, atau lokasi."
      locations={locations.data?.data || []}
    />
  )
}
