const currencyFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const numberFormatter = new Intl.NumberFormat('id-ID')

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const timeFormatter = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
})

export function formatCurrency(value) {
  return currencyFormatter.format(Number(value) || 0)
}

export function formatNumber(value) {
  return numberFormatter.format(Number(value) || 0)
}

export function formatDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : dateFormatter.format(date)
}

export function formatDateTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : dateTimeFormatter.format(date)
}

export function formatTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : timeFormatter.format(date)
}

export function formatClock(value) {
  if (!value) return '-'
  return String(value).slice(0, 5)
}

export function durationLabel(minutes) {
  const total = Number(minutes) || 0
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (hours && rest) return `${hours} jam ${rest} menit`
  if (hours) return `${hours} jam`
  return `${rest} menit`
}

export function dayName(day) {
  return ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][Number(day)] || '-'
}

export function toDateTimeInput(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function toDateInput(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addMinutes(date, minutes) {
  return new Date(new Date(date).getTime() + Number(minutes) * 60000)
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export const BOOKING_STATUS = {
  pending_payment: { label: 'Menunggu pembayaran', tone: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
  confirmed: { label: 'Terkonfirmasi', tone: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200' },
  active: { label: 'Sedang parkir', tone: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' },
  completed: { label: 'Selesai', tone: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200' },
  cancelled: { label: 'Dibatalkan', tone: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' },
  expired: { label: 'Kedaluwarsa', tone: 'bg-stone-100 text-stone-600 ring-1 ring-stone-200' },
  refunded: { label: 'Dana dikembalikan', tone: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200' },
}

export const PAYMENT_STATUS = {
  pending: { label: 'Menunggu pembayaran', tone: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
  paid: { label: 'Lunas', tone: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' },
  failed: { label: 'Gagal', tone: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' },
  expired: { label: 'Kedaluwarsa', tone: 'bg-stone-100 text-stone-600 ring-1 ring-stone-200' },
  refunded: { label: 'Refund', tone: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200' },
}

export const PROVIDER_STATUS = {
  pending: { label: 'Menunggu dokumen', tone: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
  under_review: { label: 'Sedang ditinjau', tone: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200' },
  approved: { label: 'Terverifikasi', tone: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' },
  rejected: { label: 'Ditolak', tone: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' },
  suspended: { label: 'Ditangguhkan', tone: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' },
}

export const LOCATION_STATUS = {
  draft: { label: 'Draft', tone: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200' },
  pending: { label: 'Menunggu moderasi', tone: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
  approved: { label: 'Tayang', tone: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' },
  rejected: { label: 'Ditolak', tone: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' },
  inactive: { label: 'Nonaktif', tone: 'bg-stone-100 text-stone-600 ring-1 ring-stone-200' },
}

export const COMPLAINT_STATUS = {
  open: { label: 'Baru', tone: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
  in_progress: { label: 'Diproses', tone: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200' },
  resolved: { label: 'Selesai', tone: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' },
  rejected: { label: 'Ditolak', tone: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' },
}

export const REFUND_STATUS = {
  requested: { label: 'Diminta', tone: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
  approved: { label: 'Disetujui', tone: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200' },
  rejected: { label: 'Ditolak', tone: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' },
  processed: { label: 'Selesai', tone: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' },
}

export const COMMISSION_STATUS = {
  pending: { label: 'Belum disettle', tone: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
  settled: { label: 'Sudah disettle', tone: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' },
  cancelled: { label: 'Dibatalkan', tone: 'bg-stone-100 text-stone-600 ring-1 ring-stone-200' },
}

export const SLOT_STATUS = {
  available: { label: 'Tersedia', tone: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' },
  reserved: { label: 'Direservasi', tone: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200' },
  occupied: { label: 'Terisi', tone: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
  maintenance: { label: 'Perawatan', tone: 'bg-stone-100 text-stone-600 ring-1 ring-stone-200' },
}

export const DOCUMENT_TYPES = {
  identity: 'Identitas pemilik',
  business_license: 'Izin usaha',
  tax: 'Dokumen pajak',
  other: 'Dokumen lain',
}

export const ROLE_LABELS = {
  user: 'Pengguna',
  provider: 'Penyedia Parkir',
  admin: 'Administrator',
}

export function statusMeta(status, map) {
  return map[status] || { label: status || '-', tone: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200' }
}
