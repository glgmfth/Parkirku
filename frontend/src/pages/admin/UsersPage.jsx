import { useState } from 'react'
import { Pencil, Search, Trash2, Users } from 'lucide-react'
import {
  Alert,
  Button,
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
import { ROLE_LABELS, formatDateTime } from '../../lib/format'

const roleOptions = Object.entries(ROLE_LABELS)

export default function UsersPage() {
  useDocumentTitle('Pengguna')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const list = useList('/admin/users', {
    per_page: 12,
    ...(role ? { role } : {}),
    ...(status ? { status } : {}),
  })
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', phone: '', status: 'active' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const apply = (event) => {
    event.preventDefault()
    list.resetParams({
      per_page: 12,
      ...(role ? { role } : {}),
      ...(status ? { status } : {}),
      ...(q.trim() ? { q: q.trim() } : {}),
    })
  }

  const openEdit = (user) => {
    setEditing(user)
    setForm({ name: user.name, phone: user.phone || '', status: user.status })
    setFieldErrors({})
    setError('')
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const { data } = await api.put(`/admin/users/${editing.id}`, {
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        status: form.status,
      })
      setMessage(data.message)
      setEditing(null)
      list.reload()
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Data pengguna gagal disimpan.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.delete(`/admin/users/${deleting.id}`)
      setMessage(data.message)
      setDeleting(null)
      list.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Akun pengguna gagal dihapus.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengguna platform"
        description="Cari akun berdasarkan role, status, atau kata kunci. Perubahan status langsung memengaruhi akses masuk akun."
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && !editing && <Alert variant="error">{error}</Alert>}

      <form onSubmit={apply} className="card p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_180px_170px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Nama, email, atau telepon" aria-label="Cari pengguna" className="pl-10" />
          </div>
          <Select value={role} onChange={(event) => setRole(event.target.value)} aria-label="Filter role">
            <option value="">Semua role</option>
            {roleOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status">
            <option value="">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
            <option value="suspended">Ditangguhkan</option>
          </Select>
          <Button type="submit" variant="secondary">
            Terapkan
          </Button>
        </div>
      </form>

      <div className="card overflow-hidden">
        {list.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : list.error ? (
          <div className="p-4">
            <Alert variant="error">{list.error}</Alert>
          </div>
        ) : list.items.length === 0 ? (
          <EmptyState icon={Users} title="Pengguna tidak ditemukan" description="Ubah filter role, status, atau kata kunci pencarian." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Pengguna</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Aktivitas</th>
                  <th scope="col">Terdaftar</th>
                  <th scope="col" className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <p className="font-semibold text-stone-900">{user.name}</p>
                      <p className="text-xs text-stone-500">{user.email}</p>
                      {user.phone && <p className="text-xs text-stone-500">{user.phone}</p>}
                    </td>
                    <td>
                      <p className="font-medium text-stone-800">{ROLE_LABELS[user.role] || user.role}</p>
                      {user.provider?.business_name && <p className="text-xs text-stone-500">{user.provider.business_name}</p>}
                    </td>
                    <td>
                      <StatusBadge
                        status={user.status}
                        labels={{ active: 'Aktif', inactive: 'Nonaktif', suspended: 'Ditangguhkan' }}
                      />
                    </td>
                    <td className="text-xs text-stone-600">
                      {user.bookings_count != null ? `${user.bookings_count} reservasi` : null}
                      {user.vehicles_count != null ? `, ${user.vehicles_count} kendaraan` : null}
                    </td>
                    <td className="text-xs text-stone-600">{formatDateTime(user.created_at)}</td>
                    <td className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" className="btn-sm" onClick={() => openEdit(user)} aria-label={`Ubah ${user.name}`}>
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          className="btn-sm text-rose-700 hover:bg-rose-50"
                          onClick={() => setDeleting(user)}
                          aria-label={`Hapus ${user.name}`}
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
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Ubah pengguna"
        description={editing ? `${editing.email}, role ${ROLE_LABELS[editing.role] || editing.role}` : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" form="user-form" loading={saving}>
              Simpan
            </Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <form id="user-form" onSubmit={save} className="space-y-4">
          <Field label="Nama" htmlFor="admin-user-name" error={fieldErrors.name}>
            <Input
              id="admin-user-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              invalid={Boolean(fieldErrors.name)}
              required
              maxLength={100}
            />
          </Field>
          <Field label="Telepon" htmlFor="admin-user-phone" error={fieldErrors.phone}>
            <Input
              id="admin-user-phone"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              maxLength={20}
            />
          </Field>
          <Field label="Status akun" htmlFor="admin-user-status" error={fieldErrors.status} hint="Status nonaktif atau ditangguhkan mencabut token akses akun.">
            <Select id="admin-user-status" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
              <option value="suspended">Ditangguhkan</option>
            </Select>
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        title="Hapus akun pengguna"
        description={
          deleting
            ? `Akun ${deleting.name} akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
        confirmLabel="Hapus akun"
      />
    </div>
  )
}
