import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CarFront,
  CheckCircle2,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Store,
  Wallet,
} from 'lucide-react'
import { Button, Input } from '../../components/ui'
import { LocationMap } from '../../components/maps'
import { LocationMedia } from '../../components/LocationMedia'
import { useFetch, useDocumentTitle } from '../../lib/hooks'
import { formatCurrency } from '../../lib/format'
import { useAuthStore } from '../../stores/authStore'

const steps = [
  { title: 'Cari dan bandingkan', desc: 'Filter lokasi berdasarkan kota, jenis kendaraan, tarif, dan jarak dari posisi Anda.' },
  { title: 'Pesan slot', desc: 'Pilih kendaraan, waktu mulai, dan durasi. Ketersediaan diperiksa saat reservasi dibuat.' },
  { title: 'Bayar lalu tunjukkan QR', desc: 'Selesaikan pembayaran digital, lalu petugas memvalidasi QR saat kendaraan masuk.' },
]

const proofPoints = [
  { icon: BadgeCheck, title: 'Penyedia terverifikasi', desc: 'Lokasi hanya tayang setelah provider dan tarifnya disetujui administrator.' },
  { icon: CalendarClock, title: 'Ketersediaan per rentang waktu', desc: 'Slot dihitung dari reservasi aktif pada waktu yang Anda pilih, bukan angka statis.' },
  { icon: QrCode, title: 'Check-in tervalidasi', desc: 'QR unik menghubungkan tiket, kendaraan, dan petugas di lokasi.' },
]

