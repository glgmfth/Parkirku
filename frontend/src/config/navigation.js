import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Car,
  CreditCard,
  FileText,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Percent,
  QrCode,
  Receipt,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store,
  Tag,
  User,
  Users,
  Wallet,
} from 'lucide-react'

export { ROLE_LABELS } from '../lib/format'

const allRoles = ['user', 'provider', 'admin']

export const navigationGroups = [
  {
    label: 'Utama',
    items: [{ label: 'Dashboard', to: '/app', icon: LayoutDashboard, roles: allRoles, end: true }],
  },
  {
    label: 'Parkir Saya',
    roles: ['user'],
    items: [
      { label: 'Cari Parkir', to: '/app/search', icon: Search, roles: ['user'] },
      { label: 'Kendaraan Saya', to: '/app/vehicles', icon: Car, roles: ['user'] },
      { label: 'Reservasi Saya', to: '/app/bookings', icon: CalendarDays, roles: ['user'] },
      { label: 'Transaksi', to: '/app/payments', icon: Receipt, roles: ['user'] },
      { label: 'Ulasan Saya', to: '/app/reviews', icon: Star, roles: ['user'] },
      { label: 'Komplain', to: '/app/complaints', icon: MessageSquare, roles: ['user'] },
    ],
  },
  {
    label: 'Usaha Saya',
    roles: ['provider'],
    items: [
      { label: 'Profil Usaha', to: '/app/provider/profile', icon: Store, roles: ['provider'] },
      { label: 'Dokumen', to: '/app/provider/documents', icon: FileText, roles: ['provider'] },
      { label: 'Lokasi Parkir', to: '/app/provider/locations', icon: MapPin, roles: ['provider'] },
      { label: 'Reservasi Masuk', to: '/app/provider/bookings', icon: CalendarDays, roles: ['provider'] },
      { label: 'Validasi QR', to: '/app/provider/scan', icon: QrCode, roles: ['provider'] },
      { label: 'Pendapatan', to: '/app/provider/reports', icon: Wallet, roles: ['provider'] },
      { label: 'Komisi', to: '/app/provider/commissions', icon: Percent, roles: ['provider'] },
      { label: 'Ulasan', to: '/app/provider/reviews', icon: Star, roles: ['provider'] },
      { label: 'Komplain', to: '/app/provider/complaints', icon: MessageSquare, roles: ['provider'] },
    ],
  },
  {
    label: 'Platform',
    roles: ['admin'],
    items: [
      { label: 'Verifikasi Provider', to: '/app/admin/providers', icon: ShieldCheck, roles: ['admin'] },
      { label: 'Moderasi Lokasi', to: '/app/admin/locations', icon: Building2, roles: ['admin'] },
      { label: 'Pengguna', to: '/app/admin/users', icon: Users, roles: ['admin'] },
      { label: 'Reservasi', to: '/app/admin/bookings', icon: CalendarDays, roles: ['admin'] },
      { label: 'Pembayaran', to: '/app/admin/payments', icon: CreditCard, roles: ['admin'] },
      { label: 'Refund', to: '/app/admin/refunds', icon: Receipt, roles: ['admin'] },
      { label: 'Komisi', to: '/app/admin/commissions', icon: Percent, roles: ['admin'] },
      { label: 'Promo', to: '/app/admin/promos', icon: Tag, roles: ['admin'] },
      { label: 'Ulasan', to: '/app/admin/reviews', icon: Star, roles: ['admin'] },
      { label: 'Komplain', to: '/app/admin/complaints', icon: MessageSquare, roles: ['admin'] },
      { label: 'Laporan', to: '/app/admin/reports', icon: BarChart3, roles: ['admin'] },
      { label: 'Audit Log', to: '/app/admin/audit-logs', icon: ScrollText, roles: ['admin'] },
    ],
  },
  {
    label: 'Sistem',
    roles: ['admin'],
    items: [
      { label: 'Akun Admin', to: '/app/admin/admins', icon: ShieldCheck, roles: ['admin'] },
      { label: 'Pengaturan', to: '/app/admin/settings', icon: Settings, roles: ['admin'] },
    ],
  },
  {
    label: 'Akun',
    items: [
      { label: 'Profil Saya', to: '/app/profile', icon: User, roles: allRoles },
      { label: 'Notifikasi', to: '/app/notifications', icon: Bell, roles: allRoles },
    ],
  },
]

export function navigationForRole(role) {
  return navigationGroups
    .filter((group) => !group.roles || group.roles.includes(role))
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0)
}

export function findActiveItem(role, pathname) {
  const items = navigationForRole(role).flatMap((group) => group.items)
  return items
    .filter((item) => (item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0]
}

export const quickActions = {
  user: [
    { label: 'Cari lokasi parkir', to: '/app/search', icon: Search },
    { label: 'Lihat reservasi', to: '/app/bookings', icon: CalendarDays },
    { label: 'Tambah kendaraan', to: '/app/vehicles', icon: Car },
  ],
  provider: [
    { label: 'Reservasi masuk', to: '/app/provider/bookings', icon: CalendarDays },
    { label: 'Validasi QR', to: '/app/provider/scan', icon: QrCode },
    { label: 'Kelola lokasi', to: '/app/provider/locations', icon: MapPin },
  ],
  admin: [
    { label: 'Verifikasi provider', to: '/app/admin/providers', icon: ShieldCheck },
    { label: 'Moderasi lokasi', to: '/app/admin/locations', icon: Building2 },
    { label: 'Pengaturan sistem', to: '/app/admin/settings', icon: SlidersHorizontal },
  ],
}
