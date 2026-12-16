import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, BellOff, CheckCheck, Trash2 } from 'lucide-react'
import { Alert, Button, EmptyState, PageHeader, Pagination, Tabs } from '../../components/ui'
import api, { apiErrorMessage } from '../../lib/api'
import { useList } from '../../lib/hooks'
import { formatDateTime } from '../../lib/format'

export default function NotificationsPage() {
  const [tab, setTab] = useState('all')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const list = useList('/notifications', { per_page: 15 })
  const items = list.items

  const run = async (id, action) => {
    setBusyId(id || 'all')
    setError('')
    setMessage('')
    try {
      const { data } = await action()
      setMessage(data.message || 'Berhasil.')
      list.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Tindakan gagal diproses.'))
    } finally {
      setBusyId(null)
    }
  }

  const changeTab = (value) => {
    setTab(value)
    list.resetParams({ per_page: 15, ...(value === 'unread' ? { unread: 1 } : {}) })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifikasi"
        description="Pembaruan reservasi, pembayaran, verifikasi, dan tindakan admin untuk akun Anda."
        actions={
          <Button
            variant="secondary"
            loading={busyId === 'all'}
            onClick={() => run('all', () => api.post('/notifications/read-all'))}
            disabled={items.length === 0}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" /> Tandai semua dibaca
          </Button>
        }
      />

      <Tabs
        tabs={[
          { key: 'all', label: 'Semua' },
          { key: 'unread', label: 'Belum dibaca' },
        ]}
        active={tab}
        onChange={changeTab}
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="card overflow-hidden">
        {list.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-20 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : list.error ? (
          <div className="p-4">
            <Alert variant="error">{list.error}</Alert>
            <Button variant="secondary" className="mt-3" onClick={list.reload}>
              Coba lagi
            </Button>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={tab === 'unread' ? BellOff : Bell}
            title={tab === 'unread' ? 'Tidak ada notifikasi belum dibaca' : 'Belum ada notifikasi'}
            description="Semua pemberitahuan untuk akun Anda akan muncul di halaman ini."
          />
        ) : (
          <ul className="divide-y divide-stone-100">
            {items.map((notification) => (
              <li key={notification.id} className="flex items-start gap-3 px-5 py-4">
                <span
                  className={
                    notification.is_read
                      ? 'mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-500'
                      : 'mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700'
                  }
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-stone-900">{notification.title}</p>
                    <p className="text-[11px] text-stone-500">{formatDateTime(notification.created_at)}</p>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-stone-600">{notification.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {notification.url && (
                      <Link to={notification.url} className="btn btn-secondary btn-sm">
                        Buka
                      </Link>
                    )}
                    {!notification.is_read && (
                      <Button
                        variant="ghost"
                        className="btn-sm"
                        loading={busyId === notification.id}
                        onClick={() => run(notification.id, () => api.post(`/notifications/${notification.id}/read`))}
                      >
                        Tandai dibaca
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      className="btn-sm text-rose-700 hover:bg-rose-50"
                      loading={busyId === notification.id}
                      onClick={() => run(notification.id, () => api.delete(`/notifications/${notification.id}`))}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Hapus
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Pagination meta={list.meta} onPageChange={list.setPage} />
    </div>
  )
}
