import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Database,
  Percent,
  RefreshCw,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
} from 'lucide-react'
import {
  Alert,
  Button,
  Checkbox,
  ErrorState,
  Field,
  Input,
  PageHeader,
  SectionCard,
  StatCard,
  Textarea,
} from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useDocumentTitle, useFetch } from '../../lib/hooks'
import { formatDateTime, formatNumber } from '../../lib/format'

const groupOrder = ['general', 'booking', 'commission', 'refund', 'payment']

const groupMeta = {
  general: {
    label: 'Umum',
    description: 'Identitas platform yang tampil pada antarmuka dan komunikasi ke pengguna.',
    icon: Settings2,
  },
  booking: {
    label: 'Reservasi',
    description: 'Batas waktu pembayaran dan durasi maksimum yang berlaku saat pengguna membuat reservasi.',
    icon: CheckCircle2,
  },
  commission: {
    label: 'Komisi',
    description: 'Persentase komisi platform yang dihitung dari setiap pembayaran reservasi lunas.',
    icon: Percent,
  },
  refund: {
    label: 'Refund',
    description: 'Ketentuan waktu pembatalan yang masih dapat diproses sebagai pengembalian dana.',
    icon: RotateCcw,
  },
  payment: {
    label: 'Pembayaran',
    description: 'Nilai pengaturan gateway pembayaran yang tersimpan di basis data.',
    icon: CreditCard,
  },
}

const settingMeta = {
  platform_name: {
    label: 'Nama platform',
    hint: 'Dipakai pada judul halaman, email, dan notifikasi.',
  },
  commission_percentage: {
    label: 'Persentase komisi',
    hint: 'Nilai 0 sampai 100. Disalin ke setiap komisi saat pembayaran lunas.',
    suffix: '%',
    min: 0,
    max: 100,
  },
  booking_payment_timeout_minutes: {
    label: 'Batas waktu pembayaran',
    hint: 'Reservasi yang belum dibayar akan kedaluwarsa setelah durasi ini.',
    suffix: 'menit',
    min: 1,
  },
  booking_max_duration_minutes: {
    label: 'Durasi maksimum reservasi',
    hint: 'Batas total durasi satu reservasi. Nilai 1440 sama dengan 24 jam.',
    suffix: 'menit',
    min: 1,
  },
  refund_min_hours_before_start: {
    label: 'Minimal jam sebelum mulai',
    hint: 'Pembatalan yang diajukan kurang dari batas ini tidak otomatis memenuhi syarat refund.',
    suffix: 'jam',
    min: 0,
  },
}

