import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Bell, CalendarDays, Car, ClipboardList, MapPin, ShieldCheck } from 'lucide-react'
import { Alert, EmptyState, PageHeader, SectionCard, StatCard, StatusBadge } from '../../components/ui'
import { quickActions, ROLE_LABELS } from '../../config/navigation'
import { useFetch } from '../../lib/hooks'
import { formatCurrency, formatDateTime } from '../../lib/format'
import { useAuthStore } from '../../stores/authStore'

const iconMap = {
  active_bookings: CalendarDays,
  upcoming_bookings: CalendarDays,
  completed_bookings: ClipboardList,
  pending_payment: Car,
  unread_notifications: Bell,
  locations: MapPin,
  capacity: Car,
  today_bookings: CalendarDays,
  today_revenue: Car,
  total_users: Car,
  total_providers: MapPin,
  pending_providers: ShieldCheck,
  total_bookings: CalendarDays,
  today_transactions: Car,
  platform_commission: Car,
  total_revenue: Car,
}

const toneMap = {
  total_users: 'stone',
  total_providers: 'stone',
  total_locations: 'stone',
  total_bookings: 'stone',
  today_revenue: 'brand',
  total_revenue: 'brand',
  platform_commission: 'brand',
  pending_providers: 'amber',
  pending_locations: 'amber',
  pending_payment: 'amber',
}

