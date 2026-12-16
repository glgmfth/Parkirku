import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Camera,
  Clock3,
  ImagePlus,
  MapPin,
  Pencil,
  Plus,
  Send,
  Star,
  Trash2,
} from 'lucide-react'
import clsx from 'clsx'
import {
  Alert,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  SectionCard,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
} from '../../components/ui'
import { MapPicker } from '../../components/maps'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useDocumentTitle, useFetch } from '../../lib/hooks'
import {
  LOCATION_STATUS,
  SLOT_STATUS,
  dayName,
  durationLabel,
  formatClock,
  formatCurrency,
} from '../../lib/format'

const tabs = [
  { key: 'detail', label: 'Detail' },
  { key: 'rates', label: 'Tarif' },
  { key: 'slots', label: 'Slot' },
  { key: 'photos', label: 'Foto' },
  { key: 'hours', label: 'Jam operasional' },
]

const emptyRate = {
  vehicle_type_id: '',
  base_price: 5000,
  duration_unit_minutes: 60,
  additional_price: 3000,
  additional_unit_minutes: 60,
  capacity: 10,
  is_active: true,
}

function HoursEditor({ location, onSaved }) {
  const [hours, setHours] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const existing = location?.operating_hours || []
    setHours(
      Array.from({ length: 7 }).map((_, day) => {
        const found = existing.find((row) => row.day_of_week === day)
        return {
          day_of_week: day,
          is_closed: found?.is_closed ?? false,
          open_time: (found?.open_time || '08:00:00').slice(0, 5),
          close_time: (found?.close_time || '22:00:00').slice(0, 5),
        }
      })
    )
  }, [location?.id, location?.operating_hours])

  const updateRow = (day, patch) => {
    setHours((rows) => rows.map((row) => (row.day_of_week === day ? { ...row, ...patch } : row)))
  }

  const save = async () => {
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.put(`/provider/locations/${location.id}/hours`, {
        hours: hours.map((row) => ({
          day_of_week: row.day_of_week,
          is_closed: row.is_closed,
          open_time: row.is_closed ? null : row.open_time,
          close_time: row.is_closed ? null : row.close_time,
        })),
      })
      setMessage(data.message)
      onSaved?.()
    } catch (err) {
      setError(apiErrorMessage(err, 'Jam operasional gagal disimpan.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <SectionCard
      title="Jam operasional"
      description="Atur jam buka per hari. Jika seluruh hari buka 00:00 sampai 23:59, lokasi ditandai buka 24 jam."
      actions={
        <Button loading={saving} onClick={save}>
          Simpan jam
        </Button>
      }
      bodyClassName="p-5"
    >
      {message && <Alert variant="success" className="mb-4">{message}</Alert>}
      {error && <Alert variant="error" className="mb-4">{error}</Alert>}
      <div className="space-y-2">
        {hours.map((row) => (
          <div key={row.day_of_week} className="grid items-center gap-2 rounded-xl bg-stone-50 p-3 sm:grid-cols-[120px_120px_1fr_1fr]">
            <p className="text-sm font-semibold text-stone-800">{dayName(row.day_of_week)}</p>
            <Checkbox
              label="Tutup"
              checked={row.is_closed}
              onChange={(event) => updateRow(row.day_of_week, { is_closed: event.target.checked })}
            />
            <Input
              type="time"
              value={row.open_time}
              onChange={(event) => updateRow(row.day_of_week, { open_time: event.target.value })}
              disabled={row.is_closed}
              aria-label={`Jam buka ${dayName(row.day_of_week)}`}
            />
            <Input
              type="time"
              value={row.close_time}
              onChange={(event) => updateRow(row.day_of_week, { close_time: event.target.value })}
              disabled={row.is_closed}
              aria-label={`Jam tutup ${dayName(row.day_of_week)}`}
            />
          </div>
        ))}
      </div>
    </SectionCard>
  )
}

export default function LocationManagePage() {
  const { id } = useParams()
  const [tab, setTab] = useState('detail')
  const detail = useFetch(id ? `/provider/locations/${id}` : '')
  const location = detail.data?.data
  useDocumentTitle(location?.name || 'Kelola lokasi')

  const rates = useFetch(id ? `/provider/locations/${id}/rates` : '')
  const slots = useFetch(id ? `/provider/locations/${id}/slots` : '', {
    params: { per_page: 200 },
    enabled: tab === 'slots',
  })
  const vehicleTypes = useFetch('/vehicle-types')

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const [detailForm, setDetailForm] = useState(null)
  const [detailErrors, setDetailErrors] = useState({})

  const [rateOpen, setRateOpen] = useState(false)
  const [editingRate, setEditingRate] = useState(null)
  const [rateForm, setRateForm] = useState(emptyRate)
  const [rateErrors, setRateErrors] = useState({})
  const [deletingRate, setDeletingRate] = useState(null)

  const [slotOpen, setSlotOpen] = useState(false)
  const [editingSlot, setEditingSlot] = useState(null)
  const [slotForm, setSlotForm] = useState({ status: 'available', note: '' })
  const [deleteSlot, setDeleteSlot] = useState(null)
  const [generateForm, setGenerateForm] = useState({ vehicle_type_id: '', count: 5, prefix: '' })

  const [photoFile, setPhotoFile] = useState(null)
  const [photoCover, setPhotoCover] = useState(false)
  const [photoInputKey, setPhotoInputKey] = useState(0)
  const [deletingPhoto, setDeletingPhoto] = useState(null)
  const [deleteLocation, setDeleteLocation] = useState(false)

  useEffect(() => {
    if (!location) return
    setDetailForm({
      name: location.name || '',
      description: location.description || '',
      address: location.address || '',
      city: location.city || '',
      province: location.province || '',
      postal_code: location.postal_code || '',
      latitude: location.latitude,
      longitude: location.longitude,
      phone: location.phone || '',
      is_24_hours: Boolean(location.is_24_hours),
      opening_time: (location.opening_time || '08:00:00').slice(0, 5),
      closing_time: (location.closing_time || '22:00:00').slice(0, 5),
      facilities: (location.facilities || []).join(', '),
      status: location.status === 'approved' ? 'approved' : location.status,
    })
  }, [location?.id, location?.name, location?.address, location?.city, location?.status])

  const types = vehicleTypes.data?.data || []
  const rateItems = rates.data?.data || []
  const slotItems = slots.data?.data || []
  const photos = location?.photos || []

  const availableTypes = useMemo(
    () => types.filter((type) => !rateItems.some((rate) => rate.vehicle_type_id === type.id)),
    [types, rateItems]
  )

  if (detail.loading && !location) {
    return <div className="card h-72 animate-pulse bg-stone-100" aria-label="Memuat lokasi" />
  }

  if (detail.error || !location) {
    return (
      <div className="space-y-4">
        <Link to="/app/provider/locations" className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Lokasi parkir
        </Link>
        <div className="card">
          <ErrorState message={detail.error || 'Lokasi tidak ditemukan.'} onRetry={detail.reload} />
        </div>
      </div>
    )
  }

  const saveDetail = async (event) => {
    event.preventDefault()
    setBusy('detail')
    setError('')
    setMessage('')
    setDetailErrors({})
    try {
      const payload = {
        name: detailForm.name,
        description: detailForm.description || null,
        address: detailForm.address,
        city: detailForm.city,
        province: detailForm.province || null,
        postal_code: detailForm.postal_code || null,
        latitude: Number(detailForm.latitude),
        longitude: Number(detailForm.longitude),
        phone: detailForm.phone || null,
        is_24_hours: detailForm.is_24_hours,
        facilities: detailForm.facilities ? detailForm.facilities.split(',').map((item) => item.trim()).filter(Boolean) : [],
      }
      if (!detailForm.is_24_hours) {
        payload.opening_time = detailForm.opening_time
        payload.closing_time = detailForm.closing_time
      }
      if (['draft', 'inactive'].includes(detailForm.status)) payload.status = detailForm.status
      const { data } = await api.put(`/provider/locations/${location.id}`, payload)
      setMessage(data.message)
      detail.reload()
    } catch (err) {
      setDetailErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Lokasi gagal diperbarui.'))
    } finally {
      setBusy('')
    }
  }

  const submitModeration = async () => {
    setBusy('submit')
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`/provider/locations/${location.id}/submit`)
      setMessage(data.message)
      detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Lokasi gagal diajukan.'))
    } finally {
      setBusy('')
    }
  }

  const deleteLocationNow = async () => {
    setBusy('delete-location')
    setError('')
    try {
      await api.delete(`/provider/locations/${location.id}`)
      window.location.assign('/app/provider/locations')
    } catch (err) {
      setError(apiErrorMessage(err, 'Lokasi gagal dihapus.'))
      setDeleteLocation(false)
    } finally {
      setBusy('')
    }
  }

  const openRate = (rate = null) => {
    setEditingRate(rate)
    setRateForm(
      rate
        ? {
            vehicle_type_id: rate.vehicle_type_id,
            base_price: rate.base_price,
            duration_unit_minutes: rate.duration_unit_minutes,
            additional_price: rate.additional_price,
            additional_unit_minutes: rate.additional_unit_minutes,
            capacity: rate.capacity,
            is_active: rate.is_active,
          }
        : { ...emptyRate, vehicle_type_id: availableTypes[0]?.id || '' }
    )
    setRateErrors({})
    setRateOpen(true)
  }

  const saveRate = async (event) => {
    event.preventDefault()
    setBusy('rate')
    setRateErrors({})
    setError('')
    try {
      const payload = {
        base_price: Number(rateForm.base_price),
        duration_unit_minutes: Number(rateForm.duration_unit_minutes),
        additional_price: Number(rateForm.additional_price),
        additional_unit_minutes: Number(rateForm.additional_unit_minutes),
        capacity: Number(rateForm.capacity),
        is_active: Boolean(rateForm.is_active),
      }
      if (!editingRate) payload.vehicle_type_id = Number(rateForm.vehicle_type_id)
      const { data } = editingRate
        ? await api.put(`/provider/locations/${location.id}/rates/${editingRate.id}`, payload)
        : await api.post(`/provider/locations/${location.id}/rates`, payload)
      setMessage(data.message)
      setRateOpen(false)
      rates.reload()
      detail.reload()
    } catch (err) {
      setRateErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Tarif gagal disimpan.'))
    } finally {
      setBusy('')
    }
  }

  const removeRate = async () => {
    setBusy('rate-delete')
    setError('')
    try {
      const { data } = await api.delete(`/provider/locations/${location.id}/rates/${deletingRate.id}`)
      setMessage(data.message)
      setDeletingRate(null)
      rates.reload()
      detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Tarif gagal dihapus.'))
    } finally {
      setBusy('')
    }
  }

  const generateSlots = async (event) => {
    event.preventDefault()
    setBusy('slot-generate')
    setError('')
    setMessage('')
    try {
      const { data } = await api.post(`/provider/locations/${location.id}/slots/generate`, {
        vehicle_type_id: Number(generateForm.vehicle_type_id),
        count: Number(generateForm.count),
        prefix: generateForm.prefix.trim() || undefined,
      })
      setMessage(data.message)
      slots.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Slot gagal dibuat.'))
    } finally {
      setBusy('')
    }
  }

  const openSlot = (slot) => {
    setEditingSlot(slot)
    setSlotForm({ status: slot.status, note: slot.note || '' })
  }

  const saveSlot = async (event) => {
    event.preventDefault()
    setBusy('slot')
    setError('')
    try {
      const { data } = await api.put(`/provider/locations/${location.id}/slots/${editingSlot.id}`, slotForm)
      setMessage(data.message)
      setEditingSlot(null)
      slots.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Slot gagal diperbarui.'))
    } finally {
      setBusy('')
    }
  }

  const removeSlot = async () => {
    setBusy('slot-delete')
    setError('')
    try {
      const { data } = await api.delete(`/provider/locations/${location.id}/slots/${deleteSlot.id}`)
      setMessage(data.message)
      setDeleteSlot(null)
      slots.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Slot gagal dihapus.'))
    } finally {
      setBusy('')
    }
  }

  const uploadPhoto = async (event) => {
    event.preventDefault()
    if (!photoFile) {
      setError('Pilih berkas foto terlebih dahulu.')
      return
    }
    setBusy('photo')
    setError('')
    setMessage('')
    try {
      const formData = new FormData()
      formData.append('photo', photoFile)
      if (photoCover) formData.append('is_cover', '1')
      const { data } = await api.post(`/provider/locations/${location.id}/photos`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setMessage(data.message)
      setPhotoFile(null)
      setPhotoCover(false)
      setPhotoInputKey((value) => value + 1)
      detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Foto gagal diunggah.'))
    } finally {
      setBusy('')
    }
  }

  const setCover = async (photo) => {
    setBusy(`cover-${photo.id}`)
    setError('')
    try {
      const { data } = await api.post(`/provider/locations/${location.id}/photos/${photo.id}/cover`)
      setMessage(data.message)
      detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Foto utama gagal diubah.'))
    } finally {
      setBusy('')
    }
  }

  const removePhoto = async () => {
    setBusy('photo-delete')
    setError('')
    try {
      const { data } = await api.delete(`/provider/locations/${location.id}/photos/${deletingPhoto.id}`)
      setMessage(data.message)
      setDeletingPhoto(null)
      detail.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Foto gagal dihapus.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/app/provider/locations" className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Lokasi parkir
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={location.status} labels={Object.fromEntries(Object.entries(LOCATION_STATUS).map(([key, meta]) => [key, meta.label]))} />
          {location.status !== 'approved' && (
            <Button
              className="btn-sm"
              loading={busy === 'submit'}
              onClick={submitModeration}
              disabled={location.status === 'pending' || rateItems.length === 0}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {location.status === 'pending' ? 'Menunggu moderasi' : 'Ajukan moderasi'}
            </Button>
          )}
        </div>
      </div>

      <PageHeader
        title={location.name}
        description={`${location.address}, ${location.city}. Kelola data, tarif, slot, foto, dan jam operasional di satu halaman.`}
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === 'detail' && detailForm && (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr] lg:items-start">
          <SectionCard title="Data lokasi" bodyClassName="p-5">
            <form onSubmit={saveDetail} className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama lokasi" htmlFor="manage-name" error={detailErrors.name} className="sm:col-span-2">
                <Input id="manage-name" value={detailForm.name} onChange={(event) => setDetailForm({ ...detailForm, name: event.target.value })} invalid={Boolean(detailErrors.name)} required />
              </Field>
              <Field label="Alamat" htmlFor="manage-address" error={detailErrors.address} className="sm:col-span-2">
                <Input id="manage-address" value={detailForm.address} onChange={(event) => setDetailForm({ ...detailForm, address: event.target.value })} invalid={Boolean(detailErrors.address)} required />
              </Field>
              <Field label="Kota" htmlFor="manage-city" error={detailErrors.city}>
                <Input id="manage-city" value={detailForm.city} onChange={(event) => setDetailForm({ ...detailForm, city: event.target.value })} required />
              </Field>
              <Field label="Provinsi" htmlFor="manage-province" error={detailErrors.province}>
                <Input id="manage-province" value={detailForm.province} onChange={(event) => setDetailForm({ ...detailForm, province: event.target.value })} />
              </Field>
              <Field label="Kode pos" htmlFor="manage-postal" error={detailErrors.postal_code}>
                <Input id="manage-postal" value={detailForm.postal_code} onChange={(event) => setDetailForm({ ...detailForm, postal_code: event.target.value })} />
              </Field>
              <Field label="Telepon" htmlFor="manage-phone" error={detailErrors.phone}>
                <Input id="manage-phone" value={detailForm.phone} onChange={(event) => setDetailForm({ ...detailForm, phone: event.target.value })} />
              </Field>
              <div className="sm:col-span-2">
                <Checkbox
                  label="Buka 24 jam"
                  checked={detailForm.is_24_hours}
                  onChange={(event) => setDetailForm({ ...detailForm, is_24_hours: event.target.checked })}
                />
              </div>
              {!detailForm.is_24_hours && (
                <>
                  <Field label="Jam buka" htmlFor="manage-open">
                    <Input id="manage-open" type="time" value={detailForm.opening_time} onChange={(event) => setDetailForm({ ...detailForm, opening_time: event.target.value })} />
                  </Field>
                  <Field label="Jam tutup" htmlFor="manage-close">
                    <Input id="manage-close" type="time" value={detailForm.closing_time} onChange={(event) => setDetailForm({ ...detailForm, closing_time: event.target.value })} />
                  </Field>
                </>
              )}
              <Field label="Fasilitas" htmlFor="manage-facilities" hint="Pisahkan dengan koma" className="sm:col-span-2">
                <Input id="manage-facilities" value={detailForm.facilities} onChange={(event) => setDetailForm({ ...detailForm, facilities: event.target.value })} />
              </Field>
              <Field label="Deskripsi" htmlFor="manage-description" className="sm:col-span-2">
                <Textarea id="manage-description" rows={3} value={detailForm.description} onChange={(event) => setDetailForm({ ...detailForm, description: event.target.value })} />
              </Field>
              {['draft', 'inactive'].includes(location.status) && (
                <Field label="Status" htmlFor="manage-status" hint="Pilih nonaktif untuk menyembunyikan dari pencarian." className="sm:col-span-2">
                  <Select id="manage-status" value={detailForm.status} onChange={(event) => setDetailForm({ ...detailForm, status: event.target.value })}>
                    <option value="draft">Draft</option>
                    <option value="inactive">Nonaktif</option>
                  </Select>
                </Field>
              )}
              <div className="sm:col-span-2">
                <p className="field-label">Titik peta</p>
                <MapPicker
                  latitude={detailForm.latitude}
                  longitude={detailForm.longitude}
                  onChange={({ lat, lng }) => setDetailForm({ ...detailForm, latitude: lat, longitude: lng })}
                />
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Field label="Latitude" htmlFor="manage-lat">
                    <Input id="manage-lat" type="number" step="any" value={detailForm.latitude} onChange={(event) => setDetailForm({ ...detailForm, latitude: event.target.value })} />
                  </Field>
                  <Field label="Longitude" htmlFor="manage-lng">
                    <Input id="manage-lng" type="number" step="any" value={detailForm.longitude} onChange={(event) => setDetailForm({ ...detailForm, longitude: event.target.value })} />
                  </Field>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                <Button type="submit" loading={busy === 'detail'}>
                  Simpan perubahan
                </Button>
                <a href={`/parkir/${location.slug}`} target="_blank" rel="noreferrer" className="btn btn-secondary">
                  Lihat halaman publik
                </a>
              </div>
            </form>
          </SectionCard>

          <div className="space-y-4">
            <SectionCard title="Ringkasan" bodyClassName="p-5">
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-stone-600">Status</dt>
                  <dd><StatusBadge status={location.status} labels={Object.fromEntries(Object.entries(LOCATION_STATUS).map(([key, meta]) => [key, meta.label]))} /></dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-stone-600">Tarif</dt>
                  <dd className="font-semibold text-stone-900">{location.rates?.length || 0} jenis</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-stone-600">Foto</dt>
                  <dd className="font-semibold text-stone-900">{photos.length} berkas</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-stone-600">Rating</dt>
                  <dd className="inline-flex items-center gap-1 font-semibold text-stone-900">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {Number(location.rating_avg || 0).toFixed(1)} ({location.reviews_count || 0})
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-stone-600">Jam</dt>
                  <dd className="text-right font-medium text-stone-800">
                    {location.is_24_hours ? '24 jam' : `${formatClock(location.opening_time)} - ${formatClock(location.closing_time)}`}
                  </dd>
                </div>
              </dl>
            </SectionCard>

            <SectionCard title="Alur moderasi" bodyClassName="p-5">
              <ol className="space-y-3 text-sm text-stone-600">
                <li>1. Lengkapi minimal satu tarif kendaraan.</li>
                <li>2. Unggah foto dan atur jam operasional.</li>
                <li>3. Ajukan moderasi. Admin meninjau sebelum lokasi tayang.</li>
              </ol>
              {location.status === 'rejected' && (
                <Alert variant="error" className="mt-3">
                  Lokasi ditolak. Periksa data dan ajukan kembali setelah diperbaiki.
                </Alert>
              )}
              <Button variant="ghost" className="mt-4 w-full text-rose-700 hover:bg-rose-50" onClick={() => setDeleteLocation(true)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Hapus lokasi
              </Button>
            </SectionCard>
          </div>
        </div>
      )}

      {tab === 'rates' && (
        <SectionCard
          title="Tarif kendaraan"
          description="Satu tarif per jenis kendaraan. Kapasitas menentukan ketersediaan slot."
          actions={
            <Button className="btn-sm" onClick={() => openRate()} disabled={availableTypes.length === 0}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Tambah tarif
            </Button>
          }
          bodyClassName="p-0"
        >
          {rates.loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-12 animate-pulse rounded bg-stone-100" />
              ))}
            </div>
          ) : rateItems.length === 0 ? (
            <EmptyState
              icon={Clock3}
              title="Belum ada tarif"
              description="Tambahkan tarif untuk setiap jenis kendaraan yang dilayani. Lokasi tidak dapat diajukan tanpa tarif."
              action={<Button onClick={() => openRate()}>Tambah tarif</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th scope="col">Kendaraan</th>
                    <th scope="col">Tarif dasar</th>
                    <th scope="col">Tarif tambahan</th>
                    <th scope="col">Kapasitas</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rateItems.map((rate) => (
                    <tr key={rate.id}>
                      <td className="font-semibold text-stone-900">{rate.vehicle_type?.name || '-'}</td>
                      <td>
                        {formatCurrency(rate.base_price)}
                        <span className="block text-xs text-stone-500">per {durationLabel(rate.duration_unit_minutes)}</span>
                      </td>
                      <td>
                        {formatCurrency(rate.additional_price)}
                        <span className="block text-xs text-stone-500">per {durationLabel(rate.additional_unit_minutes)}</span>
                      </td>
                      <td>{rate.capacity}</td>
                      <td>
                        <StatusBadge status={rate.is_active ? 'active' : 'inactive'} labels={{ active: 'Aktif', inactive: 'Nonaktif' }} />
                      </td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" className="btn-sm" onClick={() => openRate(rate)} aria-label={`Ubah tarif ${rate.vehicle_type?.name}`}>
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" className="btn-sm text-rose-700 hover:bg-rose-50" onClick={() => setDeletingRate(rate)} aria-label={`Hapus tarif ${rate.vehicle_type?.name}`}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {tab === 'slots' && (
        <div className="space-y-4">
          <SectionCard title="Buat slot" description="Slot fisik membantu penataan lokasi dan tidak mengubah kapasitas tarif." bodyClassName="p-5">
            {types.length === 0 ? (
              <p className="text-sm text-stone-600">Jenis kendaraan belum tersedia.</p>
            ) : (
              <form onSubmit={generateSlots} className="grid gap-3 sm:grid-cols-[1fr_120px_140px_auto]">
                <Field label="Jenis kendaraan" htmlFor="slot-type">
                  <Select
                    id="slot-type"
                    value={generateForm.vehicle_type_id}
                    onChange={(event) => setGenerateForm({ ...generateForm, vehicle_type_id: event.target.value })}
                    required
                  >
                    <option value="">Pilih jenis</option>
                    {types.map((type) => (
                      <option key={type.id} value={type.id}>{type.name}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Jumlah" htmlFor="slot-count">
                  <Input id="slot-count" type="number" min="1" max="500" value={generateForm.count} onChange={(event) => setGenerateForm({ ...generateForm, count: event.target.value })} required />
                </Field>
                <Field label="Prefix" htmlFor="slot-prefix" hint="Opsional">
                  <Input id="slot-prefix" value={generateForm.prefix} onChange={(event) => setGenerateForm({ ...generateForm, prefix: event.target.value.toUpperCase() })} maxLength={8} placeholder="CAR" />
                </Field>
                <div className="flex items-end">
                  <Button type="submit" loading={busy === 'slot-generate'} disabled={!generateForm.vehicle_type_id}>
                    Buat slot
                  </Button>
                </div>
              </form>
            )}
          </SectionCard>

          <SectionCard title="Daftar slot" bodyClassName="p-0">
            {slots.loading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="h-10 animate-pulse rounded bg-stone-100" />
                ))}
              </div>
            ) : slotItems.length === 0 ? (
              <EmptyState icon={MapPin} title="Belum ada slot" description="Buat slot untuk memetakan posisi kendaraan di lokasi." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th scope="col">Kode</th>
                      <th scope="col">Kendaraan</th>
                      <th scope="col">Status</th>
                      <th scope="col">Catatan</th>
                      <th scope="col" className="text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slotItems.map((slot) => (
                      <tr key={slot.id}>
                        <td className="font-semibold text-stone-900">{slot.slot_code}</td>
                        <td>{slot.vehicle_type || '-'}</td>
                        <td>
                          <StatusBadge status={slot.status} labels={Object.fromEntries(Object.entries(SLOT_STATUS).map(([key, meta]) => [key, meta.label]))} />
                        </td>
                        <td className="text-xs text-stone-600">{slot.note || '-'}</td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" className="btn-sm" onClick={() => openSlot(slot)} aria-label={`Ubah slot ${slot.slot_code}`}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button variant="ghost" className="btn-sm text-rose-700 hover:bg-rose-50" onClick={() => setDeleteSlot(slot)} aria-label={`Hapus slot ${slot.slot_code}`}>
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {tab === 'photos' && (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr] lg:items-start">
          <SectionCard title="Galeri foto" description="Foto utama ditampilkan pada kartu pencarian dan halaman publik." bodyClassName="p-5">
            {photos.length === 0 ? (
              <EmptyState icon={Camera} title="Belum ada foto" description="Unggah minimal satu foto agar pengguna mengenali lokasi." />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {photos.map((photo) => (
                  <figure key={photo.id} className={clsx('overflow-hidden rounded-xl ring-1', photo.is_cover ? 'ring-brand-600' : 'ring-stone-200')}>
                    <img src={photo.url} alt="Foto lokasi" className="h-40 w-full object-cover" loading="lazy" />
                    <figcaption className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2">
                      <span className="text-xs font-semibold text-stone-700">{photo.is_cover ? 'Foto utama' : 'Foto galeri'}</span>
                      <div className="flex items-center gap-1">
                        {!photo.is_cover && (
                          <Button variant="ghost" className="btn-sm" loading={busy === `cover-${photo.id}`} onClick={() => setCover(photo)}>
                            Jadikan utama
                          </Button>
                        )}
                        <Button variant="ghost" className="btn-sm text-rose-700 hover:bg-rose-50" onClick={() => setDeletingPhoto(photo)} aria-label="Hapus foto">
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Unggah foto" bodyClassName="p-5">
            <form onSubmit={uploadPhoto} className="space-y-3">
              <Field label="Berkas foto" htmlFor="photo-file" hint="JPG, PNG, atau WEBP maksimal 5 MB.">
                <Input key={photoInputKey} id="photo-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPhotoFile(event.target.files?.[0] || null)} required />
              </Field>
              <Checkbox label="Jadikan foto utama" checked={photoCover} onChange={(event) => setPhotoCover(event.target.checked)} />
              <Button type="submit" loading={busy === 'photo'} className="w-full">
                <ImagePlus className="h-4 w-4" aria-hidden="true" /> Unggah foto
              </Button>
            </form>
          </SectionCard>
        </div>
      )}

      {tab === 'hours' && <HoursEditor location={location} onSaved={detail.reload} />}

      <Modal
        open={rateOpen}
        onClose={() => setRateOpen(false)}
        title={editingRate ? 'Ubah tarif' : 'Tambah tarif'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRateOpen(false)} disabled={busy === 'rate'}>
              Batal
            </Button>
            <Button type="submit" form="rate-form" loading={busy === 'rate'}>
              Simpan tarif
            </Button>
          </>
        }
      >
        <form id="rate-form" onSubmit={saveRate} className="grid gap-4 sm:grid-cols-2">
          <Field label="Jenis kendaraan" htmlFor="rate-type" error={rateErrors.vehicle_type_id} className="sm:col-span-2">
            <Select id="rate-type" value={rateForm.vehicle_type_id} onChange={(event) => setRateForm({ ...rateForm, vehicle_type_id: event.target.value })} disabled={Boolean(editingRate)} required>
              <option value="">Pilih jenis kendaraan</option>
              {(editingRate ? types : availableTypes).map((type) => (
                <option key={type.id} value={type.id}>{type.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Tarif dasar (Rp)" htmlFor="rate-base" error={rateErrors.base_price}>
            <Input id="rate-base" type="number" min="0" value={rateForm.base_price} onChange={(event) => setRateForm({ ...rateForm, base_price: event.target.value })} required />
          </Field>
          <Field label="Satuan dasar (menit)" htmlFor="rate-unit" error={rateErrors.duration_unit_minutes}>
            <Input id="rate-unit" type="number" min="15" max="1440" value={rateForm.duration_unit_minutes} onChange={(event) => setRateForm({ ...rateForm, duration_unit_minutes: event.target.value })} required />
          </Field>
          <Field label="Tarif tambahan (Rp)" htmlFor="rate-additional" error={rateErrors.additional_price}>
            <Input id="rate-additional" type="number" min="0" value={rateForm.additional_price} onChange={(event) => setRateForm({ ...rateForm, additional_price: event.target.value })} />
          </Field>
          <Field label="Satuan tambahan (menit)" htmlFor="rate-additional-unit" error={rateErrors.additional_unit_minutes}>
            <Input id="rate-additional-unit" type="number" min="15" max="1440" value={rateForm.additional_unit_minutes} onChange={(event) => setRateForm({ ...rateForm, additional_unit_minutes: event.target.value })} />
          </Field>
          <Field label="Kapasitas" htmlFor="rate-capacity" error={rateErrors.capacity} className="sm:col-span-2" hint="Jumlah slot yang dapat dipesan untuk jenis kendaraan ini.">
            <Input id="rate-capacity" type="number" min="0" value={rateForm.capacity} onChange={(event) => setRateForm({ ...rateForm, capacity: event.target.value })} required />
          </Field>
          <div className="sm:col-span-2">
            <Checkbox label="Tarif aktif" checked={rateForm.is_active} onChange={(event) => setRateForm({ ...rateForm, is_active: event.target.checked })} />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editingSlot)}
        onClose={() => setEditingSlot(null)}
        title={`Ubah slot ${editingSlot?.slot_code || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingSlot(null)} disabled={busy === 'slot'}>
              Batal
            </Button>
            <Button type="submit" form="slot-form" loading={busy === 'slot'}>
              Simpan
            </Button>
          </>
        }
      >
        <form id="slot-form" onSubmit={saveSlot} className="space-y-4">
          <Field label="Status slot" htmlFor="slot-status">
            <Select id="slot-status" value={slotForm.status} onChange={(event) => setSlotForm({ ...slotForm, status: event.target.value })}>
              {Object.entries(SLOT_STATUS).map(([value, meta]) => (
                <option key={value} value={value}>{meta.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Catatan" htmlFor="slot-note">
            <Textarea id="slot-note" rows={3} maxLength={255} value={slotForm.note} onChange={(event) => setSlotForm({ ...slotForm, note: event.target.value })} />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(deletingRate)} onClose={() => setDeletingRate(null)} onConfirm={removeRate} loading={busy === 'rate-delete'} title="Hapus tarif" description="Tarif yang sudah dipakai reservasi tidak dapat dihapus; nonaktifkan sebagai gantinya." confirmLabel="Hapus tarif" />
      <ConfirmDialog open={Boolean(deleteSlot)} onClose={() => setDeleteSlot(null)} onConfirm={removeSlot} loading={busy === 'slot-delete'} title="Hapus slot" description={deleteSlot ? `Slot ${deleteSlot.slot_code} akan dihapus.` : ''} confirmLabel="Hapus slot" />
      <ConfirmDialog open={Boolean(deletingPhoto)} onClose={() => setDeletingPhoto(null)} onConfirm={removePhoto} loading={busy === 'photo-delete'} title="Hapus foto" description="Foto akan dihapus dari galeri lokasi." confirmLabel="Hapus foto" />
      <ConfirmDialog open={deleteLocation} onClose={() => setDeleteLocation(false)} onConfirm={deleteLocationNow} loading={busy === 'delete-location'} title="Hapus lokasi" description="Lokasi yang masih memiliki reservasi berjalan tidak dapat dihapus." confirmLabel="Hapus lokasi" />
    </div>
  )
}
