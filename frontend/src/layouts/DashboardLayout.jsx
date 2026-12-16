import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { Bell, ChevronDown, LogOut, Menu, X } from 'lucide-react'
import { Logo, StatusBadge } from '../components/ui'
import { findActiveItem, navigationForRole, ROLE_LABELS } from '../config/navigation'
import { useAuthStore } from '../stores/authStore'
import { initials } from '../lib/format'
import api from '../lib/api'

const statusLabels = { active: 'Aktif', inactive: 'Nonaktif', suspended: 'Ditangguhkan' }

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenu, setUserMenu] = useState(false)
  const [unread, setUnread] = useState(0)
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const location = useLocation()

  const role = user?.role || 'user'
  const groups = useMemo(() => navigationForRole(role), [role])
  const activeItem = findActiveItem(role, location.pathname)
  const roleLabel = ROLE_LABELS[role] || 'Pengguna'

  useEffect(() => {
    setMobileOpen(false)
    setUserMenu(false)
  }, [location.pathname])

  useEffect(() => {
    let active = true
    api
      .get('/notifications/unread-count')
      .then(({ data }) => {
        if (active) setUnread(Number(data?.data?.count) || 0)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [location.pathname])

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-stone-100 px-5">
        <Link to="/app" aria-label="Dashboard ParkirKu">
          <Logo />
        </Link>
        <button
          type="button"
          className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Menu dashboard">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-stone-500">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={`${group.label}-${item.to}-${item.label}`}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      clsx(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                        isActive ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-stone-200 p-3">
        <div className="rounded-xl bg-stone-50 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">
              {initials(user?.name) || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-stone-900">{user?.name}</p>
              <p className="truncate text-xs text-stone-600">{roleLabel}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              to="/"
              className="flex items-center justify-center rounded-lg bg-white px-2 py-2 text-xs font-semibold text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100"
            >
              Situs publik
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-white px-2 py-2 text-xs font-semibold text-rose-700 ring-1 ring-stone-200 hover:bg-rose-50 hover:ring-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Keluar
            </button>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-stone-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-stone-200 bg-white lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-stone-950/50"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu navigasi"
          />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-white shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-stone-900">{activeItem?.label || 'Dashboard'}</p>
              <p className="hidden truncate text-xs text-stone-600 sm:block">{roleLabel}</p>
            </div>

            <Link
              to="/app/notifications"
              className="relative rounded-lg p-2 text-stone-600 hover:bg-stone-100"
              aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenu((open) => !open)}
                className="flex items-center gap-2 rounded-xl p-1 pr-2 transition hover:bg-stone-100"
                aria-expanded={userMenu}
                aria-haspopup="menu"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-xs font-bold text-white">
                  {initials(user?.name) || 'U'}
                </span>
                <ChevronDown className="hidden h-4 w-4 text-stone-500 sm:block" aria-hidden="true" />
                <span className="sr-only">Menu akun</span>
              </button>

              {userMenu && (
                <>
                  <button
                    type="button"
                    className="fixed inset-0 z-10 cursor-default"
                    onClick={() => setUserMenu(false)}
                    aria-label="Tutup menu akun"
                  />
                  <div className="absolute right-0 z-20 mt-2 w-64 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg">
                    <div className="border-b border-stone-100 px-4 py-3">
                      <p className="truncate text-sm font-semibold text-stone-900">{user?.name}</p>
                      <p className="truncate text-xs text-stone-600">{user?.email}</p>
                      <div className="mt-2">
                        <StatusBadge status={user?.status || 'active'} labels={statusLabels} />
                      </div>
                    </div>
                    <Link to="/app/profile" className="block px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50">
                      Pengaturan profil
                    </Link>
                    <Link to="/app/notifications" className="block px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50">
                      Notifikasi
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 border-t border-stone-100 px-4 py-2.5 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" /> Keluar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
