import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Info,
  Loader2,
  RefreshCw,
  Search,
  Star,
  X,
} from 'lucide-react'

export function Logo({ compact = false, light = false }) {
  const image = (
    <img
      src={compact ? '/brand/parkirku-mark.png' : '/brand/parkirku-logo.png'}
      alt="ParkirKu"
      width={compact ? 40 : 110}
      height={compact ? 40 : 36}
      className={compact ? 'h-10 w-10 object-contain' : 'h-9 w-auto object-contain'}
      decoding="async"
    />
  )

  if (light) {
    return (
      <span className="inline-flex items-center rounded-xl bg-white px-3 py-2 shadow-lg shadow-stone-950/25">
        {image}
      </span>
    )
  }

  return image
}

export function Spinner({ className }) {
  return <Loader2 className={clsx('h-4 w-4 animate-spin', className)} aria-hidden="true" />
}

export function Button({ loading = false, children, className, variant = 'primary', type = 'button', ...props }) {
  const variants = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    ghost: 'btn-ghost',
    danger: 'btn-danger',
  }
  return (
    <button
      type={type}
      className={clsx('btn', variants[variant], className)}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  )
}

export function Field({ label, htmlFor, error, hint, children, className }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="field-label">
          {label}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-stone-600">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}

export function Input({ className, invalid, ...props }) {
  return <input className={clsx('field-input', invalid && 'ring-rose-400 focus:ring-rose-600', className)} {...props} />
}

export function Textarea({ className, invalid, rows = 4, ...props }) {
  return (
    <textarea
      rows={rows}
      className={clsx('field-input resize-y', invalid && 'ring-rose-400 focus:ring-rose-600', className)}
      {...props}
    />
  )
}

export function Select({ className, invalid, children, ...props }) {
  return (
    <select className={clsx('field-input pr-8', invalid && 'ring-rose-400 focus:ring-rose-600', className)} {...props}>
      {children}
    </select>
  )
}

export function Checkbox({ label, id, className, ...props }) {
  const generatedId = useId()
  const inputId = id || generatedId
  return (
    <label htmlFor={inputId} className={clsx('flex cursor-pointer items-start gap-2.5 text-sm text-stone-700', className)}>
      <input id={inputId} type="checkbox" className="mt-0.5" {...props} />
      <span>{label}</span>
    </label>
  )
}

export function Alert({ variant = 'info', children, className, action }) {
  const config = {
    info: { icon: Info, cls: 'bg-brand-50 text-brand-900 ring-brand-200' },
    success: { icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-900 ring-emerald-200' },
    error: { icon: AlertCircle, cls: 'bg-rose-50 text-rose-900 ring-rose-200' },
  }[variant] || { icon: Info, cls: 'bg-brand-50 text-brand-900 ring-brand-200' }
  const Icon = config.icon
  return (
    <div
      role={variant === 'error' ? 'alert' : undefined}
      className={clsx('flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm ring-1', config.cls, className)}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 leading-relaxed">{children}</div>
      {action}
    </div>
  )
}

export function StatCard({ label, value, icon: Icon, hint, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    stone: 'bg-stone-100 text-stone-700',
  }
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-600">{label}</p>
          <p className="mt-2 truncate text-2xl font-extrabold tracking-tight text-stone-900">{value}</p>
          {hint && <p className="mt-1 text-xs text-stone-600">{hint}</p>}
        </div>
        {Icon && (
          <div className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tones[tone] || tones.brand)}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  )
}

export function StatusBadge({ status, labels = {}, tones = {} }) {
  const defaultTones = {
    active: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    approved: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    published: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    paid: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    resolved: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    pending: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    pending_payment: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    under_review: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200',
    in_progress: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200',
    confirmed: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200',
    reserved: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200',
    refunded: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200',
    rejected: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
    suspended: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
    failed: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
    cancelled: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
    inactive: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200',
    expired: 'bg-stone-100 text-stone-600 ring-1 ring-stone-200',
    draft: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200',
  }
  return (
    <span className={clsx('badge', tones[status] || defaultTones[status] || 'bg-stone-100 text-stone-700 ring-1 ring-stone-200')}>
      {labels[status] || status || '-'}
    </span>
  )
}

export function PageHeader({ title, description, actions, eyebrow }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-bold uppercase tracking-wider text-brand-700">{eyebrow}</p>}
        <h1 className="text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-stone-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function SectionCard({ title, description, actions, children, className, bodyClassName }) {
  return (
    <section className={clsx('card', className)}>
      {(title || actions) && (
        <div className="flex flex-col gap-2 border-b border-stone-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {title && <h2 className="text-sm font-bold text-stone-900">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-stone-600">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={clsx('p-5', bodyClassName)}>{children}</div>
    </section>
  )
}

export function DefinitionList({ items, columns = 1, className }) {
  return (
    <dl className={clsx('grid gap-x-6 gap-y-4', columns === 2 ? 'sm:grid-cols-2' : '', className)}>
      {items.filter(Boolean).map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-wide text-stone-500">{item.label}</dt>
          <dd className="mt-1 break-words text-sm font-medium text-stone-800">{item.value ?? '-'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function EmptyState({ icon: Icon, title, description, action, compact = false }) {
  return (
    <div className={clsx('flex flex-col items-center justify-center text-center', compact ? 'px-4 py-8' : 'px-4 py-14')}>
      {Icon && (
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-stone-500">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <p className="mt-3 text-sm font-semibold text-stone-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-stone-600">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function LoadingState({ label = 'Memuat data', rows = 4 }) {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <p className="flex items-center gap-2 text-sm text-stone-600">
        <Spinner /> {label}
      </p>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-12 animate-pulse rounded-xl bg-stone-100" />
      ))}
    </div>
  )
}

export function ErrorState({ message = 'Data gagal dimuat.', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center" role="alert">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="mt-3 text-sm font-semibold text-stone-900">Tidak dapat memuat data</p>
      <p className="mt-1 max-w-sm text-sm text-stone-600">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Coba lagi
        </Button>
      )}
    </div>
  )
}

export function Pagination({ meta, onPageChange, className }) {
  if (!meta || meta.last_page <= 1) return null
  const current = meta.current_page
  const last = meta.last_page
  const pages = []
  const start = Math.max(1, current - 2)
  const end = Math.min(last, current + 2)

  for (let page = start; page <= end; page += 1) pages.push(page)

  return (
    <nav className={clsx('flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between', className)} aria-label="Navigasi halaman">
      <p className="text-xs text-stone-600">
        Menampilkan {meta.from || 0} sampai {meta.to || 0} dari {meta.total || 0} data
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(current - 1)}
          disabled={current <= 1}
          className="btn btn-secondary btn-sm"
          aria-label="Halaman sebelumnya"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Sebelumnya
        </button>
        {start > 1 && (
          <>
            <PageButton page={1} active={false} onClick={onPageChange} />
            {start > 2 && <span className="px-1 text-xs text-stone-500">...</span>}
          </>
        )}
        {pages.map((page) => (
          <PageButton key={page} page={page} active={page === current} onClick={onPageChange} />
        ))}
        {end < last && (
          <>
            {end < last - 1 && <span className="px-1 text-xs text-stone-500">...</span>}
            <PageButton page={last} active={false} onClick={onPageChange} />
          </>
        )}
        <button
          type="button"
          onClick={() => onPageChange(current + 1)}
          disabled={current >= last}
          className="btn btn-secondary btn-sm"
          aria-label="Halaman berikutnya"
        >
          Berikutnya <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}

function PageButton({ page, active, onClick }) {
  return (
    <button
      type="button"
      onClick={() => onClick(page)}
      aria-label={`Halaman ${page}`}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-xs font-semibold',
        active ? 'bg-brand-700 text-white' : 'bg-white text-stone-700 ring-1 ring-inset ring-stone-300 hover:bg-stone-50'
      )}
    >
      {page}
    </button>
  )
}

export function DataTable({
  columns,
  rows,
  loading = false,
  error = '',
  onRetry,
  empty,
  rowKey = (row) => row.id,
  caption,
}) {
  return (
    <div className="overflow-x-auto">
      <table className="table-base min-w-full">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key || column.label} scope="col" className={column.headerClassName}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading &&
            Array.from({ length: 5 }).map((_, index) => (
              <tr key={`skeleton-${index}`}>
                {columns.map((column) => (
                  <td key={column.key || column.label}>
                    <div className="h-4 w-full max-w-[140px] animate-pulse rounded bg-stone-100" />
                  </td>
                ))}
              </tr>
            ))}
          {!loading && error && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-2">
                <ErrorState message={error} onRetry={onRetry} />
              </td>
            </tr>
          )}
          {!loading && !error && rows.length === 0 && (
            <tr>
              <td colSpan={columns.length}>{empty}</td>
            </tr>
          )}
          {!loading &&
            !error &&
            rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((column) => (
                  <td key={column.key || column.label} className={column.className}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  )
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const dialogRef = useRef(null)
  const titleId = useId()
  const descriptionId = useId()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const previouslyFocused = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusableSelector =
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const timer = window.setTimeout(() => {
      const dialog = dialogRef.current
      if (!dialog) return
      const first = dialog.querySelector(focusableSelector)
      ;(first || dialog).focus()
    }, 20)

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose?.()
        return
      }
      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      if (!dialog) return
      const focusables = Array.from(dialog.querySelectorAll(focusableSelector)).filter(
        (element) => element.offsetParent !== null
      )
      if (focusables.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus()
    }
  }, [open, onClose])

  if (!mounted || !open) return null

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-stone-950/50 p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={clsx(
          'relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl outline-none sm:rounded-2xl',
          sizes[size] || sizes.md
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-5 py-4">
          <div>
            {title && (
              <h2 id={titleId} className="text-base font-bold text-stone-900">
                {title}
              </h2>
            )}
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-stone-600">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            aria-label="Tutup dialog"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-stone-200 px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  loading = false,
  tone = 'danger',
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone-600">Tindakan ini akan langsung diterapkan. Pastikan data sudah benar.</p>
    </Modal>
  )
}

