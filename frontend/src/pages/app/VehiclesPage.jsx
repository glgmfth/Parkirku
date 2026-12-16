import { useState } from 'react'
import { Car, CheckCircle2, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { Alert, Button, Checkbox, ConfirmDialog, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select } from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useFetch } from '../../lib/hooks'

const emptyForm = {
  vehicle_type_id: '',
  brand: '',
  model: '',
  color: '',
  plate_number: '',
  is_primary: false,
}

export default function VehiclesPage() {
  const vehicles = useFetch('/vehicles')
  const vehicleTypes = useFetch('/vehicle-types')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const items = vehicles.data?.data || []
  const types = vehicleTypes.data?.data || []

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, vehicle_type_id: types[0]?.id || '' })
    setFieldErrors({})
    setError('')
    setFormOpen(true)
  }

  const openEdit = (vehicle) => {
    setEditing(vehicle)
    setForm({
      vehicle_type_id: vehicle.vehicle_type_id,
      brand: vehicle.brand || '',
      model: vehicle.model || '',
      color: vehicle.color || '',
      plate_number: vehicle.plate_number || '',
      is_primary: Boolean(vehicle.is_primary),
    })
    setFieldErrors({})
    setError('')
    setFormOpen(true)
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const payload = { ...form, vehicle_type_id: Number(form.vehicle_type_id) }
      const { data } = editing
        ? await api.put(`/vehicles/${editing.id}`, payload)
        : await api.post('/vehicles', payload)
      setMessage(data.message)
      setFormOpen(false)
      vehicles.reload()
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Kendaraan gagal disimpan.'))
    } finally {
      setSaving(false)
    }
  }

  const setPrimary = async (vehicle) => {
    setBusyId(vehicle.id)
    setError('')
    try {
      const { data } = await api.post(`/vehicles/${vehicle.id}/primary`)
      setMessage(data.message)
      vehicles.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Kendaraan utama gagal diubah.'))
    } finally {
      setBusyId(null)
    }
  }

  const remove = async () => {
    setBusyId(deleting.id)
    setError('')
    try {
      const { data } = await api.delete(`/vehicles/${deleting.id}`)
      setMessage(data.message)
      setDeleting(null)
      vehicles.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Kendaraan gagal dihapus.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kendaraan saya"
        description="Simpan kendaraan agar pembuatan reservasi lebih cepat. Satu kendaraan ditandai sebagai utama."
        actions={
          <Button onClick={openCreate} disabled={types.length === 0}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Tambah kendaraan
          </Button>
        }
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {vehicles.loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="card h-44 animate-pulse bg-stone-100" aria-hidden="true" />
          ))}
        </div>
      ) : vehicles.error ? (
        <div className="card">
          <ErrorState message={vehicles.error} onRetry={vehicles.reload} />
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Car}
            title="Belum ada kendaraan"
            description="Tambahkan kendaraan pertama Anda. Nomor polisi dan jenis kendaraan dipakai untuk menghitung tarif."
            action={<Button onClick={openCreate}>Tambah kendaraan</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((vehicle) => (
            <article key={vehicle.id} className="card overflow-hidden">
              <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="plate">{vehicle.plate_number}</span>
                    {vehicle.is_primary && (
                      <span className="badge bg-brand-50 text-brand-800 ring-1 ring-brand-200">
                        <Star className="h-3 w-3" aria-hidden="true" /> Utama
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-bold text-stone-900">
                    {[vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'Kendaraan'}
                  </p>
                  <p className="text-xs text-stone-600">
                    {vehicle.vehicle_type?.name || 'Jenis kendaraan'} {vehicle.color ? `, ${vehicle.color}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" className="btn-sm" onClick={() => openEdit(vehicle)} aria-label={`Ubah ${vehicle.plate_number}`}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    className="btn-sm text-rose-700 hover:bg-rose-50"
                    onClick={() => setDeleting(vehicle)}
                    aria-label={`Hapus ${vehicle.plate_number}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 bg-stone-50/70 px-5 py-3">
                <p className="text-xs text-stone-600">Ditambahkan {vehicle.created_at ? new Date(vehicle.created_at).toLocaleDateString('id-ID') : '-'}</p>
                {vehicle.is_primary ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Dipakai sebagai default
                  </span>
                ) : (
                  <Button variant="secondary" className="btn-sm" loading={busyId === vehicle.id} onClick={() => setPrimary(vehicle)}>
                    Jadikan utama
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Ubah kendaraan' : 'Tambah kendaraan'}
        description="Nomor polisi disimpan dalam format huruf kapital dan spasi tunggal."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" form="vehicle-form" loading={saving}>
              Simpan kendaraan
            </Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <form id="vehicle-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label="Jenis kendaraan" htmlFor="vehicle-type" error={fieldErrors.vehicle_type_id} className="sm:col-span-2">
            <Select
              id="vehicle-type"
              value={form.vehicle_type_id}
              onChange={(event) => setForm({ ...form, vehicle_type_id: event.target.value })}
              invalid={Boolean(fieldErrors.vehicle_type_id)}
              required
            >
              <option value="">Pilih jenis kendaraan</option>
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Nomor polisi" htmlFor="plate" error={fieldErrors.plate_number} hint="Contoh: B 1234 XYZ">
            <Input
              id="plate"
              value={form.plate_number}
              onChange={(event) => setForm({ ...form, plate_number: event.target.value.toUpperCase() })}
              invalid={Boolean(fieldErrors.plate_number)}
              required
              maxLength={20}
            />
          </Field>
          <Field label="Warna" htmlFor="color" error={fieldErrors.color}>
            <Input
              id="color"
              value={form.color}
              onChange={(event) => setForm({ ...form, color: event.target.value })}
              invalid={Boolean(fieldErrors.color)}
              required
              maxLength={30}
            />
          </Field>
          <Field label="Merek" htmlFor="brand" error={fieldErrors.brand}>
            <Input
              id="brand"
              value={form.brand}
              onChange={(event) => setForm({ ...form, brand: event.target.value })}
              invalid={Boolean(fieldErrors.brand)}
              required
              maxLength={50}
            />
          </Field>
          <Field label="Model" htmlFor="model" error={fieldErrors.model}>
            <Input
              id="model"
              value={form.model}
              onChange={(event) => setForm({ ...form, model: event.target.value })}
              invalid={Boolean(fieldErrors.model)}
              required
              maxLength={50}
            />
          </Field>
          <div className="sm:col-span-2">
            <Checkbox
              label="Jadikan kendaraan utama"
              checked={form.is_primary}
              onChange={(event) => setForm({ ...form, is_primary: event.target.checked })}
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busyId === deleting?.id}
        title="Hapus kendaraan"
        description={deleting ? `Kendaraan ${deleting.plate_number} akan dihapus dari akun Anda.` : ''}
        confirmLabel="Hapus kendaraan"
      />
    </div>
  )
}
