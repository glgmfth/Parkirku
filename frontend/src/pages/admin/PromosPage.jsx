import { useState } from 'react'
import { Pencil, Plus, Search, Tag, Trash2 } from 'lucide-react'
import {
  Alert,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
} from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useDocumentTitle, useList } from '../../lib/hooks'
import { formatCurrency, formatDateTime, toDateTimeInput } from '../../lib/format'

const emptyForm = {
  code: '',
  name: '',
  type: 'percentage',
  value: 10,
  max_discount: '',
  min_transaction: 0,
  quota: '',
  starts_at: '',
  ends_at: '',
  is_active: true,
}

export default function PromosPage() {
  useDocumentTitle('Promo')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const list = useList('/admin/promos', { per_page: 10, ...(status ? { status } : {}) })
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const apply = (event) => {
    event.preventDefault()
    list.resetParams({ per_page: 10, ...(status ? { status } : {}), ...(q.trim() ? { q: q.trim() } : {}) })
  }

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setFieldErrors({})
    setError('')
    setOpen(true)
  }

  const openEdit = (promo) => {
    setEditing(promo)
    setForm({
      code: promo.code,
      name: promo.name,
      type: promo.type,
      value: promo.value,
      max_discount: promo.max_discount ?? '',
      min_transaction: promo.min_transaction ?? 0,
      quota: promo.quota ?? '',
      starts_at: promo.starts_at ? toDateTimeInput(new Date(promo.starts_at)) : '',
      ends_at: promo.ends_at ? toDateTimeInput(new Date(promo.ends_at)) : '',
      is_active: Boolean(promo.is_active),
    })
    setFieldErrors({})
    setError('')
    setOpen(true)
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        type: form.type,
        value: Number(form.value),
        max_discount: form.max_discount === '' ? null : Number(form.max_discount),
        min_transaction: Number(form.min_transaction || 0),
        quota: form.quota === '' ? null : Number(form.quota),
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        is_active: Boolean(form.is_active),
      }
      const { data } = editing ? await api.put(`/admin/promos/${editing.id}`, payload) : await api.post('/admin/promos', payload)
      setMessage(data.message)
      setOpen(false)
      list.reload()
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Promo gagal disimpan.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.delete(`/admin/promos/${deleting.id}`)
      setMessage(data.message)
      setDeleting(null)
      list.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Promo gagal dihapus.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Promo"
        description="Buat kode promo persentase atau nominal tetap. Kuota dan masa berlaku diperiksa saat reservasi dibuat."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Tambah promo
          </Button>
        }
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && !open && <Alert variant="error">{error}</Alert>}

      <form onSubmit={apply} className="card p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Kode atau nama promo" aria-label="Cari promo" className="pl-10" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status promo" className="sm:w-48">
            <option value="">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
            <option value="expired">Kedaluwarsa</option>
          </Select>
          <Button type="submit" variant="secondary">
            Terapkan
          </Button>
        </div>
      </form>

      <div className="card overflow-hidden">
        {list.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : list.error ? (
          <div className="p-4">
            <Alert variant="error">{list.error}</Alert>
          </div>
        ) : list.items.length === 0 ? (
          <EmptyState
            icon={Tag}
            title="Belum ada promo"
            description="Promo yang aktif dapat dipakai pengguna pada formulir reservasi. Kuota kosong berarti tanpa batas pemakaian."
            action={<Button onClick={openCreate}>Tambah promo</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Promo</th>
                  <th scope="col">Nilai</th>
                  <th scope="col">Syarat</th>
                  <th scope="col">Pemakaian</th>
                  <th scope="col">Masa berlaku</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((promo) => (
                  <tr key={promo.id}>
                    <td>
                      <span className="plate">{promo.code}</span>
                      <p className="mt-1 text-xs text-stone-600">{promo.name}</p>
                    </td>
                    <td className="font-semibold text-stone-900">
                      {promo.type === 'percentage' ? `${promo.value}%` : formatCurrency(promo.value)}
                      {promo.max_discount && (
                        <span className="block text-xs font-normal text-stone-500">Maks {formatCurrency(promo.max_discount)}</span>
                      )}
                    </td>
                    <td className="text-xs text-stone-600">
                      Min {formatCurrency(promo.min_transaction)}
                    </td>
                    <td className="text-xs text-stone-600">
                      {promo.used_count} dipakai
                      {promo.quota != null ? ` dari ${promo.quota}` : ', tanpa kuota'}
                    </td>
                    <td className="text-xs text-stone-600">
                      <p>{promo.starts_at ? formatDateTime(promo.starts_at) : 'Langsung'}</p>
                      <p>sampai {promo.ends_at ? formatDateTime(promo.ends_at) : 'tanpa batas'}</p>
                    </td>
                    <td>
                      <StatusBadge
                        status={promo.is_active ? 'active' : 'inactive'}
                        labels={{ active: 'Aktif', inactive: 'Nonaktif' }}
                      />
                      {promo.is_active && !promo.is_valid && <p className="mt-1 text-[10px] text-amber-700">Di luar masa berlaku</p>}
                    </td>
                    <td className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" className="btn-sm" onClick={() => openEdit(promo)} aria-label={`Ubah promo ${promo.code}`}>
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          className="btn-sm text-rose-700 hover:bg-rose-50"
                          onClick={() => setDeleting(promo)}
                          aria-label={`Hapus promo ${promo.code}`}
                        >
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
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Ubah promo' : 'Tambah promo'}
        description="Kode promo tidak membedakan huruf besar dan kecil saat divalidasi."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" form="promo-form" loading={saving}>
              Simpan promo
            </Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <form id="promo-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label="Kode promo" htmlFor="promo-code" error={fieldErrors.code}>
            <Input
              id="promo-code"
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
              invalid={Boolean(fieldErrors.code)}
              required
              maxLength={30}
              placeholder="HEMAT10"
            />
          </Field>
          <Field label="Nama promo" htmlFor="promo-name" error={fieldErrors.name}>
            <Input
              id="promo-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              invalid={Boolean(fieldErrors.name)}
              required
              maxLength={100}
            />
          </Field>
          <Field label="Jenis potongan" htmlFor="promo-type" error={fieldErrors.type}>
            <Select id="promo-type" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>
              <option value="percentage">Persentase</option>
              <option value="fixed">Nominal tetap</option>
            </Select>
          </Field>
          <Field
            label={form.type === 'percentage' ? 'Persentase (%)' : 'Nominal (Rp)'}
            htmlFor="promo-value"
            error={fieldErrors.value}
            hint={form.type === 'percentage' ? 'Nilai 1 sampai 100.' : 'Potongan langsung pada total.'}
          >
            <Input
              id="promo-value"
              type="number"
              min="1"
              max={form.type === 'percentage' ? 100 : 10000000}
              value={form.value}
              onChange={(event) => setForm({ ...form, value: event.target.value })}
              invalid={Boolean(fieldErrors.value)}
              required
            />
          </Field>
          <Field label="Batas potongan (Rp)" htmlFor="promo-max" error={fieldErrors.max_discount} hint="Opsional, berlaku untuk promo persentase.">
            <Input
              id="promo-max"
              type="number"
              min="1"
              value={form.max_discount}
              onChange={(event) => setForm({ ...form, max_discount: event.target.value })}
              invalid={Boolean(fieldErrors.max_discount)}
            />
          </Field>
          <Field label="Minimum transaksi (Rp)" htmlFor="promo-min" error={fieldErrors.min_transaction}>
            <Input
              id="promo-min"
              type="number"
              min="0"
              value={form.min_transaction}
              onChange={(event) => setForm({ ...form, min_transaction: event.target.value })}
              invalid={Boolean(fieldErrors.min_transaction)}
            />
          </Field>
          <Field label="Kuota pemakaian" htmlFor="promo-quota" error={fieldErrors.quota} hint="Kosongkan untuk tanpa batas.">
            <Input
              id="promo-quota"
              type="number"
              min="1"
              value={form.quota}
              onChange={(event) => setForm({ ...form, quota: event.target.value })}
              invalid={Boolean(fieldErrors.quota)}
            />
          </Field>
          <Field label="Mulai berlaku" htmlFor="promo-start" error={fieldErrors.starts_at} hint="Kosongkan untuk langsung berlaku.">
            <Input
              id="promo-start"
              type="datetime-local"
              value={form.starts_at}
              onChange={(event) => setForm({ ...form, starts_at: event.target.value })}
              invalid={Boolean(fieldErrors.starts_at)}
            />
          </Field>
          <Field label="Berakhir" htmlFor="promo-end" error={fieldErrors.ends_at} hint="Kosongkan untuk tanpa batas waktu.">
            <Input
              id="promo-end"
              type="datetime-local"
              value={form.ends_at}
              onChange={(event) => setForm({ ...form, ends_at: event.target.value })}
              invalid={Boolean(fieldErrors.ends_at)}
            />
          </Field>
          <div className="sm:col-span-2">
            <Checkbox
              label="Promo aktif"
              checked={form.is_active}
              onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        title="Hapus promo"
        description={
          deleting
            ? `Promo ${deleting.code} akan dihapus. Jika sudah pernah dipakai, promo hanya dinonaktifkan.`
            : ''
        }
        confirmLabel="Hapus promo"
      />
    </div>
  )
}
