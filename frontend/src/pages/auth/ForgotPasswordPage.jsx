import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Field, Input } from '../../components/ui'
import api, { apiErrorMessage } from '../../lib/api'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setStatus('')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/forgot-password', { email })
      setStatus(data.message || 'Jika email terdaftar, tautan reset password telah dikirim.')
    } catch (err) {
      setError(apiErrorMessage(err, 'Permintaan reset password gagal.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Lupa password?</h1>
      <p className="mt-1.5 text-sm text-stone-500">
        Masukkan email terdaftar. Kami akan mengirim tautan untuk membuat password baru.
      </p>

      {status && <Alert variant="success" className="mt-5">{status}</Alert>}
      {error && <Alert variant="error" className="mt-5">{error}</Alert>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Button type="submit" loading={loading} className="w-full py-3">Kirim tautan reset</Button>
      </form>

      <p className="mt-6 text-center text-sm text-stone-500">
        Ingat password Anda?{' '}
        <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">Kembali ke login</Link>
      </p>
    </div>
  )
}