export function Tabs({ tabs, active, onChange, className }) {
  return (
    <div className={clsx('flex gap-1 overflow-x-auto border-b border-stone-200', className)} role="tablist" aria-label="Pilihan bagian">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={active === tab.key}
          onClick={() => onChange(tab.key)}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
            event.preventDefault()
            const index = tabs.findIndex((item) => item.key === active)
            const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : (index - 1 + tabs.length) % tabs.length
            onChange(tabs[next].key)
          }}
          className={clsx(
            'shrink-0 border-b-2 px-3 py-2.5 text-sm font-semibold transition',
            active === tab.key
              ? 'border-brand-700 text-brand-800'
              : 'border-transparent text-stone-600 hover:border-stone-300 hover:text-stone-900'
          )}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className="ml-1.5 rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-600">
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

export function StarRating({ value = 0, onChange, size = 'sm', label = 'Rating' }) {
  const stars = [1, 2, 3, 4, 5]
  const dimension = size === 'lg' ? 'h-6 w-6' : 'h-4 w-4'

  if (!onChange) {
    return (
      <span className="inline-flex items-center gap-0.5" aria-label={`${label} ${value} dari 5`}>
        {stars.map((star) => (
          <Star
            key={star}
            className={clsx(dimension, star <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-stone-300')}
            aria-hidden="true"
          />
        ))}
      </span>
    )
  }

  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      {stars.map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className="rounded p-0.5"
          aria-label={`Beri ${star} bintang`}
          aria-pressed={value === star}
        >
          <Star
            className={clsx(dimension, star <= value ? 'fill-amber-400 text-amber-400' : 'text-stone-300 hover:text-amber-300')}
            aria-hidden="true"
          />
        </button>
      ))}
    </div>
  )
}

export function CopyButton({ value, label = 'Salin' }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100 hover:text-stone-900"
      aria-label={`${label} ${value}`}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" /> : <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />}
      {copied ? 'Tersalin' : label}
    </button>
  )
}

export function SearchField({ value, onChange, onSubmit, placeholder = 'Cari data', label = 'Kata kunci', className }) {
  return (
    <form
      className={clsx('flex items-center gap-2', className)}
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit?.()
      }}
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -transtone-y-1/2 text-stone-400" aria-hidden="true" />
        <input
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label={label}
          className="field-input pl-9"
        />
      </div>
    </form>
  )
}
