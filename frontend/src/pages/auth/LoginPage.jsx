import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Alert, Button, Field, Input } from '../../components/ui'
import { apiErrorMessage } from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

const demoAccounts = [
  { role: 'Admin', email: 'admin@apkparkir.test' },
  { role: 'Penyedia Parkir', email: 'provider@apkparkir.test' },
  { role: 'Pengguna', email: 'user@apkparkir.test' },
]

export default function LoginPage() {
  const login = useAuthStore((s) => s.login)
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showDemo, setShowDemo] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(form)
      const from = location.state?.from
      const destination = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/app'
      navigate(destination, { replace: true })
    } catch (err) {
      setError(apiErrorMessage(err, 'Email atau password tidak sesuai.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Masuk ke akun Anda</h1>
      <p className="mt-1.5 text-sm text-stone-500">Kelola reservasi, pembayaran, dan lokasi parkir Anda.</p>

      {error && <Alert variant="error" className="mt-5">{error}</Alert>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="nama@email.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
        </Field>

        <div className="flex items-center justify-between text-sm">
          <label className="inline-flex items-center gap-2 text-stone-600">
            <input type="checkbox" className="h-4 w-4 rounded border-stone-300 text-brand-600 focus:ring-brand-500" defaultChecked />
            Ingat saya
          </label>
          <Link to="/forgot-password" className="font-semibold text-brand-700 hover:text-brand-800">
            Lupa password?
          </Link>
        </div>

        <Button type="submit" loading={loading} className="w-full py-3">
          Masuk
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-stone-500">
        Belum punya akun?{' '}
        <Link to="/register" className="font-semibold text-brand-700 hover:text-brand-800">
          Daftar sebagai pengguna
        </Link>
      </p>
      <p className="mt-1 text-center text-sm text-stone-500">
        Punya lahan parkir?{' '}
        <Link to="/register/provider" className="font-semibold text-stone-700 hover:text-stone-900">
          Daftar sebagai provider
        </Link>
      </p>

      <div className="mt-8 rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4">
        <button
          type="button"
          onClick={() => setShowDemo((open) => !open)}
          className="flex w-full items-center justify-between text-left text-xs font-bold uppercase tracking-wide text-stone-500"
        >
          Akun demo (development)
          <span className="text-stone-400">{showDemo ? '−' : '+'}</span>
        </button>
        {showDemo && (
          <div className="mt-3 space-y-1.5">
            {demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => setForm({ email: account.email, password: 'password' })}
                className="flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-xs ring-1 ring-stone-200 hover:ring-brand-300"
              >
                <span className="font-semibold text-stone-700">{account.role}</span>
                <span className="text-stone-500">{account.email}</span>
              </button>
            ))}
            <p className="pt-1 text-[11px] text-stone-500">Password semua akun demo: <code className="font-semibold">password</code></p>
          </div>
        )}
      </div>
    </div>
  )
}