export default function LandingPage() {
  useDocumentTitle('Reservasi parkir digital')
  const navigate = useNavigate()
  const token = useAuthStore((s) => s.token)
  const [query, setQuery] = useState('')

  const locations = useFetch('/locations', { params: { per_page: 6 } })
  const items = locations.data?.data || []
  const total = locations.data?.meta?.total
  const featured = items[0]

  const submitSearch = (event) => {
    event.preventDefault()
    navigate(query.trim() ? `/parkir?q=${encodeURIComponent(query.trim())}` : '/parkir')
  }

  return (
    <div className="bg-white">
      <section className="relative overflow-hidden border-b border-stone-200">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-50 via-white to-stone-50" />
        <div className="absolute -right-24 top-10 h-72 w-72 rounded-full bg-brand-200/40 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-5 pb-16 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:pb-20 lg:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand-800 ring-1 ring-brand-200">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Reservasi parkir dengan ketersediaan yang benar-benar dihitung
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-stone-950 sm:text-5xl lg:text-[3.5rem]">
              Tahu slotnya
              <span className="block text-brand-700">sebelum berangkat.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600">
              ParkirKu menampilkan sisa slot per jenis kendaraan pada rentang waktu yang Anda pilih. Pesan, bayar, lalu
              masuk dengan QR tanpa mencari tempat parkir secara acak.
            </p>

            <form onSubmit={submitSearch} className="mt-7 flex max-w-xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-card ring-1 ring-stone-900/5 sm:flex-row">
              <div className="flex flex-1 items-center gap-2 px-3">
                <MapPin className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari kota atau nama lokasi parkir"
                  aria-label="Cari lokasi parkir"
                  className="border-0 px-0 py-2.5 ring-0 focus:ring-0"
                />
              </div>
              <Button type="submit" className="shrink-0">
                <Search className="h-4 w-4" aria-hidden="true" /> Cari parkir
              </Button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-stone-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand-700" aria-hidden="true" /> Tanpa biaya pendaftaran
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand-700" aria-hidden="true" /> Pembayaran digital
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand-700" aria-hidden="true" /> QR check-in
              </span>
              {total != null && (
                <span className="font-semibold text-stone-800">{total} lokasi tayang saat ini</span>
              )}
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-3 rounded-3xl bg-brand-100/60 blur-xl" aria-hidden="true" />
            <div className="card relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-stone-100 bg-stone-950 px-5 py-3 text-white">
                <p className="text-xs font-bold uppercase tracking-widest text-brand-300">Papan ketersediaan</p>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-stone-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  Data langsung API
                </span>
              </div>

              {locations.loading ? (
                <div className="space-y-3 p-5">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="h-20 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
                  ))}
                </div>
              ) : !featured ? (
                <div className="p-8 text-center">
                  <MapPin className="mx-auto h-8 w-8 text-stone-300" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold text-stone-900">Belum ada lokasi tayang</p>
                  <p className="mt-1 text-sm text-stone-600">Lokasi akan muncul setelah provider terverifikasi dan tarif disetujui.</p>
                  <Link to="/register/provider" className="btn btn-secondary btn-sm mt-4">
                    Daftar sebagai provider
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {items.slice(0, 3).map((location) => (
                    <Link
                      key={location.id}
                      to={`/parkir/${location.slug}`}
                      className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-stone-50"
                    >
                      <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-stone-100">
                        <LocationMedia location={location} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-stone-900">{location.name}</p>
                        <p className="truncate text-xs text-stone-600">{location.city}</p>
                        <p className="mt-0.5 text-xs font-semibold text-stone-800">
                          {location.min_price != null ? `Mulai ${formatCurrency(location.min_price)}` : 'Tarif menyusul'}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={location.available_now > 0 ? 'text-xl font-extrabold text-brand-800' : 'text-xl font-extrabold text-rose-700'}>
                          {location.available_now ?? '-'}
                        </p>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">slot</p>
                      </div>
                    </Link>
                  ))}
                  <div className="flex items-center justify-between gap-3 bg-stone-50 px-5 py-3">
                    <p className="text-xs text-stone-600">Ketersediaan dihitung untuk waktu kunjungan Anda.</p>
                    <Link to="/parkir" className="text-xs font-bold text-brand-800 hover:underline">
                      Lihat semua
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {featured && (
              <div className="absolute -bottom-5 left-4 hidden rounded-xl bg-white px-4 py-3 shadow-card ring-1 ring-stone-900/10 sm:block">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                  <CarFront className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  {featured.available_now ?? 0} slot tersedia di {featured.city}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-16">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Lokasi tayang</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
              Parkir yang bisa Anda pesan sekarang
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Setiap lokasi di bawah sudah melewati verifikasi provider dan moderasi tarif. Angka slot mengikuti reservasi
              aktif pada jam ini.
            </p>
          </div>
          <Link to="/parkir" className="btn btn-secondary">
            Jelajahi semua lokasi <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {locations.loading ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="card h-72 animate-pulse bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-stone-300 p-10 text-center">
            <Store className="mx-auto h-9 w-9 text-stone-300" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-stone-900">Belum ada lokasi tayang</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">
              Jika Anda mengelola parkir, daftarkan usaha dan ajukan lokasi. Jika Anda pengendara, cek kembali setelah
              provider di kota Anda bergabung.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((location) => (
                <Link
                  key={location.id}
                  to={`/parkir/${location.slug}`}
                  className="card group overflow-hidden transition hover:shadow-lg"
                >
                  <div className="relative h-40 bg-stone-100">
                    <LocationMedia location={location} />
                    <span className="absolute left-3 top-3 badge bg-white/95 text-stone-800 shadow-sm">
                      <MapPin className="h-3 w-3" aria-hidden="true" /> {location.city}
                    </span>
                    {location.available_now != null && (
                      <span
                        className={
                          location.available_now > 0
                            ? 'absolute bottom-3 right-3 badge bg-emerald-700 text-white'
                            : 'absolute bottom-3 right-3 badge bg-rose-700 text-white'
                        }
                      >
                        {location.available_now > 0 ? `${location.available_now} slot` : 'Penuh'}
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="text-sm font-bold text-stone-900 group-hover:text-brand-800">{location.name}</p>
                    <p className="mt-1 line-clamp-1 text-xs text-stone-600">{location.address}</p>
                    <div className="mt-3 flex items-end justify-between gap-2">
                      <p className="text-sm font-extrabold text-stone-900">
                        {location.min_price != null ? formatCurrency(location.min_price) : 'Tarif menyusul'}
                      </p>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-800">
                        Detail <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <div className="mt-6">
              <LocationMap locations={items} height={300} />
            </div>
          </>
        )}
      </section>

      <section className="border-y border-stone-200 bg-stone-50">
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-16">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Cara kerja</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
                Tiga langkah, tanpa menebak-nebak
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-stone-600">
                Prosesnya dapat diselesaikan sebelum berangkat. Jika rencana berubah, pembatalan dan refund mengikuti
                status reservasi yang ditampilkan di dashboard.
              </p>
              <div className="mt-6 space-y-3">
                {proofPoints.map(({ icon: Icon, title, desc }) => (
                  <div key={title} className="flex gap-3 rounded-xl bg-white p-4 ring-1 ring-stone-200">
                    <Icon className="h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-bold text-stone-900">{title}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-stone-600">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4">
              {steps.map((step, index) => (
                <div key={step.title} className="card flex items-start gap-4 p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-950 text-sm font-extrabold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-stone-900">{step.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-stone-600">{step.desc}</p>
                  </div>
                </div>
              ))}
              <div className="rounded-2xl bg-brand-900 p-5 text-white">
                <p className="text-sm font-bold">Mulai dari pencarian lokasi</p>
                <p className="mt-1 text-sm leading-relaxed text-brand-100">
                  Bandingkan tarif dan sisa slot, lalu buat reservasi dengan akun pengguna.
                </p>
                <Link to={token ? '/app/search' : '/register'} className="btn mt-4 bg-white text-brand-900 hover:bg-brand-50">
                  {token ? 'Buka pencarian' : 'Buat akun pengguna'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="provider" className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-16">
        <div className="relative overflow-hidden rounded-3xl bg-stone-950 px-6 py-10 text-white sm:px-10 lg:px-12">
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" aria-hidden="true" />
          <div className="relative grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-200">
                <Store className="h-3.5 w-3.5" aria-hidden="true" /> Untuk penyedia parkir
              </p>
              <h2 className="mt-4 max-w-2xl text-2xl font-extrabold tracking-tight sm:text-3xl">
                Kelola kapasitas, tarif, dan pendapatan dari satu dashboard.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-300">
                Daftarkan usaha, unggah dokumen, atur tarif per jenis kendaraan, lalu validasi kedatangan pengendara dengan
                QR. Komisi platform dihitung otomatis dari setiap pembayaran lunas.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/register/provider" className="btn bg-white text-stone-950 hover:bg-stone-100">
                  Daftar sebagai provider <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link to="/login" className="btn bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20">
                  Sudah punya akun
                </Link>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {[
                { icon: BadgeCheck, text: 'Verifikasi dokumen usaha oleh admin' },
                { icon: Wallet, text: 'Pendapatan dan komisi tercatat per transaksi' },
                { icon: CalendarClock, text: 'Reservasi masuk dengan status yang jelas' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <Icon className="h-5 w-5 shrink-0 text-brand-300" aria-hidden="true" />
                  <span className="text-sm font-medium text-stone-100">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
