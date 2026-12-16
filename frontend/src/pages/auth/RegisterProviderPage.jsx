import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert, Button, Field, Input } from '../../components/ui'
import { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

export default function RegisterProviderPage() {
  const registerProvider = useAuthStore((s) => s.registerProvider)
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    business_name: '',
    business_address: '',
    city: '',
    password: '',
    password_confirmation: '',
    terms: false,
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setErrors({})
    if (!form.terms) {
      setErrors({ terms: 'Anda harus menyetujui syarat dan ketentuan.' })
      return
    }
    setLoading(true)
    try {
      await registerProvider(form)
      navigate('/app', { replace: true })
    } catch (err) {
      setErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Registrasi provider gagal. Periksa kembali data Anda.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Daftarkan usaha parkir Anda</h1>
      <p className="mt-1.5 text-sm text-stone-500">
        Setelah mendaftar, lengkapi dokumen usaha untuk diverifikasi admin.
      </p>

      {error && <Alert variant="error" className="mt-5">{error}</Alert>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Nama pemilik / penanggung jawab" htmlFor="name" error={errors.name}>
          <Input id="name" placeholder="Nama lengkap" value={form.name} onChange={update('name')} invalid={!!errors.name} required />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" htmlFor="email" error={errors.email}>
            <Input id="email" type="email" placeholder="usaha@email.com" value={form.email} onChange={update('email')} invalid={!!errors.email} required />
          </Field>
          <Field label="Nomor telepon" htmlFor="phone" error={errors.phone}>
            <Input id="phone" placeholder="08xxxxxxxxxx" value={form.phone} onChange={update('phone')} invalid={!!errors.phone} required />
          </Field>
        </div>

        <Field label="Nama usaha" htmlFor="business_name" error={errors.business_name}>
          <Input id="business_name" placeholder="Contoh: Parkir Sejahtera" value={form.business_name} onChange={update('business_name')} invalid={!!errors.business_name} required />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kota" htmlFor="city" error={errors.city}>
            <Input id="city" placeholder="Contoh: Bandung" value={form.city} onChange={update('city')} invalid={!!errors.city} required />
          </Field>
          <Field label="Alamat usaha" htmlFor="business_address" error={errors.business_address}>
            <Input id="business_address" placeholder="Jalan dan nomor" value={form.business_address} onChange={update('business_address')} invalid={!!errors.business_address} required />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" htmlFor="password" error={errors.password} hint="Minimal 8 karakter">
            <Input id="password" type="password" autoComplete="new-password" placeholder="••••••••" value={form.password} onChange={update('password')} invalid={!!errors.password} required />
          </Field>
          <Field label="Konfirmasi password" htmlFor="password_confirmation" error={errors.password_confirmation}>
            <Input id="password_confirmation" type="password" autoComplete="new-password" placeholder="••••••••" value={form.password_confirmation} onChange={update('password_confirmation')} required />
          </Field>
        </div>

        <div>
          <label className="flex items-start gap-2.5 text-sm text-stone-600">
            <input
              type="checkbox"
              checked={form.terms}
              onChange={update('terms')}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-brand-600 focus:ring-brand-500"
            />
            <span>
              Saya menyetujui <span className="font-semibold text-stone-800">Syarat & Ketentuan</span> penyedia parkir dan menyatakan data
              usaha yang diisi benar.
            </span>
          </label>
          {errors.terms && <p className="field-error">{errors.terms}</p>}
        </div>

        <Button type="submit" loading={loading} className="w-full py-3">
          Daftar sebagai provider
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-stone-500">
        Sudah punya akun?{' '}
        <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">
          Masuk di sini
        </Link>
      </p>
      <p className="mt-1 text-center text-sm text-stone-500">
        Hanya ingin memesan parkir?{' '}
        <Link to="/register" className="font-semibold text-stone-700 hover:text-stone-900">
          Daftar sebagai pengguna
        </Link>
      </p>
    </div>
  )
}
