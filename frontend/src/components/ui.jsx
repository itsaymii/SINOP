import { AlertTriangle, ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Inbox, Loader2, Minus, Search, X } from 'lucide-react'
import { useEffect } from 'react'

import { useLanguage } from '../i18n/LanguageContext'

// Shared building blocks for the signed-in and admin pages, in the same look as the rest of Sinop.

export const fieldClass =
  'w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-400 focus:bg-emerald-50/40 focus:ring-4 focus:ring-emerald-500/10 disabled:bg-slate-50 disabled:text-slate-500'

const buttonStyles = {
  primary:
    'bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] text-white shadow-[0_14px_30px_rgba(16,185,129,0.22)] hover:-translate-y-0.5 hover:shadow-[0_18px_36px_rgba(16,185,129,0.28)]',
  secondary: 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800',
  danger: 'border border-rose-200 bg-white text-rose-600 hover:bg-rose-50',
  ghost: 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800',
}

export function Button({ variant = 'primary', icon: Icon, busy = false, className = '', children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      disabled={busy || props.disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 ${buttonStyles[variant]} ${className}`}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
      {children}
    </button>
  )
}

export function Card({ className = '', children }) {
  return (
    <section
      className={`rounded-[1.7rem] border border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.98)_0%,rgba(248,250,252,0.96)_100%)] shadow-[0_18px_50px_rgba(15,23,42,0.06)] ${className}`}
    >
      {children}
    </section>
  )
}

export function CardHeader({ title, subtitle, icon: Icon, action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        {Icon ? (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-slate-950">{title}</h2>
          {subtitle ? <p className="text-sm text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  )
}

export function PageHeader({ eyebrow, title, description, action }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">{eyebrow}</p> : null}
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p> : null}
      </div>
      {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
    </div>
  )
}

const toneStyles = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  teal: 'bg-teal-50 text-teal-700 ring-teal-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'emerald' }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{label}</p>
        {Icon ? (
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1 ${toneStyles[tone]}`}>
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p className="mt-3 truncate text-2xl font-bold tracking-tight text-slate-950">{value}</p>
      {hint ? <p className="mt-1 text-sm text-slate-500">{hint}</p> : null}
    </Card>
  )
}

export function Badge({ tone = 'slate', children }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${toneStyles[tone]}`}>
      {children}
    </span>
  )
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="relative block w-full sm:max-w-xs">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={`${fieldClass} pl-10`} />
    </label>
  )
}

export function SelectBox({ label, value, onChange, options, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="sr-only">{label}</span>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function FormField({ label, hint, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-semibold text-slate-800">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-slate-500">{hint}</span> : null}
    </label>
  )
}

export function Notice({ status, onClose }) {
  const { t } = useLanguage()
  if (!status) {
    return null
  }
  const isError = status.type === 'error'
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium ring-1 ${
        isError ? 'bg-rose-50 text-rose-700 ring-rose-100' : 'bg-emerald-50 text-emerald-800 ring-emerald-100'
      }`}
    >
      <span>{status.text}</span>
      {onClose ? (
        <button type="button" onClick={onClose} aria-label={t('admin.common.close')} className="rounded-full p-0.5 opacity-70 hover:opacity-100">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  )
}

export function LoadingBlock({ rows = 4 }) {
  const { t } = useLanguage()
  return (
    <div className="space-y-3 p-5 sm:p-6" aria-busy="true" aria-label={t('admin.common.loading')}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-12 animate-pulse rounded-2xl bg-slate-100" />
      ))}
    </div>
  )
}

export function EmptyState({ title, description, icon = Inbox }) {
  const Icon = icon
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="mt-4 font-semibold text-slate-900">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p> : null}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  const { t } = useLanguage()
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="mt-4 font-semibold text-slate-900">{t('admin.common.loadFailed')}</p>
      {message ? <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p> : null}
      {onRetry ? (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          {t('admin.common.retry')}
        </Button>
      ) : null}
    </div>
  )
}

// Shows a list's loading, error and empty states, and the list itself once there are rows.
export function ListState({ loading, error, onRetry, isEmpty, emptyTitle, emptyDescription, children }) {
  if (loading) {
    return <LoadingBlock />
  }
  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />
  }
  if (isEmpty) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />
  }
  return children
}

export function Pagination({ page, count, pageSize, onPage }) {
  const { t } = useLanguage()
  const pages = Math.max(1, Math.ceil(count / pageSize))
  if (count <= pageSize) {
    return null
  }
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, count)
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-500 sm:px-6">
      <span>{t('admin.common.showing', { first, last, count })}</span>
      <div className="flex items-center gap-2">
        <Button variant="secondary" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)} className="px-3">
          <span className="sr-only sm:not-sr-only">{t('admin.common.previous')}</span>
        </Button>
        <span className="font-semibold text-slate-700">{t('admin.common.pageOf', { page, pages })}</span>
        <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)} className="px-3">
          <span className="sr-only sm:not-sr-only">{t('admin.common.next')}</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

