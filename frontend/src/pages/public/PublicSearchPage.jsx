import { Search } from 'lucide-react'
import { PageHeader } from '../../components/ui'
import { LocationSearch } from '../../components/LocationSearch'
import { useDocumentTitle } from '../../lib/hooks'

export default function PublicSearchPage() {
  useDocumentTitle('Cari parkir')

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-8 lg:py-10">
      <PageHeader
        eyebrow="Pencarian publik"
        title="Cari parkir di sekitar Anda"
        description="Bandingkan lokasi terverifikasi berdasarkan kota, jenis kendaraan, tarif, dan jarak. Ketersediaan mengikuti rentang waktu yang dipilih saat reservasi."
      />
      <div className="mt-6">
        <LocationSearch detailBasePath="/parkir" />
      </div>
      <div className="mt-10 flex items-start gap-2 rounded-xl bg-stone-100 p-4 text-xs leading-relaxed text-stone-600">
        <Search className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
        Data lokasi berasal dari penyedia yang telah disetujui administrator. Tarif yang tampil adalah tarif dasar; total
        akhir dihitung dari durasi parkir dan ditampilkan sebelum pembayaran.
      </div>
    </div>
  )
}
