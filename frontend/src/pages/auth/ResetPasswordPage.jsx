import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Alert, Button, Field, Input } from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    email: searchParams.get('email') || '',
    token: searchParams.get('token') || '',
    password: '',
    password_confirmation: '',
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setErrors({})
    setStatus('')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/reset-password', form)
      setStatus(data.message || 'Password berhasil diperbarui. Silakan login.')
      setTimeout(() => navigate('/login', { replace: true }), 1800)
    } catch (err) {
      setErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Reset password gagal. Tautan mungkin sudah kedaluwarsa.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Buat password baru</h1>
      <p className="mt-1.5 text-sm text-stone-500">Gunakan minimal 8 karakter dan kombinasikan huruf serta angka.</p>

      {status && <Alert variant="success" className="mt-5">{status}</Alert>}
      {error && <Alert variant="error" className="mt-5">{error}</Alert>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </Field>
        <Field label="Token reset" htmlFor="token" error={errors.token} hint="Token tersedia pada tautan email reset password.">
          <Input id="token" value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} required />
        </Field>
        <Field label="Password baru" htmlFor="password" error={errors.password}>
          <Input id="password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </Field>
        <Field label="Konfirmasi password baru" htmlFor="password_confirmation" error={errors.password_confirmation}>
          <Input id="password_confirmation" type="password" value={form.password_confirmation} onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })} required />
        </Field>
        <Button type="submit" loading={loading} className="w-full py-3">Simpan password baru</Button>
      </form>

      <p className="mt-6 text-center text-sm text-stone-500">
        <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">Kembali ke login</Link>
      </p>
    </div>
  )
}
