import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, QrCode, ScanLine, Search, XCircle } from 'lucide-react'
import { Alert, Button, Field, Input, Select } from './ui'
import api, { apiErrorMessage } from '../lib/api'
import { BookingStatusBadge } from './booking'
import { formatCurrency, formatDateTime, durationLabel } from '../lib/format'

export function ScanPanel({ basePath, detailBasePath, title = 'Validasi QR reservasi', description }) {
  const detailPath = detailBasePath || `/app${basePath}`
  const [mode, setMode] = useState('qr')
  const [value, setValue] = useState('')
  const [result, setResult] = useState(null)
  const [actions, setActions] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const reset = () => {
    setResult(null)
    setActions(null)
    setError('')
    setMessage('')
    setValue('')
  }

  const validate = async (event) => {
    event.preventDefault()
    if (!value.trim()) {
      setError('Masukkan token QR atau kode booking terlebih dahulu.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const params = mode === 'qr' ? { qr_token: value.trim() } : { booking_code: value.trim() }
      const { data } = await api.get(`${basePath}/validate-qr`, { params })
      setResult(data.data)
      setActions(data.actions)
      setMessage(data.message || 'Reservasi ditemukan.')
    } catch (err) {
      setResult(null)
      setActions(null)
      setError(apiErrorMessage(err, 'Reservasi tidak ditemukan.'))
    } finally {
      setBusy(false)
    }
  }

  const runAction = async (action) => {
    if (!result) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`${basePath}/${result.id}/${action}`)
      setResult(data.data)
      setMessage(data.message)
      setActions({
        can_check_in: false,
        can_check_out: action === 'check-in',
      })
    } catch (err) {
      setError(apiErrorMessage(err, 'Tindakan gagal diproses.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,380px)_1fr]">
      <section className="card p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-800">
            <ScanLine className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-stone-900">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-stone-600">{description}</p>}
          </div>
        </div>

        <form className="mt-4 space-y-3" onSubmit={validate}>
          <Field label="Jenis kode" htmlFor="scan-mode">
            <Select id="scan-mode" value={mode} onChange={(event) => setMode(event.target.value)}>
              <option value="qr">Token QR</option>
              <option value="code">Kode booking</option>
            </Select>
          </Field>
          <Field
            label={mode === 'qr' ? 'Token QR' : 'Kode booking'}
            htmlFor="scan-value"
            hint={
              mode === 'qr'
                ? 'Token QR tercetak di bawah kode QR pada tiket pengguna.'
                : 'Contoh format kode: BK-XXXXXXXX.'
            }
          >
            <Input
              id="scan-value"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={mode === 'qr' ? 'Tempel token QR' : 'Masukkan kode booking'}
              autoComplete="off"
              invalid={Boolean(error)}
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" loading={busy} className="flex-1">
              <Search className="h-4 w-4" aria-hidden="true" /> Cari reservasi
            </Button>
            <Button type="button" variant="secondary" onClick={reset} disabled={busy}>
              Reset
            </Button>
          </div>
        </form>

        {error && <Alert variant="error" className="mt-3">{error}</Alert>}
        {message && <Alert variant="success" className="mt-3">{message}</Alert>}

        <p className="mt-4 rounded-xl bg-stone-50 p-3 text-xs leading-relaxed text-stone-600">
          Pastikan identitas kendaraan sesuai dengan tiket. Check-in hanya dapat dilakukan pada reservasi terkonfirmasi
          dalam rentang waktu yang diizinkan.
        </p>
      </section>

      <section className="card p-5">
        <h2 className="text-sm font-bold text-stone-900">Hasil pencarian</h2>
        {!result ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <QrCode className="h-10 w-10 text-stone-300" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-stone-800">Belum ada reservasi dipilih</p>
            <p className="mt-1 max-w-sm text-sm text-stone-600">
              Masukkan token QR atau kode booking pada panel kiri untuk menampilkan detail reservasi.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl bg-stone-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="plate">{result.booking_code}</span>
                  <p className="mt-2 text-sm font-bold text-stone-900">{result.location?.name}</p>
                  <p className="text-xs text-stone-600">{result.location?.city}</p>
                </div>
                <BookingStatusBadge status={result.status} />
              </div>

              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Pengguna</dt>
                  <dd className="mt-0.5 font-medium text-stone-800">{result.user?.name || '-'}</dd>
                  <dd className="text-xs text-stone-600">{result.user?.phone || result.user?.email}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Kendaraan</dt>
                  <dd className="mt-0.5 font-medium text-stone-800">
                    {result.vehicle?.plate_number || '-'}
                  </dd>
                  <dd className="text-xs text-stone-600">
                    {[result.vehicle?.brand, result.vehicle?.model, result.vehicle?.color].filter(Boolean).join(' ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Jadwal</dt>
                  <dd className="mt-0.5 font-medium text-stone-800">{formatDateTime(result.start_time)}</dd>
                  <dd className="text-xs text-stone-600">sampai {formatDateTime(result.end_time)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Durasi dan total</dt>
                  <dd className="mt-0.5 font-medium text-stone-800">{durationLabel(result.duration_minutes)}</dd>
                  <dd className="text-xs text-stone-600">{formatCurrency(result.total_price)}</dd>
                </div>
              </dl>

              {result.actual_checkin && (
                <p className="mt-3 text-xs text-stone-600">Check-in: {formatDateTime(result.actual_checkin)}</p>
              )}
              {result.actual_checkout && (
                <p className="mt-1 text-xs text-stone-600">Check-out: {formatDateTime(result.actual_checkout)}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => runAction('check-in')}
                loading={busy}
                disabled={!actions?.can_check_in}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Check-in kendaraan
              </Button>
              <Button
                variant="secondary"
                onClick={() => runAction('check-out')}
                loading={busy}
                disabled={!actions?.can_check_out}
              >
                <XCircle className="h-4 w-4" aria-hidden="true" /> Check-out kendaraan
              </Button>
              <Link to={`${detailPath}/${result.id}`} className="btn btn-ghost">
                Buka detail <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {!actions?.can_check_in && !actions?.can_check_out && (
              <p className="text-xs leading-relaxed text-stone-600">
                Tidak ada tindakan yang tersedia untuk status ini. Check-in memerlukan status terkonfirmasi dan waktu
                kunjungan yang sesuai.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
