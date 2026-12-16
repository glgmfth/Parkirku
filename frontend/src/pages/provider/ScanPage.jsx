import { PageHeader } from '../../components/ui'
import { ScanPanel } from '../../components/ScanPanel'
import { useDocumentTitle } from '../../lib/hooks'

export default function ScanPage() {
  useDocumentTitle('Validasi QR')

  return (
    <div className="space-y-5">
      <PageHeader
        title="Validasi QR reservasi"
        description="Masukkan token QR atau kode booking untuk memproses check-in dan check-out kendaraan di lokasi Anda."
      />
      <ScanPanel
        basePath="/provider/bookings"
        detailBasePath="/app/provider/bookings"
        title="Cari tiket pengguna"
        description="Token QR tercetak pada tiket digital pengguna."
      />
    </div>
  )
}