export function Table({ headers, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/70">
            {headers.map((header) => (
              <th
                key={header.key || header.label}
                scope="col"
                className={`px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 first:pl-5 sm:first:pl-6 ${header.align === 'right' ? 'text-right' : ''}`}
              >
                {header.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}

export function Cell({ align, className = '', children }) {
  return <td className={`px-5 py-3.5 align-middle first:pl-5 sm:first:pl-6 ${align === 'right' ? 'text-right' : ''} ${className}`}>{children}</td>
}

export function Modal({ title, onClose, size = 'md', children }) {
  const { t } = useLanguage()

  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`max-h-[90vh] w-full ${size === 'lg' ? 'max-w-3xl' : 'max-w-lg'} overflow-y-auto rounded-[1.7rem] border border-slate-200 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.25)]`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-950">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t('admin.common.close')} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  )
}

export function Avatar({ name }) {
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?'
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-emerald-200/70 bg-[linear-gradient(135deg,#ecfdf5_0%,#d1fae5_100%)] text-xs font-bold text-emerald-900">
      {initial}
    </span>
  )
}

// A simple bar chart drawn with plain elements, so no chart library is needed.
export function BarChart({ data, series, formatValue, emptyText }) {
  const max = Math.max(0, ...data.flatMap((item) => series.map((entry) => Number(item[entry.key] || 0))))
  if (!data.length || max === 0) {
    return <p className="py-10 text-center text-sm text-slate-500">{emptyText}</p>
  }
  return (
    <div>
      <div className="flex h-52 items-end gap-3 sm:gap-5">
        {data.map((item) => (
          <div key={item.label} className="flex h-full min-w-0 flex-1 flex-col justify-end">
            <div className="flex h-full items-end justify-center gap-1">
              {series.map((entry) => {
                const value = Number(item[entry.key] || 0)
                return (
                  <div
                    key={entry.key}
                    title={`${entry.label}: ${formatValue(value)}`}
                    className={`w-full max-w-7 rounded-t-lg ${entry.className}`}
                    style={{ height: `${Math.max((value / max) * 100, value > 0 ? 2 : 0)}%` }}
                  />
                )
              })}
            </div>
            <p className="mt-2 truncate text-center text-xs font-medium text-slate-500">{item.label}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
        {series.map((entry) => (
          <span key={entry.key} className="inline-flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${entry.className}`} />
            {entry.label}
          </span>
        ))}
      </div>
    </div>
  )
}

// A thin bar that shows a share from 0 to 100.
export function ShareBar({ value, color, className = 'bg-emerald-500' }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${color ? '' : className}`} style={{ width: `${width}%`, ...(color ? { backgroundColor: color } : {}) }} />
    </div>
  )
}

// Buttons in a row where one is picked, like a tab bar for a filter.
export function Segmented({ options, value, onChange, label, size = 'md' }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full border border-slate-200 bg-slate-50/80 p-1">
      {options.map((option) => {
        const active = option.value === value
        const Icon = option.icon
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex items-center gap-1.5 rounded-full font-semibold transition ${size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'} ${
              active ? 'bg-white text-emerald-800 shadow-[0_6px_16px_rgba(15,23,42,0.08)] ring-1 ring-emerald-200' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

// A small badge with the change from last period. For spending, going up is shown as bad.
export function TrendBadge({ change, upIsGood = true, label }) {
  if (change === null || change === undefined || Number.isNaN(Number(change))) {
    return null
  }
  const value = Number(change)
  const flat = Math.abs(value) < 0.5
  const good = flat ? null : value > 0 === upIsGood
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight
  const tone = flat ? 'bg-slate-100 text-slate-600' : good ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`} title={label}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {Math.abs(value).toFixed(Math.abs(value) >= 10 ? 0 : 1)}%
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  )
}

// A ring chart drawn with SVG. Each segment has a value and a color.
export function DonutChart({ segments, size = 180, thickness = 22, centerLabel, centerValue }) {
  const total = segments.reduce((sum, segment) => sum + Math.max(Number(segment.value) || 0, 0), 0)
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  let offset = 0
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#f1f5f9" strokeWidth={thickness} />
        {total > 0
          ? segments.map((segment, index) => {
              const length = (Math.max(Number(segment.value) || 0, 0) / total) * circumference
              const circle = (
                <circle
                  key={segment.key ?? index}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${Math.max(length - 2, 0)} ${circumference}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                >
                  <title>{segment.label}</title>
                </circle>
              )
              offset += length
              return circle
            })
          : null}
      </svg>
      {centerLabel || centerValue ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          {centerLabel ? <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{centerLabel}</span> : null}
          {centerValue ? <span className="mt-1 text-lg font-bold leading-tight text-slate-950">{centerValue}</span> : null}
        </div>
      ) : null}
    </div>
  )
}

// A colored progress bar with a tone that follows how full it is (for budgets: green, amber, red).
export function ProgressBar({ value, tone, color, height = 'h-2.5' }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0))
  const toneClass = tone === 'rose' ? 'bg-rose-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-[linear-gradient(90deg,#16a34a_0%,#0f766e_100%)]'
  return (
    <div className={`${height} w-full overflow-hidden rounded-full bg-slate-100`} role="progressbar" aria-valuenow={Math.round(width)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-all duration-500 ${color ? '' : toneClass}`} style={{ width: `${width}%`, ...(color ? { backgroundColor: color } : {}) }} />
    </div>
  )
}

// Budget tone from the share spent and the alert level.
// eslint-disable-next-line react-refresh/only-export-components
export function budgetTone(percent, alertAt = 80) {
  if (percent >= 100) {
    return 'rose'
  }
  if (percent >= alertAt) {
    return 'amber'
  }
  return 'emerald'
}