function humanize(key) {
  return key
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function toDraft(setting) {
  if (setting.type === 'boolean') return Boolean(setting.value)
  if (setting.type === 'json') {
    if (setting.value === null || setting.value === undefined) return ''
    return typeof setting.value === 'string' ? setting.value : JSON.stringify(setting.value, null, 2)
  }
  return setting.value === null || setting.value === undefined ? '' : String(setting.value)
}

function orderOf(group) {
  const index = groupOrder.indexOf(group)
  return index === -1 ? groupOrder.length : index
}

export default function SettingsPage() {
  useDocumentTitle('Pengaturan platform')
  const settings = useFetch('/admin/settings')
  const payload = settings.data?.data
  const settingsList = useMemo(() => payload?.settings || [], [payload])
  const groups = useMemo(() => payload?.groups || [], [payload])
  const orderedGroups = useMemo(
    () => [...groups].sort((a, b) => orderOf(a) - orderOf(b) || a.localeCompare(b)),
    [groups]
  )
  const payment = payload?.payment

  const [activeGroup, setActiveGroup] = useState('')
  const [drafts, setDrafts] = useState({})
  const [baseline, setBaseline] = useState({})
  const [inputErrors, setInputErrors] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!settingsList.length && !groups.length) return
    const nextDrafts = {}
    const nextBaseline = {}
    settingsList.forEach((setting) => {
      const draft = toDraft(setting)
      nextDrafts[setting.key] = draft
      nextBaseline[setting.key] = JSON.stringify(draft)
    })
    setDrafts(nextDrafts)
    setBaseline(nextBaseline)
    setInputErrors({})
    setActiveGroup((current) => (current && orderedGroups.includes(current) ? current : orderedGroups[0] || ''))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.data])

  const groupSettings = useMemo(
    () => settingsList.filter((setting) => setting.group === activeGroup).sort((a, b) => a.key.localeCompare(b.key)),
    [settingsList, activeGroup]
  )
  const group = groupMeta[activeGroup] || { label: humanize(activeGroup), description: '' }
  const GroupIcon = group.icon || Settings2
  const ready = groupSettings.length > 0 && groupSettings.every((setting) => setting.key in drafts)
  const dirty = ready && groupSettings.some((setting) => JSON.stringify(drafts[setting.key]) !== baseline[setting.key])
  const commissionDraft = drafts.commission_percentage
  const commissionValue =
    commissionDraft !== undefined && commissionDraft !== ''
      ? Number(commissionDraft)
      : payment?.commission_percentage

  const change = (key, value) => {
    setDrafts((current) => ({ ...current, [key]: value }))
    setInputErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
    setMessage('')
  }

  const reload = () => {
    setMessage('')
    setError('')
    settings.reload()
  }

  const save = async (event) => {
    event.preventDefault()
    const errors = {}
    const body = []

    groupSettings.forEach((setting) => {
      let value = drafts[setting.key]

      if (setting.type === 'integer') {
        const number = Number(value)
        if (value === '' || value === null || !Number.isFinite(number)) {
          errors[setting.key] = 'Masukkan angka yang valid.'
          return
        }
        if (Number.isInteger(number) === false) {
          errors[setting.key] = 'Gunakan angka bulat tanpa desimal.'
          return
        }
        const meta = settingMeta[setting.key] || {}
        if (meta.min !== undefined && number < meta.min) {
          errors[setting.key] = `Nilai minimal ${meta.min}.`
          return
        }
        if (meta.max !== undefined && number > meta.max) {
          errors[setting.key] = `Nilai maksimal ${meta.max}.`
          return
        }
        value = number
      } else if (setting.type === 'boolean') {
        value = Boolean(value)
      } else if (setting.type === 'json') {
        if (value === '' || value === null) {
          value = null
        } else {
          try {
            value = JSON.parse(value)
          } catch {
            errors[setting.key] = 'Format JSON belum valid.'
            return
          }
        }
      } else {
        value = String(value ?? '')
      }

      body.push({ key: setting.key, value, group: setting.group, type: setting.type })
    })

    if (Object.keys(errors).length > 0) {
      setInputErrors(errors)
      setError('Periksa kembali nilai yang ditandai pada bagian ini.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.put('/admin/settings', { settings: body })
      setMessage(data.message)
      setBaseline((current) => ({
        ...current,
        ...Object.fromEntries(body.map((item) => [item.key, JSON.stringify(drafts[item.key])])),
      }))
    } catch (err) {
      const fieldError = Object.values(apiFieldErrors(err))[0]
      setError(fieldError || apiErrorMessage(err, 'Pengaturan gagal disimpan.'))
    } finally {
      setSaving(false)
    }
  }

  if (settings.loading && !payload) {
    return (
      <div className="space-y-5">
        <div className="card h-24 animate-pulse bg-stone-100" aria-label="Memuat pengaturan" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card h-[116px] animate-pulse bg-stone-100" aria-hidden="true" />
          ))}
        </div>
        <div className="card h-80 animate-pulse bg-stone-100" aria-hidden="true" />
      </div>
    )
  }

  if (settings.error && !payload) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Sistem"
          title="Pengaturan platform"
          description="Kelola parameter operasional yang dipakai seluruh layanan."
        />
        <div className="card">
          <ErrorState message={settings.error} onRetry={settings.reload} />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Sistem"
        title="Pengaturan platform"
        description="Ubah parameter operasional yang digunakan layanan reservasi, pembayaran, komisi, dan refund. Perubahan berlaku setelah disimpan."
        actions={
          <Button variant="secondary" onClick={reload} loading={settings.loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Muat ulang
          </Button>
        }
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && (
        <Alert
          variant="error"
          action={
            <button type="button" className="font-semibold underline" onClick={() => setError('')}>
              Tutup
            </button>
          }
        >
          {error}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Gateway aktif"
          value={payment?.gateway === 'midtrans' ? 'Midtrans' : 'Mock'}
          hint={payment?.gateway === 'midtrans' ? 'Snap Checkout' : 'Simulasi pembayaran lokal'}
          icon={CreditCard}
          tone="brand"
        />
        <StatCard
          label="Midtrans"
          value={payment?.midtrans_configured ? 'Siap' : 'Belum siap'}
          hint={
            payment?.midtrans_configured
              ? payment?.midtrans_production
                ? 'Mode production'
                : 'Mode sandbox'
              : 'Server key belum diisi'
          }
          icon={ShieldCheck}
          tone={payment?.midtrans_configured ? 'brand' : 'amber'}
        />
        <StatCard
          label="Komisi platform"
          value={`${Number.isFinite(commissionValue) ? commissionValue : 0}%`}
          hint="Disalin ke setiap komisi lunas"
          icon={Percent}
          tone="brand"
        />
        <StatCard
          label="Pengaturan tersimpan"
          value={formatNumber(settingsList.length)}
          hint={`${groups.length} kelompok pengaturan`}
          icon={Database}
          tone="stone"
        />
      </div>

      <SectionCard
        title="Konfigurasi gateway pembayaran"
        description="Nilai berikut dibaca dari konfigurasi backend, bukan dari basis data pengaturan."
        bodyClassName="p-5"
      >
        <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'Gateway',
              value: payment?.gateway === 'midtrans' ? 'Midtrans Snap' : 'Mock driver',
              hint: 'Variabel PAYMENT_GATEWAY',
            },
            {
              label: 'Server key Midtrans',
              value: payment?.midtrans_configured ? 'Terpasang' : 'Belum terpasang',
              hint: 'Variabel MIDTRANS_SERVER_KEY',
            },
            {
              label: 'Mode Midtrans',
              value: payment?.midtrans_production ? 'Production' : 'Sandbox',
              hint: 'Variabel MIDTRANS_IS_PRODUCTION',
            },
            {
              label: 'Komisi tersimpan',
              value: `${payment?.commission_percentage ?? 0}%`,
              hint: 'Dapat diubah pada kelompok Komisi',
            },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-stone-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{item.label}</p>
              <p className="mt-1.5 font-bold text-stone-900">{item.value}</p>
              <p className="mt-1 text-xs text-stone-500">{item.hint}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Kredensial dan pilihan gateway hanya dapat diubah melalui variabel lingkungan backend. Halaman ini tidak
          menyimpan kunci rahasia ke basis data.
        </p>
      </SectionCard>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kelompok pengaturan">
        {orderedGroups.map((item) => {
          const meta = groupMeta[item] || { label: humanize(item) }
          const MetaIcon = meta.icon || Settings2
          const isActive = activeGroup === item
          const isDirty =
            settingsList.some(
              (setting) =>
                setting.group === item &&
                setting.key in drafts &&
                JSON.stringify(drafts[setting.key]) !== baseline[setting.key]
            )
          return (
            <button
              key={item}
              type="button"
              onClick={() => {
                setActiveGroup(item)
                setMessage('')
                setError('')
                setInputErrors({})
              }}
              className={
                isActive
                  ? 'inline-flex items-center gap-1.5 rounded-full bg-brand-700 px-4 py-2 text-xs font-semibold text-white'
                  : 'inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-stone-700 ring-1 ring-inset ring-stone-300 hover:bg-stone-50'
              }
              aria-pressed={isActive}
            >
              <MetaIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {meta.label}
              {isDirty && (
                <span
                  className={isActive ? 'h-1.5 w-1.5 rounded-full bg-white' : 'h-1.5 w-1.5 rounded-full bg-amber-500'}
                  aria-label="Ada perubahan belum disimpan"
                />
              )}
            </button>
          )
        })}
      </div>

      <SectionCard
        title={group.label}
        description={group.description}
        bodyClassName="p-5"
        actions={
          <>
            {dirty && <span className="text-xs font-medium text-amber-700">Perubahan belum disimpan</span>}
            <Button type="submit" form="settings-form" loading={saving} disabled={!dirty}>
              <Save className="h-4 w-4" aria-hidden="true" /> Simpan {group.label.toLowerCase()}
            </Button>
          </>
        }
      >
        {groupSettings.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <GroupIcon className="h-8 w-8 text-stone-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-stone-800">Belum ada pengaturan pada kelompok ini</p>
            <p className="mt-1 max-w-md text-sm text-stone-600">
              Pengaturan dibuat melalui seeder atau ditambahkan lewat API. Nilai yang sudah ada akan tampil di sini.
            </p>
          </div>
        ) : (
          <form id="settings-form" onSubmit={save} className="grid gap-5 sm:grid-cols-2">
            {groupSettings.map((setting) => {
              const meta = settingMeta[setting.key] || {}
              const value = drafts[setting.key]
              const fieldError = inputErrors[setting.key]

              if (setting.type === 'boolean') {
                return (
                  <div key={setting.key} className="rounded-xl border border-stone-200 p-4 sm:col-span-2">
                    <Checkbox
                      label={meta.label || humanize(setting.key)}
                      checked={Boolean(value)}
                      onChange={(event) => change(setting.key, event.target.checked)}
                    />
                    <p className="mt-1.5 text-xs text-stone-600">
                      {meta.hint || 'Aktifkan atau matikan parameter ini.'}
                    </p>
                    <p className="mt-2 font-mono text-[10px] text-stone-400">{setting.key}</p>
                    {fieldError && <p className="field-error">{fieldError}</p>}
                  </div>
                )
              }

              if (setting.type === 'json') {
                return (
                  <Field
                    key={setting.key}
                    label={meta.label || humanize(setting.key)}
                    htmlFor={`setting-${setting.key}`}
                    error={fieldError}
                    hint={meta.hint || 'Tulis objek JSON yang valid.'}
                    className="sm:col-span-2"
                  >
                    <Textarea
                      id={`setting-${setting.key}`}
                      rows={6}
                      value={value}
                      onChange={(event) => change(setting.key, event.target.value)}
                      invalid={Boolean(fieldError)}
                      className="font-mono text-xs"
                      spellCheck={false}
                    />
                    <p className="mt-1.5 font-mono text-[10px] text-stone-400">
                      {setting.key} | {setting.type} | diperbarui {formatDateTime(setting.updated_at)}
                    </p>
                  </Field>
                )
              }

              return (
                <Field
                  key={setting.key}
                  label={meta.label || humanize(setting.key)}
                  htmlFor={`setting-${setting.key}`}
                  error={fieldError}
                  hint={meta.hint}
                >
                  <div className="relative">
                    <Input
                      id={`setting-${setting.key}`}
                      type={setting.type === 'integer' ? 'number' : 'text'}
                      inputMode={setting.type === 'integer' ? 'numeric' : undefined}
                      step={setting.type === 'integer' ? 1 : undefined}
                      min={meta.min}
                      max={meta.max}
                      value={value}
                      onChange={(event) => change(setting.key, event.target.value)}
                      invalid={Boolean(fieldError)}
                      className={meta.suffix ? 'pr-16' : undefined}
                    />
                    {meta.suffix && (
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -transtone-y-1/2 text-xs font-medium text-stone-500">
                        {meta.suffix}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 font-mono text-[10px] text-stone-400">
                    {setting.key} | {setting.type} | diperbarui {formatDateTime(setting.updated_at)}
                  </p>
                </Field>
              )
            })}
          </form>
        )}
      </SectionCard>

      <p className="flex items-start gap-2 rounded-xl bg-stone-100 px-4 py-3 text-xs leading-relaxed text-stone-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Setiap penyimpanan dicatat pada audit log beserta akun yang mengubahnya. Perubahan berlaku pada permintaan
        berikutnya tanpa perlu memulai ulang server.
      </p>
    </div>
  )
}
