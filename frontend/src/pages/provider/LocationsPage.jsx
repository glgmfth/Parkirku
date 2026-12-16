import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, MapPin, Plus, Search } from 'lucide-react'
import {
  Alert,
  Button,
  Checkbox,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
  Textarea,
} from '../../components/ui'
import { LocationMedia } from '../../components/LocationMedia'
import { MapPicker } from '../../components/maps'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useDocumentTitle, useList } from '../../lib/hooks'
import { LOCATION_STATUS, formatClock, formatCurrency } from '../../lib/format'

const initialForm = {
  name: '',
  description: '',
  address: '',
  city: 'Bandung',
  province: 'Jawa Barat',
  postal_code: '',
  latitude: -6.9175,
  longitude: 107.6191,
  phone: '',
  is_24_hours: false,
  opening_time: '08:00',
  closing_time: '22:00',
  facilities: '',
}

export default function LocationsPage() {
  useDocumentTitle('Lokasi parkir')
  const navigate = useNavigate()
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const list = useList('/provider/locations', { per_page: 10, ...(status ? { status } : {}) })
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(initialForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const items = list.items

  const apply = (event) => {
    event.preventDefault()
    list.resetParams({ per_page: 10, ...(status ? { status } : {}), ...(q.trim() ? { q: q.trim() } : {}) })
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const payload = {
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        facilities: form.facilities
          ? form.facilities.split(',').map((item) => item.trim()).filter(Boolean)
          : [],
      }
      if (payload.is_24_hours) {
        delete payload.opening_time
        delete payload.closing_time
      }
      const { data } = await api.post('/provider/locations', payload)
      setOpen(false)
      setForm(initialForm)
      navigate(`/app/provider/locations/${data.data.id}`)
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Lokasi gagal dibuat.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Lokasi parkir"
        description="Buat draft lokasi, lengkapi tarif, slot, foto, dan jam operasional, lalu ajukan moderasi admin."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Tambah lokasi
          </Button>
        }
      />

      <form onSubmit={apply} className="card p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Nama atau alamat lokasi" aria-label="Cari lokasi" className="pl-10" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status" className="sm:w-52">
            <option value="">Semua status</option>
            {Object.entries(LOCATION_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            Terapkan
          </Button>
        </div>
      </form>

      {list.error ? (
        <div className="card p-4">
          <Alert variant="error">{list.error}</Alert>
        </div>
      ) : list.loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card h-56 animate-pulse bg-stone-100" aria-hidden="true" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Building2}
            title="Belum ada lokasi"
            description="Mulai dengan membuat draft lokasi. Lokasi akan tayang setelah tarif tersedia dan admin menyetujui."
            action={<Button onClick={() => setOpen(true)}>Tambah lokasi</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((location) => (
            <article key={location.id} className="card overflow-hidden">
              <div className="relative h-36 bg-stone-100">
                <LocationMedia location={location} />
                <span className="absolute left-3 top-3">
                  <StatusBadge status={location.status} labels={Object.fromEntries(Object.entries(LOCATION_STATUS).map(([key, meta]) => [key, meta.label]))} />
                </span>
              </div>
              <div className="p-4">
                <p className="text-sm font-bold text-stone-900">{location.name}</p>
                <p className="mt-1 flex items-start gap-1 text-xs text-stone-600">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {location.address}, {location.city}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
                  <span>{location.rates_count || 0} tarif</span>
                  <span>
                    {location.is_24_hours
                      ? 'Buka 24 jam'
                      : `${formatClock(location.opening_time)} - ${formatClock(location.closing_time)}`}
                  </span>
                  {location.min_price != null && <span>Mulai {formatCurrency(location.min_price)}</span>}
                </div>
                <Link to={`/app/provider/locations/${location.id}`} className="btn btn-secondary mt-4 w-full">
                  Kelola lokasi
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Tambah lokasi parkir"
        description="Lokasi dibuat sebagai draft. Lengkapi tarif sebelum mengajukan moderasi."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" form="location-form" loading={saving}>
              Simpan draft
            </Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <form id="location-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lokasi" htmlFor="location-name" error={fieldErrors.name} className="sm:col-span-2">
            <Input id="location-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} invalid={Boolean(fieldErrors.name)} required maxLength={150} />
          </Field>
          <Field label="Alamat" htmlFor="location-address" error={fieldErrors.address} className="sm:col-span-2">
            <Input id="location-address" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} invalid={Boolean(fieldErrors.address)} required maxLength={255} />
          </Field>
          <Field label="Kota" htmlFor="location-city" error={fieldErrors.city}>
            <Input id="location-city" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} invalid={Boolean(fieldErrors.city)} required />
          </Field>
          <Field label="Provinsi" htmlFor="location-province" error={fieldErrors.province}>
            <Input id="location-province" value={form.province} onChange={(event) => setForm({ ...form, province: event.target.value })} />
          </Field>
          <Field label="Kode pos" htmlFor="location-postal" error={fieldErrors.postal_code}>
            <Input id="location-postal" value={form.postal_code} onChange={(event) => setForm({ ...form, postal_code: event.target.value })} maxLength={10} />
          </Field>
          <Field label="Telepon lokasi" htmlFor="location-phone" error={fieldErrors.phone}>
            <Input id="location-phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} maxLength={20} />
          </Field>
          <div className="sm:col-span-2">
            <Checkbox
              label="Buka 24 jam"
              checked={form.is_24_hours}
              onChange={(event) => setForm({ ...form, is_24_hours: event.target.checked })}
            />
          </div>
          {!form.is_24_hours && (
            <>
              <Field label="Jam buka" htmlFor="location-open" error={fieldErrors.opening_time}>
                <Input id="location-open" type="time" value={form.opening_time} onChange={(event) => setForm({ ...form, opening_time: event.target.value })} />
              </Field>
              <Field label="Jam tutup" htmlFor="location-close" error={fieldErrors.closing_time}>
                <Input id="location-close" type="time" value={form.closing_time} onChange={(event) => setForm({ ...form, closing_time: event.target.value })} />
              </Field>
            </>
          )}
          <Field label="Fasilitas" htmlFor="location-facilities" error={fieldErrors.facilities} hint="Pisahkan dengan koma, contoh: CCTV, Pagar, Lampu" className="sm:col-span-2">
            <Input id="location-facilities" value={form.facilities} onChange={(event) => setForm({ ...form, facilities: event.target.value })} />
          </Field>
          <Field label="Deskripsi" htmlFor="location-description" error={fieldErrors.description} className="sm:col-span-2">
            <Textarea id="location-description" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={2000} />
          </Field>
          <div className="sm:col-span-2">
            <p className="field-label">Titik lokasi</p>
            <MapPicker
              latitude={form.latitude}
              longitude={form.longitude}
              onChange={({ lat, lng }) => setForm({ ...form, latitude: lat, longitude: lng })}
            />
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <Field label="Latitude" htmlFor="location-lat" error={fieldErrors.latitude}>
                <Input id="location-lat" type="number" step="any" value={form.latitude} onChange={(event) => setForm({ ...form, latitude: event.target.value })} />
              </Field>
              <Field label="Longitude" htmlFor="location-lng" error={fieldErrors.longitude}>
                <Input id="location-lng" type="number" step="any" value={form.longitude} onChange={(event) => setForm({ ...form, longitude: event.target.value })} />
              </Field>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