const verificationLabels = {
  pending: 'Menunggu kelengkapan',
  under_review: 'Sedang ditinjau admin',
  approved: 'Terverifikasi',
  rejected: 'Ditolak',
  suspended: 'Ditangguhkan',
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const role = user?.role || 'user'
  const roleLabel = ROLE_LABELS[role] || 'Pengguna'
  const provider = user?.provider

  const dashboard = useFetch('/dashboard')
  const notifications = useFetch('/notifications', { params: { per_page: 4 } })

  const cards = dashboard.data?.data?.cards || []
  const latestNotifications = notifications.data?.data || []
  const actions = quickActions[role] || quickActions.user

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Halo, ${user?.name?.split(' ')[0] || 'Pengguna'}`}
        description={`Anda masuk sebagai ${roleLabel}. Ini ringkasan aktivitas akun Anda.`}
        actions={
          <Link to="/app/profile" className="btn btn-secondary">
            Pengaturan profil
          </Link>
        }
      />

      {dashboard.error && <Alert variant="error">{dashboard.error}</Alert>}

      {provider && role === 'provider' && (
        <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-stone-900">{provider.business_name}</p>
              <p className="mt-0.5 text-xs text-stone-600">
                Status verifikasi: {verificationLabels[provider.verification_status] || provider.verification_status}
              </p>
              {provider.verification_status !== 'approved' && (
                <p className="mt-1 text-xs text-stone-600">
                  Lengkapi profil dan dokumen usaha agar lokasi dapat diajukan untuk moderasi.
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={provider.verification_status} labels={verificationLabels} />
            <Link to="/app/provider/profile" className="btn btn-secondary btn-sm">
              Kelola
            </Link>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {dashboard.loading
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="card h-[116px] animate-pulse bg-stone-100" aria-hidden="true" />
            ))
          : cards.map((card) => (
              <StatCard
                key={card.key}
                label={card.label}
                value={card.display ?? card.value}
                hint={card.hint}
                icon={iconMap[card.key] || CalendarDays}
                tone={toneMap[card.key] || 'brand'}
              />
            ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Akses cepat"
          description="Jalur langsung ke pekerjaan yang paling sering Anda gunakan."
          bodyClassName="p-4"
        >
          <div className="grid gap-2 sm:grid-cols-3">
            {actions.map((action) => {
              const Icon = action.icon
              return (
                <Link
                  key={action.to}
                  to={action.to}
                  className="group flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-4 py-3 text-sm font-semibold text-stone-800 transition hover:bg-brand-50 hover:text-brand-900"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-brand-700" aria-hidden="true" />
                    {action.label}
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-stone-400 group-hover:text-brand-700" aria-hidden="true" />
                </Link>
              )
            })}
          </div>

          <div className="mt-5 rounded-xl border border-stone-200 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">Alur kerja {roleLabel}</p>
            <ul className="mt-3 space-y-2 text-sm text-stone-700">
              {role === 'user' && (
                <>
                  <li className="flex gap-2"><span className="font-bold text-brand-700">1.</span> Simpan kendaraan Anda di menu Kendaraan Saya.</li>
                  <li className="flex gap-2"><span className="font-bold text-brand-700">2.</span> Cari lokasi, pilih tarif, lalu buat reservasi.</li>
                  <li className="flex gap-2"><span className="font-bold text-brand-700">3.</span> Bayar, tunjukkan QR, dan perpanjang bila perlu.</li>
                </>
              )}
              {role === 'provider' && (
                <>
                  <li className="flex gap-2"><span className="font-bold text-brand-700">1.</span> Lengkapi profil dan unggah dokumen usaha.</li>
                  <li className="flex gap-2"><span className="font-bold text-brand-700">2.</span> Buat lokasi, tarif, slot, foto, dan jam operasional.</li>
                  <li className="flex gap-2"><span className="font-bold text-brand-700">3.</span> Ajukan lokasi, lalu validasi reservasi lewat QR.</li>
                </>
              )}
              {role === 'admin' && (
                <>
                  <li className="flex gap-2"><span className="font-bold text-brand-700">1.</span> Tinjau verifikasi provider dan moderasi lokasi.</li>
                  <li className="flex gap-2"><span className="font-bold text-brand-700">2.</span> Awasi reservasi, pembayaran, refund, dan komisi.</li>
                  <li className="flex gap-2"><span className="font-bold text-brand-700">3.</span> Pantau laporan platform serta audit log.</li>
                </>
              )}
            </ul>
          </div>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Notifikasi terbaru" description="Empat pembaruan terakhir untuk akun Anda." bodyClassName="p-0">
            {notifications.loading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="h-14 animate-pulse rounded-lg bg-stone-100" aria-hidden="true" />
                ))}
              </div>
            ) : latestNotifications.length === 0 ? (
              <EmptyState
                compact
                icon={Bell}
                title="Belum ada notifikasi"
                description="Pembaruan reservasi, pembayaran, dan verifikasi akan muncul di sini."
              />
            ) : (
              <ul className="divide-y divide-stone-100">
                {latestNotifications.map((notification) => (
                  <li key={notification.id}>
                    <Link
                      to={notification.url || '/app/notifications'}
                      className="block px-4 py-3 transition hover:bg-stone-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-stone-900">{notification.title}</p>
                        {!notification.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-label="Belum dibaca" />}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-stone-600">{notification.message}</p>
                      <p className="mt-1 text-[11px] text-stone-500">{formatDateTime(notification.created_at)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-stone-100 p-3">
              <Link to="/app/notifications" className="btn btn-secondary btn-sm w-full">
                Lihat semua notifikasi <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </SectionCard>

          <SectionCard title="Informasi akun" bodyClassName="p-5">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-stone-600">Role</dt>
                <dd className="font-semibold text-stone-900">{roleLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-stone-600">Status akun</dt>
                <dd>
                  <StatusBadge
                    status={user?.status || 'active'}
                    labels={{ active: 'Aktif', inactive: 'Nonaktif', suspended: 'Ditangguhkan' }}
                  />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-stone-600">Email</dt>
                <dd className="max-w-[60%] truncate font-medium text-stone-800">{user?.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-stone-600">Telepon</dt>
                <dd className="font-medium text-stone-800">{user?.phone || '-'}</dd>
              </div>
              {role === 'admin' ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-stone-600">Komisi platform</dt>
                  <dd className="font-medium text-stone-800">
                    {dashboard.data?.data?.commission_percentage != null
                      ? `${dashboard.data.data.commission_percentage}%`
                      : 'Lihat pengaturan'}
                  </dd>
                </div>
              ) : null}
            </dl>
            <Link to="/app/profile" className="btn btn-secondary mt-4 w-full">
              Lengkapi profil
            </Link>
          </SectionCard>
        </div>
      </div>

      {role === 'user' && cards.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            to="/app/search"
            className="card group flex items-center justify-between gap-4 p-5 transition hover:shadow-lg"
          >
            <div>
              <p className="text-sm font-bold text-stone-900">Butuh tempat parkir sekarang?</p>
              <p className="mt-1 text-sm text-stone-600">Cek ketersediaan slot per kendaraan sebelum berangkat.</p>
            </div>
            <span className="btn btn-primary btn-sm shrink-0">
              Cari parkir <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
          <Link
            to="/app/bookings?status=pending_payment"
            className="card group flex items-center justify-between gap-4 p-5 transition hover:shadow-lg"
          >
            <div>
              <p className="text-sm font-bold text-stone-900">Selesaikan pembayaran tertunda</p>
              <p className="mt-1 text-sm text-stone-600">
                Reservasi menunggu pembayaran: {cards.find((card) => card.key === 'pending_payment')?.value ?? 0}
              </p>
            </div>
            <span className="btn btn-secondary btn-sm shrink-0">
              Lihat <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      )}

      <p className="flex items-center gap-2 text-xs text-stone-500">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Setiap permintaan API diperiksa berdasarkan autentikasi, role, dan kepemilikan data.
      </p>
    </div>
  )
}
