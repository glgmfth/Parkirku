import { useEffect, useState } from 'react'
import { BadgeCheck, Building2, Landmark, Send, ShieldCheck } from 'lucide-react'
import {
  Alert,
  Button,
  DefinitionList,
  Field,
  Input,
  PageHeader,
  SectionCard,
  StatusBadge,
  Textarea,
} from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useDocumentTitle, useFetch } from '../../lib/hooks'
import { PROVIDER_STATUS, formatDateTime } from '../../lib/format'

const fields = [
  { key: 'business_name', label: 'Nama usaha', required: true },
  { key: 'owner_name', label: 'Nama pemilik', required: true },
  { key: 'business_address', label: 'Alamat usaha', required: true, wide: true },
  { key: 'city', label: 'Kota', required: true },
  { key: 'province', label: 'Provinsi' },
  { key: 'postal_code', label: 'Kode pos' },
  { key: 'phone', label: 'Telepon usaha', required: true },
]

export default function ProviderProfilePage() {
  useDocumentTitle('Profil usaha')
  const profile = useFetch('/provider/profile')
  const [form, setForm] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const provider = profile.data?.data

  useEffect(() => {
    if (!provider) return
    setForm({
      business_name: provider.business_name || '',
      owner_name: provider.owner_name || '',
      business_address: provider.business_address || '',
      city: provider.city || '',
      province: provider.province || '',
      postal_code: provider.postal_code || '',
      phone: provider.phone || '',
      bank_name: provider.bank?.name || '',
      bank_account_number: provider.bank?.account_number || '',
      bank_account_holder: provider.bank?.account_holder || '',
    })
  }, [provider])

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    setFieldErrors({})
    try {
      const { data } = await api.put('/provider/profile', form)
      setMessage(data.message)
      profile.reload()
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Profil usaha gagal disimpan.'))
    } finally {
      setSaving(false)
    }
  }

  const submitVerification = async () => {
    setSubmitting(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.post('/provider/profile/submit-verification')
      setMessage(data.message)
      profile.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Pengajuan verifikasi gagal dikirim.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (profile.loading && !provider) {
    return <div className="card h-64 animate-pulse bg-stone-100" aria-label="Memuat profil usaha" />
  }

  if (profile.error || !provider) {
    return (
      <div className="space-y-4">
        <PageHeader title="Profil usaha" />
        <Alert variant="error">{profile.error || 'Profil usaha belum tersedia untuk akun ini.'}</Alert>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Profil usaha"
        description="Data usaha dan rekening penerimaan. Perubahan dicatat pada audit log."
        actions={<StatusBadge status={provider.verification_status} labels={Object.fromEntries(Object.entries(PROVIDER_STATUS).map(([key, meta]) => [key, meta.label]))} />}
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
      {provider.rejection_reason && (
        <Alert variant="error">
          Pengajuan sebelumnya ditolak: {provider.rejection_reason}. Lengkapi data dan unggah dokumen yang diminta,
          lalu ajukan verifikasi kembali.
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr] lg:items-start">
        <SectionCard title="Data usaha" bodyClassName="p-5">
          {form && (
            <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
              {fields.map((field) => (
                <Field
                  key={field.key}
                  label={field.label}
                  htmlFor={`provider-${field.key}`}
                  error={fieldErrors[field.key]}
                  className={field.wide ? 'sm:col-span-2' : ''}
                >
                  <Input
                    id={`provider-${field.key}`}
                    value={form[field.key]}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                    invalid={Boolean(fieldErrors[field.key])}
                    required={field.required}
                  />
                </Field>
              ))}
              <div className="sm:col-span-2">
                <p className="mb-3 mt-2 flex items-center gap-2 text-sm font-bold text-stone-900">
                  <Landmark className="h-4 w-4 text-brand-700" aria-hidden="true" /> Rekening penerimaan
                </p>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Nama bank" htmlFor="bank-name" error={fieldErrors.bank_name}>
                    <Input id="bank-name" value={form.bank_name} onChange={(event) => setForm({ ...form, bank_name: event.target.value })} />
                  </Field>
                  <Field label="Nomor rekening" htmlFor="bank-number" error={fieldErrors.bank_account_number}>
                    <Input id="bank-number" value={form.bank_account_number} onChange={(event) => setForm({ ...form, bank_account_number: event.target.value })} />
                  </Field>
                  <Field label="Pemilik rekening" htmlFor="bank-holder" error={fieldErrors.bank_account_holder}>
                    <Input id="bank-holder" value={form.bank_account_holder} onChange={(event) => setForm({ ...form, bank_account_holder: event.target.value })} />
                  </Field>
                </div>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" loading={saving}>
                  Simpan profil usaha
                </Button>
              </div>
            </form>
          )}
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Status verifikasi" bodyClassName="p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-stone-900">
                  {PROVIDER_STATUS[provider.verification_status]?.label || provider.verification_status}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                  {provider.verification_status === 'approved'
                    ? 'Usaha terverifikasi. Anda dapat mengajukan lokasi untuk moderasi.'
                    : provider.verification_status === 'under_review'
                      ? 'Admin sedang meninjau dokumen usaha Anda.'
                      : 'Unggah dokumen yang valid, lalu ajukan verifikasi.'}
                </p>
              </div>
            </div>

            <DefinitionList
              className="mt-4"
              items={[
                { label: 'Dokumen', value: `${provider.documents?.length ?? provider.documents_count ?? 0} berkas` },
                { label: 'Lokasi', value: `${provider.locations_count ?? 0} lokasi` },
                { label: 'Terverifikasi', value: provider.verified_at ? formatDateTime(provider.verified_at) : '-' },
              ]}
            />

            {provider.verification_status !== 'approved' && (
              <Button
                className="mt-4 w-full"
                loading={submitting}
                onClick={submitVerification}
                disabled={provider.verification_status === 'under_review'}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {provider.verification_status === 'under_review' ? 'Sedang ditinjau admin' : 'Ajukan verifikasi'}
              </Button>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-stone-500">
              Pengajuan memerlukan minimal satu dokumen. Status akan berubah menjadi sedang ditinjau.
            </p>
          </SectionCard>

          <SectionCard title="Ringkasan" bodyClassName="p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-stone-900">{provider.business_name}</p>
                <p className="text-xs text-stone-600">
                  {provider.city}
                  {provider.province ? `, ${provider.province}` : ''}
                </p>
              </div>
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-stone-600">
              <BadgeCheck className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Data profil dan rekening hanya terlihat oleh Anda dan admin.
            </p>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
