import { useState } from 'react'
import { ScrollText, Search } from 'lucide-react'
import {
  Alert,
  Button,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
} from '../../components/ui'
import { useDocumentTitle, useFetch, useList } from '../../lib/hooks'
import { ROLE_LABELS, formatDateTime } from '../../lib/format'

function PrettyJson({ value }) {
  if (value == null || (typeof value === 'object' && Object.keys(value).length === 0)) {
    return <p className="text-sm text-stone-500">Tidak ada data.</p>
  }
  return (
    <pre className="max-h-64 overflow-auto rounded-xl bg-stone-950 p-4 text-xs leading-relaxed text-stone-100">
      {JSON.stringify(value, null, 2)}
    </pre>
  )
}

export default function AuditLogsPage() {
  useDocumentTitle('Audit log')
  const [action, setAction] = useState('')
  const [entityType, setEntityType] = useState('')
  const [date, setDate] = useState('')
  const [userId, setUserId] = useState('')
  const [applied, setApplied] = useState({})
  const list = useList('/admin/audit-logs', { per_page: 15, ...applied })
  const users = useFetch('/admin/users', { params: { per_page: 100 } })
  const [selected, setSelected] = useState(null)

  const apply = (event) => {
    event.preventDefault()
    const next = { per_page: 15 }
    if (action.trim()) next.action = action.trim()
    if (entityType.trim()) next.entity_type = entityType.trim()
    if (date) next.date = date
    if (userId) next.user_id = userId
    setApplied(next)
    list.resetParams(next)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit log"
        description="Jejak tindakan penting pada platform: verifikasi, moderasi, perubahan pengaturan, refund, dan pencairan komisi."
      />

      <form onSubmit={apply} className="card p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_180px_190px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
            <Input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Aksi, contoh: provider.verified" aria-label="Filter aksi" className="pl-10" />
          </div>
          <Input value={entityType} onChange={(event) => setEntityType(event.target.value)} placeholder="Tipe entitas, contoh: App\Models\Provider" aria-label="Filter tipe entitas" />
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Filter tanggal" />
          <Select value={userId} onChange={(event) => setUserId(event.target.value)} aria-label="Filter pengguna">
            <option value="">Semua pengguna</option>
            {(users.data?.data || []).map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({ROLE_LABELS[user.role] || user.role})
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            Terapkan
          </Button>
        </div>
      </form>

      <div className="card overflow-hidden">
        {list.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-12 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : list.error ? (
          <div className="p-4">
            <Alert variant="error">{list.error}</Alert>
            <Button variant="secondary" className="mt-3" onClick={list.reload}>
              Coba lagi
            </Button>
          </div>
        ) : list.items.length === 0 ? (
          <EmptyState icon={ScrollText} title="Tidak ada audit log" description="Belum ada aktivitas yang cocok dengan filter ini." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Waktu</th>
                  <th scope="col">Aksi</th>
                  <th scope="col">Entitas</th>
                  <th scope="col">Pelaku</th>
                  <th scope="col">IP</th>
                  <th scope="col" className="text-right">Detail</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((log) => (
                  <tr key={log.id}>
                    <td className="text-xs text-stone-600">{formatDateTime(log.created_at)}</td>
                    <td>
                      <span className="font-mono text-xs font-semibold text-stone-900">{log.action}</span>
                    </td>
                    <td className="max-w-[240px] truncate text-xs text-stone-600" title={log.entity_type || ''}>
                      {log.entity_type ? `${log.entity_type.split('\\').pop()} #${log.entity_id ?? '-'}` : '-'}
                    </td>
                    <td>
                      <p className="text-sm text-stone-800">{log.user?.name || 'Sistem'}</p>
                      <p className="text-xs text-stone-500">{log.user?.email || ''}</p>
                    </td>
                    <td className="text-xs text-stone-600">{log.ip_address || '-'}</td>
                    <td className="text-right">
                      <Button variant="secondary" className="btn-sm" onClick={() => setSelected(log)}>
                        Lihat
                      </Button>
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
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.action || 'Detail audit log'}
        description={selected ? formatDateTime(selected.created_at) : ''}
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setSelected(null)}>
            Tutup
          </Button>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid gap-3 rounded-xl bg-stone-50 p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Pelaku</p>
                <p className="mt-1 font-medium text-stone-800">{selected.user?.name || 'Sistem'}</p>
                <p className="text-xs text-stone-600">{selected.user?.email || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Entitas</p>
                <p className="mt-1 break-all font-medium text-stone-800">{selected.entity_type || '-'}</p>
                <p className="text-xs text-stone-600">ID {selected.entity_id ?? '-'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">IP address</p>
                <p className="mt-1 font-medium text-stone-800">{selected.ip_address || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Waktu</p>
                <p className="mt-1 font-medium text-stone-800">{formatDateTime(selected.created_at)}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-500">Nilai sebelumnya</p>
              <PrettyJson value={selected.old_values} />
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-500">Nilai baru</p>
              <PrettyJson value={selected.new_values} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
