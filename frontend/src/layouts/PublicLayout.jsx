import { Link, Outlet } from 'react-router-dom'
import { ArrowRight, Search } from 'lucide-react'
import { Logo } from '../components/ui'
import { useAuthStore } from '../stores/authStore'

export default function PublicLayout() {
  const token = useAuthStore((s) => s.token)

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 lg:px-8">
          <Link to="/" aria-label="Beranda ParkirKu">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-stone-600 md:flex" aria-label="Navigasi utama">
            <Link to="/parkir" className="inline-flex items-center gap-1.5 hover:text-brand-800">
              <Search className="h-4 w-4" aria-hidden="true" /> Cari parkir
            </Link>
            <Link to="/#cara-kerja" className="hover:text-brand-800">Cara kerja</Link>
            <Link to="/#provider" className="hover:text-brand-800">Untuk provider</Link>
          </nav>

          <div className="flex items-center gap-2">
            {token ? (
              <Link to="/app" className="btn btn-primary btn-sm">
                Buka dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">
                  Masuk
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Daftar gratis
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="border-t border-stone-200 bg-stone-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-start sm:justify-between lg:px-8">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-3 text-sm leading-relaxed text-stone-600">
              Platform reservasi parkir untuk pengendara, pengelola parkir, dan administrator. Cari slot, bayar digital,
              dan validasi kendaraan dengan QR.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 text-sm">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">Pengendara</p>
              <ul className="mt-2 space-y-1.5 text-stone-600">
                <li><Link to="/parkir" className="hover:text-brand-800">Cari lokasi</Link></li>
                <li><Link to="/register" className="hover:text-brand-800">Buat akun</Link></li>
                <li><Link to="/login" className="hover:text-brand-800">Masuk</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">Pengelola</p>
              <ul className="mt-2 space-y-1.5 text-stone-600">
                <li><Link to="/register/provider" className="hover:text-brand-800">Daftar provider</Link></li>
                <li><Link to="/login" className="hover:text-brand-800">Masuk dashboard</Link></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="border-t border-stone-200">
          <p className="mx-auto max-w-7xl px-5 py-4 text-xs text-stone-500 lg:px-8">
            © {new Date().getFullYear()} ParkirKu. Seluruh data lokasi pada situs ini berasal dari penyedia yang telah
            terverifikasi.
          </p>
        </div>
      </footer>
    </div>
  )
}
