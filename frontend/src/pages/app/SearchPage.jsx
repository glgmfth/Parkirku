import { Search } from 'lucide-react'
import { PageHeader } from '../../components/ui'
import { LocationSearch } from '../../components/LocationSearch'
import { useDocumentTitle } from '../../lib/hooks'

export default function SearchPage() {
  useDocumentTitle('Cari parkir')

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cari parkir"
        description="Bandingkan lokasi terverifikasi, cek sisa slot pada rentang waktu kunjungan, lalu buat reservasi."
      />
      <LocationSearch detailBasePath="/app/search" />
      <div className="flex items-start gap-2 rounded-xl bg-stone-100 p-4 text-xs leading-relaxed text-stone-600">
        <Search className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
        Ketersediaan dihitung dari kapasitas tarif dan reservasi aktif yang tumpang tindih dengan waktu kunjungan Anda.
        Angka dapat berubah sebelum pembayaran selesai.
      </div>
    </div>
  )
}
