import { useState } from 'react'
import { Mail, Pencil, Phone, Plus, RefreshCw, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
} from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useDocumentTitle, useFetch } from '../../lib/hooks'
import { formatDateTime, initials } from '../../lib/format'
import { useAuthStore } from '../../stores/authStore'

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  password: '',
  password_confirmation: '',
  status: 'active',
}

export default function AdminsPage() {
  useDocumentTitle('Akun administrator')
  const currentUser = useAuthStore((s) => s.user)
  const admins = useFetch('/admin/admins')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const items = admins.data?.data || []
  const editingSelf = editing && currentUser?.id === editing.id

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setFieldErrors({})
    setError('')
    setOpen(true)
  }

  const openEdit = (admin) => {
    setEditing(admin)
    setForm({
      name: admin.name || '',
      email: admin.email || '',
      phone: admin.phone || '',
      password: '',
      password_confirmation: '',
      status: admin.status || 'active',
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
      let response
      if (editing) {
        response = await api.put(`/admin/admins/${editing.id}`, {
          name: form.name.trim(),
          phone: form.phone.trim(),
          ...(editingSelf ? {} : { status: form.status }),
        })
      } else {
        response = await api.post('/admin/admins', {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          password: form.password,
          password_confirmation: form.password_confirmation,
        })
      }
      setMessage(response.data.message)
      setOpen(false)
      admins.reload()
    } catch (err) {
      setFieldErrors(apiFieldErrors(err))
      setError(apiErrorMessage(err, 'Akun administrator gagal disimpan.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.delete(`/admin/admins/${deleting.id}`)
      setMessage(data.message)
      setDeleting(null)
      admins.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Akun administrator gagal dihapus.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Sistem"
        title="Akun administrator"
        description="Kelola akun administrator platform. Setiap admin dapat memverifikasi provider, memoderasi lokasi, dan mengatur operasional."
        actions={
          <>
            <Button variant="secondary" onClick={admins.reload} loading={admins.loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Muat ulang
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Tambah admin
            </Button>
          </>
        }
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && !open && (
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

      <div className="rounded-xl bg-stone-100 px-4 py-3 text-xs leading-relaxed text-stone-600">
        Akun nonaktif atau ditangguhkan langsung kehilangan akses masuk. Minimal satu akun administrator harus tetap
        aktif. Tindakan penambahan, perubahan, dan penghapusan dicatat di audit log.
      </div>

      <div className="card overflow-hidden">
        <DataTable
          caption="Daftar akun administrator"
          columns={[
            {
              label: 'Administrator',
              render: (row) => (
                <div className="flex min-w-[200px] items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-sm font-extrabold text-brand-800">
                    {initials(row.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-stone-900">
                      {row.name}
                      {currentUser?.id === row.id && (
                        <span className="ml-2 rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                          Anda
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-stone-600">
                      <Mail className="h-3 w-3 shrink-0" aria-hidden="true" /> {row.email}
                    </p>
                    {row.phone && (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-600">
                        <Phone className="h-3 w-3 shrink-0" aria-hidden="true" /> {row.phone}
                      </p>
                    )}
                  </div>
                </div>
              ),
            },
            {
              label: 'Status',
              render: (row) => (
                <StatusBadge
                  status={row.status}
                  labels={{ active: 'Aktif', inactive: 'Nonaktif', suspended: 'Ditangguhkan' }}
                />
              ),
            },
            {
              label: 'Dibuat',
              render: (row) => <span className="text-xs text-stone-600">{formatDateTime(row.created_at)}</span>,
            },
            {
              label: '',
              className: 'text-right',
              render: (row) => (
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    className="btn-sm"
                    onClick={() => openEdit(row)}
                    aria-label={`Ubah akun ${row.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Ubah
                  </Button>
                  {currentUser?.id !== row.id && (
                    <Button
                      variant="ghost"
                      className="btn-sm text-rose-700 hover:bg-rose-50"
                      onClick={() => setDeleting(row)}
                      aria-label={`Hapus akun ${row.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Hapus
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
          rows={items}
          loading={admins.loading}
          error={admins.error}
          onRetry={admins.reload}
          empty={
            <EmptyState
              icon={ShieldCheck}
              title="Belum ada akun administrator"
              description="Tambahkan akun admin pertama untuk membantu operasional platform."
              action={<Button onClick={openCreate}>Tambah admin</Button>}
            />
          }
        />
      </div>

      {items.length <= 1 && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800 ring-1 ring-amber-200">
          Saat ini hanya ada satu akun administrator. Tambahkan akun lain sebelum menonaktifkan atau menghapus akun
          tersebut agar akses pengelolaan platform tetap terjaga.
        </p>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Ubah akun administrator' : 'Tambah akun administrator'}
        description={
          editing
            ? 'Perbarui identitas atau status akun. Email tidak dapat diubah.'
            : 'Akun baru dapat langsung masuk setelah dibuat. Bagikan kata sandi melalui saluran aman.'
        }
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" form="admin-account-form" loading={saving}>
              {editing ? 'Simpan perubahan' : 'Buat akun'}
            </Button>
          </>
        }
      >
        {error && (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        )}

        <form id="admin-account-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap" htmlFor="admin-account-name" error={fieldErrors.name}>
            <Input
              id="admin-account-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              invalid={Boolean(fieldErrors.name)}
              required
              maxLength={100}
              autoComplete="name"
            />
          </Field>

          <Field label="Email" htmlFor="admin-account-email" error={fieldErrors.email}>
            <Input
              id="admin-account-email"
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              invalid={Boolean(fieldErrors.email)}
              required
              disabled={Boolean(editing)}
              maxLength={150}
              autoComplete="email"
            />
          </Field>

          <Field label="Telepon" htmlFor="admin-account-phone" error={fieldErrors.phone}>
            <Input
              id="admin-account-phone"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              invalid={Boolean(fieldErrors.phone)}
              required
              maxLength={20}
              autoComplete="tel"
            />
          </Field>

          <Field
            label="Status akun"
            htmlFor="admin-account-status"
            error={fieldErrors.status}
            hint={
              editingSelf
                ? 'Anda tidak dapat menonaktifkan akun sendiri.'
                : 'Status nonaktif atau ditangguhkan mencabut token akses akun.'
            }
            className="sm:col-span-2"
          >
            <Select
              id="admin-account-status"
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value })}
              disabled={editingSelf}
            >
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
              <option value="suspended">Ditangguhkan</option>
            </Select>
          </Field>

          {!editing && (
            <>
              <Field
                label="Kata sandi"
                htmlFor="admin-account-password"
                error={fieldErrors.password}
                hint="Minimal 8 karakter."
              >
                <Input
                  id="admin-account-password"
                  type="password"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  invalid={Boolean(fieldErrors.password)}
                  required
                  autoComplete="new-password"
                />
              </Field>
              <Field
                label="Ulangi kata sandi"
                htmlFor="admin-account-password-confirmation"
                error={fieldErrors.password_confirmation}
                className="sm:col-span-2"
              >
                <Input
                  id="admin-account-password-confirmation"
                  type="password"
                  value={form.password_confirmation}
                  onChange={(event) => setForm({ ...form, password_confirmation: event.target.value })}
                  invalid={Boolean(fieldErrors.password_confirmation)}
                  required
                  autoComplete="new-password"
                />
              </Field>
            </>
          )}

          <div className="flex items-start gap-2 rounded-xl bg-stone-50 px-3.5 py-3 text-xs leading-relaxed text-stone-600 sm:col-span-2">
            <UserRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Akun administrator memiliki akses penuh ke verifikasi provider, moderasi lokasi, operasional, keuangan,
            laporan, dan pengaturan platform. Bagikan kata sandi hanya melalui saluran aman.
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        title="Hapus akun administrator"
        description={
          deleting
            ? `Akun ${deleting.name} akan dihapus permanen dan seluruh token aksesnya dicabut. Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
        confirmLabel="Hapus akun"
      />
    </div>
  )
}
