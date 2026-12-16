import { Link, Outlet } from 'react-router-dom'
import { ArrowLeft, MapPin, ShieldCheck, Wallet } from 'lucide-react'
import { Logo } from '../components/ui'

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen bg-white">
      <aside className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-stone-950 p-10 text-white lg:flex xl:p-14">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-brand-600/15 blur-3xl" />
        <div className="relative">
          <Link to="/">
            <Logo light />
          </Link>
        </div>

        <div className="relative max-w-md">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-200 ring-1 ring-white/10">
            <ShieldCheck className="h-3.5 w-3.5" /> Reservasi aman & terverifikasi
          </p>
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight xl:text-4xl">
            Parkir tanpa muter-muter.
            <span className="text-brand-400"> Pesan sebelum tiba.</span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-stone-300">
            Cari lokasi, cek ketersediaan real-time, bayar digital, dan kelola parkir Anda dalam satu platform.
          </p>

          <div className="mt-10 grid gap-4">
            {[
              { icon: MapPin, title: 'Temukan lokasi terdekat', desc: 'Filter berdasarkan jarak, tarif, dan ketersediaan.' },
              { icon: Wallet, title: 'Bayar dengan QRIS', desc: 'Pembayaran digital tercatat rapi dan transparan.' },
              { icon: ShieldCheck, title: 'Bukti parkir digital', desc: 'Kode booking dan QR unik untuk setiap reservasi.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/10">
                  <Icon className="h-5 w-5 text-brand-300" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-xs leading-relaxed text-stone-400">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-stone-500">© {new Date().getFullYear()} ParkirKu. Smart Parking Platform.</p>
      </aside>

      <main className="flex w-full flex-col lg:w-[54%]">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:justify-end">
          <div className="lg:hidden">
            <Link to="/">
              <Logo />
            </Link>
          </div>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-stone-800">
            <ArrowLeft className="h-4 w-4" /> Kembali ke beranda
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-2 sm:px-8">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}
