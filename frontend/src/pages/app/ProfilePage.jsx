import { useState } from 'react'
import { BadgeCheck, KeyRound, Mail, Phone, Store, UserRound } from 'lucide-react'
import { Alert, Button, Field, Input, PageHeader, StatusBadge } from '../../components/ui'
import api, { apiErrorMessage, apiFieldErrors } from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'
import { ROLE_LABELS } from '../../config/navigation'

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const fetchMe = useAuthStore((s) => s.fetchMe)
  const [profile, setProfile] = useState({ name: user?.name || '', phone: user?.phone || '' })
  const [profileErrors, setProfileErrors] = useState({})
  const [profileMessage, setProfileMessage] = useState('')
  const [profileError, setProfileError] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  const [passwords, setPasswords] = useState({ current_password: '', password: '', password_confirmation: '' })
  const [passwordErrors, setPasswordErrors] = useState({})
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  const provider = user?.provider

  const saveProfile = async (event) => {
    event.preventDefault()
    setProfileError('')
    setProfileMessage('')
    setProfileErrors({})
    setSavingProfile(true)
    try {
      const { data } = await api.put('/user/profile', profile)
      setProfileMessage(data.message || 'Profil berhasil diperbarui.')
      await fetchMe()
    } catch (err) {
      setProfileErrors(apiFieldErrors(err))
      setProfileError(apiErrorMessage(err, 'Gagal memperbarui profil.'))
    } finally {
      setSavingProfile(false)
    }
  }

  const savePassword = async (event) => {
    event.preventDefault()
    setPasswordError('')
    setPasswordMessage('')
    setPasswordErrors({})
    setSavingPassword(true)
    try {
      const { data } = await api.put('/user/password', passwords)
      setPasswordMessage(data.message || 'Password berhasil diubah.')
      setPasswords({ current_password: '', password: '', password_confirmation: '' })
    } catch (err) {
      setPasswordErrors(apiFieldErrors(err))
      setPasswordError(apiErrorMessage(err, 'Gagal mengubah password.'))
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Profil & keamanan" description="Kelola informasi akun dan password Anda." />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-900 text-sm font-bold text-white">
              {user?.name?.split(' ').slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-stone-900">{user?.name}</p>
              <p className="truncate text-xs text-stone-500">{ROLE_LABELS[user?.role] || user?.role}</p>
            </div>
          </div>

          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex items-center gap-2 text-stone-600">
              <Mail className="h-4 w-4 text-stone-400" /> {user?.email}
            </div>
            <div className="flex items-center gap-2 text-stone-600">
              <Phone className="h-4 w-4 text-stone-400" /> {user?.phone || 'Belum diisi'}
            </div>
            <div className="flex items-center gap-2">
              <BadgeCheck className="h-4 w-4 text-stone-400" />
              <StatusBadge status={user?.status || 'active'} labels={{ active: 'Akun aktif', inactive: 'Nonaktif', suspended: 'Ditangguhkan' }} />
            </div>
          </dl>

          {provider && (
            <div className="mt-5 rounded-xl bg-stone-50 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-stone-500">
                <Store className="h-4 w-4" /> Usaha
              </p>
              <p className="mt-2 text-sm font-semibold text-stone-900">{provider.business_name}</p>
              <p className="text-xs text-stone-500">{provider.business_address}</p>
              <div className="mt-2">
                <StatusBadge
                  status={provider.verification_status}
                  labels={{ pending: 'Menunggu', under_review: 'Ditinjau', approved: 'Terverifikasi', rejected: 'Ditolak', suspended: 'Ditangguhkan' }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <UserRound className="h-4 w-4 text-brand-600" /> Data profil
          </h2>
          <p className="mt-1 text-xs text-stone-500">Nama dan nomor telepon digunakan pada tiket dan notifikasi.</p>

          {profileMessage && <Alert variant="success" className="mt-4">{profileMessage}</Alert>}
          {profileError && <Alert variant="error" className="mt-4">{profileError}</Alert>}

          <form onSubmit={saveProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Nama lengkap" htmlFor="name" error={profileErrors.name}>
              <Input id="name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} invalid={!!profileErrors.name} />
            </Field>
            <Field label="Nomor telepon" htmlFor="phone" error={profileErrors.phone}>
              <Input id="phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} invalid={!!profileErrors.phone} />
            </Field>
            <Field label="Email" htmlFor="email" hint="Perubahan email akan tersedia pada tahap berikutnya." className="sm:col-span-2">
              <Input id="email" value={user?.email || ''} disabled />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" loading={savingProfile}>Simpan perubahan</Button>
            </div>
          </form>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <KeyRound className="h-4 w-4 text-brand-600" /> Ubah password
        </h2>
        <p className="mt-1 text-xs text-stone-500">Gunakan password yang kuat dan tidak dipakai di layanan lain.</p>

        {passwordMessage && <Alert variant="success" className="mt-4">{passwordMessage}</Alert>}
        {passwordError && <Alert variant="error" className="mt-4">{passwordError}</Alert>}

        <form onSubmit={savePassword} className="mt-4 grid gap-4 lg:grid-cols-3">
          <Field label="Password saat ini" htmlFor="current_password" error={passwordErrors.current_password}>
            <Input id="current_password" type="password" value={passwords.current_password} onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} invalid={!!passwordErrors.current_password} />
          </Field>
          <Field label="Password baru" htmlFor="new_password" error={passwordErrors.password} hint="Minimal 8 karakter">
            <Input id="new_password" type="password" value={passwords.password} onChange={(e) => setPasswords({ ...passwords, password: e.target.value })} invalid={!!passwordErrors.password} />
          </Field>
          <Field label="Konfirmasi password baru" htmlFor="password_confirmation" error={passwordErrors.password_confirmation}>
            <Input id="password_confirmation" type="password" value={passwords.password_confirmation} onChange={(e) => setPasswords({ ...passwords, password_confirmation: e.target.value })} />
          </Field>
          <div className="lg:col-span-3">
            <Button type="submit" loading={savingPassword}>Perbarui password</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
