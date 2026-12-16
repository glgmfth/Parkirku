import { useEffect, useState } from 'react'
import { BadgeDollarSign, Percent, Wallet } from 'lucide-react'
import {
  Alert,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Pagination,
  SectionCard,
  Select,
  StatCard,
  StatusBadge,
} from '../../components/ui'
import api, { apiErrorMessage } from '../../lib/api'
import { useDocumentTitle, useFetch, useList } from '../../lib/hooks'
import { COMMISSION_STATUS, formatCurrency, formatDateTime } from '../../lib/format'

export default function CommissionsPage() {
  useDocumentTitle('Komisi platform')
  const [status, setStatus] = useState('')
  const [providerId, setProviderId] = useState('')
  const [selected, setSelected] = useState([])
  const filters = {
    per_page: 20,
    ...(status ? { status } : {}),
    ...(providerId ? { provider_id: providerId } : {}),
  }
  const list = useList('/admin/commissions', filters)
  const summary = useFetch('/admin/commissions/summary')
  const providers = useFetch('/admin/providers', { params: { per_page: 50 } })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [settlingProvider, setSettlingProvider] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setSelected((current) => {
      const next = current.filter((id) => list.items.some((row) => row.id === id && row.status === 'pending'))
      return next.length === current.length ? current : next
    })
  }, [list.items])

  const data = summary.data?.data
  const pendingOnPage = list.items.filter((row) => row.status === 'pending')

  const apply = (event) => {
    event.preventDefault()
    setSelected([])
    list.resetParams({
      per_page: 20,
      ...(status ? { status } : {}),
      ...(providerId ? { provider_id: providerId } : {}),
    })
  }

  const toggle = (id) => {
    setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))
  }

  const toggleAll = () => {
    const pendingIds = pendingOnPage.map((row) => row.id)
    setSelected((current) => (pendingIds.every((id) => current.includes(id)) ? [] : pendingIds))
  }

  const settle = async (payload) => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { data: response } = await api.post('/admin/commissions/settle', payload)
      setMessage(response.message)
      setSelected([])
      setConfirmOpen(false)
      setSettlingProvider(false)
      list.reload()
      summary.reload()
    } catch (err) {
      setError(apiErrorMessage(err, 'Pencairan komisi gagal diproses.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Komisi dan pencairan"
        description="Rekap komisi platform dari pembayaran lunas. Settle komisi terpilih atau seluruh komisi pending milik satu provider."
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total komisi', value: formatCurrency(data?.total_commissions), icon: Percent, tone: 'brand' },
          { label: 'Total GMV', value: formatCurrency(data?.total_gmv), icon: Wallet, tone: 'brand' },
          {
            label: 'Komisi pending',
            value: formatCurrency(data?.pending?.commission_amount),
            hint: `${data?.pending?.count ?? 0} transaksi`,
            icon: BadgeDollarSign,
            tone: 'amber',
          },
          {
            label: 'Sudah disettle',
            value: formatCurrency(data?.settled?.commission_amount),
            hint: `${data?.settled?.count ?? 0} transaksi`,
            icon: BadgeDollarSign,
            tone: 'stone',
          },
        ].map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>

      <form onSubmit={apply} className="card p-4">
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-[200px_220px_auto_1fr]">
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status komisi">
            <option value="">Semua status</option>
            {Object.entries(COMMISSION_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
          <Select value={providerId} onChange={(event) => setProviderId(event.target.value)} aria-label="Filter provider">
            <option value="">Semua provider</option>
            {(providers.data?.data || []).map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.business_name}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            Terapkan
          </Button>
          <div className="flex items-center justify-end">
            <Button
              loading={busy}
              disabled={selected.length === 0}
              onClick={() => setConfirmOpen(true)}
            >
              Settle terpilih ({selected.length})
            </Button>
          </div>
        </div>
      </form>

      <SectionCard bodyClassName="p-0">
        {list.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-xl bg-stone-100" aria-hidden="true" />
            ))}
          </div>
        ) : list.items.length === 0 ? (
          <EmptyState icon={Percent} title="Tidak ada komisi" description="Komisi tercatat setelah pembayaran reservasi lunas." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">
                    <Checkbox
                      label=""
                      checked={pendingOnPage.length > 0 && pendingOnPage.every((row) => selected.includes(row.id))}
                      onChange={toggleAll}
                      disabled={pendingOnPage.length === 0}
                      aria-label="Pilih semua komisi pending pada halaman ini"
                    />
                  </th>
                  <th scope="col">Provider</th>
                  <th scope="col">Reservasi</th>
                  <th scope="col">Komisi</th>
                  <th scope="col">Bagian provider</th>
                  <th scope="col">Status</th>
                  <th scope="col">Tanggal</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Checkbox
                        label=""
                        checked={selected.includes(row.id)}
                        onChange={() => toggle(row.id)}
                        disabled={row.status !== 'pending'}
                        aria-label={`Pilih komisi ${row.id}`}
                      />
                    </td>
                    <td className="font-medium text-stone-800">{row.provider?.business_name || '-'}</td>
                    <td>
                      <p className="text-xs font-semibold text-stone-800">{row.booking_code || `#${row.booking_id}`}</p>
                      <p className="text-xs text-stone-500">{Number(row.commission_percentage)}% komisi</p>
                    </td>
                    <td className="font-semibold text-stone-900">{formatCurrency(row.commission_amount)}</td>
                    <td className="text-stone-800">{formatCurrency(row.provider_amount)}</td>
                    <td>
                      <StatusBadge
                        status={row.status}
                        labels={Object.fromEntries(Object.entries(COMMISSION_STATUS).map(([key, meta]) => [key, meta.label]))}
                        tones={Object.fromEntries(Object.entries(COMMISSION_STATUS).map(([key, meta]) => [key, meta.tone]))}
                      />
                    </td>
                    <td className="text-xs text-stone-600">
                      <p>{formatDateTime(row.created_at)}</p>
                      {row.settled_at && <p>settle {formatDateTime(row.settled_at)}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <Pagination meta={list.meta} onPageChange={list.setPage} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-100 px-4 py-3">
        <p className="text-xs text-stone-600">
          Pelunasan per provider menyelesaikan seluruh komisi pending milik provider tersebut, termasuk yang tidak tampil di halaman ini.
        </p>
        <Button
          variant="secondary"
          className="btn-sm"
          disabled={!providerId}
          onClick={() => setSettlingProvider(true)}
        >
          Settle semua pending provider terpilih
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => settle({ ids: selected })}
        loading={busy}
        title="Settle komisi terpilih"
        description={`${selected.length} komisi akan ditandai sudah disettle dan provider menerima pemberitahuan.`}
        confirmLabel="Settle komisi"
      />

      <ConfirmDialog
        open={settlingProvider}
        onClose={() => setSettlingProvider(false)}
        onConfirm={() => settle({ provider_id: Number(providerId) })}
        loading={busy}
        title="Settle semua komisi provider"
        description="Seluruh komisi pending milik provider terpilih akan ditandai sudah disettle. Pastikan pencairan dana sudah dilakukan."
        confirmLabel="Settle semua"
      />
    </div>
  )
}
