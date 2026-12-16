import { Link } from 'react-router-dom'
import { Logo } from '../components/ui'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-5 text-center">
      <Logo />
      <p className="mt-8 text-6xl font-extrabold tracking-tight text-stone-900">404</p>
      <h1 className="mt-2 text-lg font-bold text-stone-800">Halaman tidak ditemukan</h1>
      <p className="mt-1 max-w-sm text-sm text-stone-500">
        Tautan yang Anda buka mungkin sudah dipindahkan atau tidak tersedia.
      </p>
      <Link to="/" className="btn btn-primary mt-6">Kembali ke beranda</Link>
    </div>
  )
}
