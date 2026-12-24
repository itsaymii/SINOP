import { useEffect, useRef, useState } from 'react'
import { CloudOff, Plus, X } from 'lucide-react'

import { useLanguage } from '../i18n/LanguageContext'
import { fetchAccounts, fetchCategories } from '../lib/finance'
import { cleanAmount, errorText, todayIso } from '../lib/forms'
import { flushQueue, pendingCount, QUEUE_EVENT, saveTransaction } from '../lib/offlineQueue'

const fieldClass =
  'w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-400'

// A button that is always on screen, for adding a gastos or kita in a few taps.
// It also sends transactions that were saved while offline.
export function QuickAdd({ authToken, userId }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [accounts, setAccounts] = useState([])
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({ amount: '', transaction_type: 'expense', category: '', account: '', notes: '' })
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)
  const [pending, setPending] = useState(() => pendingCount())
  const amountRef = useRef(null)

  useEffect(() => {
    function sync() {
      flushQueue(authToken, userId).catch(() => {})
    }
    function updatePending(event) {
      setPending(event.detail)
    }
    sync()
    window.addEventListener('online', sync)
    window.addEventListener(QUEUE_EVENT, updatePending)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener(QUEUE_EVENT, updatePending)
    }
  }, [authToken, userId])

  useEffect(() => {
    if (!open) return undefined
    let active = true
    setMessage(null)
    Promise.all([fetchAccounts(authToken), fetchCategories(authToken)])
      .then(([accountData, categoryData]) => {
        if (!active) return
        const usable = accountData.filter((account) => account.is_active !== false)
        setAccounts(usable)
        setCategories(categoryData)
        setForm((current) => ({ ...current, account: current.account || String(usable[0]?.id || '') }))
      })
      .catch(() => {
        // Offline: keep what was loaded last time.
      })
    const timer = setTimeout(() => amountRef.current?.focus(), 50)
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      active = false
      clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, authToken])

  const shownCategories = categories.filter((category) => category.category_type === form.transaction_type).slice(0, 10)

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage(null)
    if (!form.account) {
      setMessage({ type: 'error', text: t('fx.quick.needAccount') })
      return
    }
    setSaving(true)
    try {
      const result = await saveTransaction(
        authToken,
        {
          amount: cleanAmount(form.amount),
          transaction_type: form.transaction_type,
          category: form.category || null,
          account: form.account,
          transaction_date: todayIso(),
          notes: form.notes,
        },
        userId,
      )
      setMessage({ type: 'success', text: result?.queued ? t('fx.quick.queued') : t('fx.quick.saved') })
      setForm((current) => ({ ...current, amount: '', notes: '' }))
      setTimeout(() => setOpen(false), result?.queued ? 1800 : 900)
    } catch (requestError) {
      setMessage({ type: 'error', text: errorText(requestError, t) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('fx.quick.open')}
        className="fixed bottom-5 right-5 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] text-white shadow-[0_16px_40px_rgba(15,118,110,0.35)] transition hover:-translate-y-0.5 sm:bottom-8 sm:right-8"
      >
        <Plus className="h-7 w-7" aria-hidden="true" />
        {pending ? (
          <span className="absolute -right-1 -top-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-400 px-1.5 text-xs font-black text-slate-950" title={t('fx.quick.pending', { count: pending })}>
            {pending}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-6" onClick={() => setOpen(false)}>
          <form
            onSubmit={handleSubmit}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-add-title"
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[2rem] bg-white p-6 shadow-2xl sm:rounded-[2rem]"
          >
            <div className="flex items-center justify-between">
              <h2 id="quick-add-title" className="text-xl font-black text-slate-950">{t('fx.quick.title')}</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label={t('fx.common.close')} className="rounded-full p-2 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {!navigator.onLine ? (
              <p className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
                <CloudOff className="h-4 w-4" aria-hidden="true" />
                {t('fx.quick.offline')}
              </p>
            ) : null}

            <div role="group" aria-label={t('app.common.type')} className="mt-5 grid grid-cols-2 gap-2 rounded-full bg-slate-100 p-1">
              {['expense', 'income'].map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={form.transaction_type === type}
                  onClick={() => setForm((current) => ({ ...current, transaction_type: type, category: '' }))}
                  className={`rounded-full py-2 text-sm font-bold transition ${form.transaction_type === type ? (type === 'expense' ? 'bg-slate-950 text-white' : 'bg-emerald-600 text-white') : 'text-slate-600'}`}
                >
                  {t(`app.transactionType.${type}`)}
                </button>
              ))}
            </div>

            <label className="mt-5 block">
              <span className="text-sm font-semibold text-slate-800">{t('app.common.amount')}</span>
              <input
                ref={amountRef}
                type="text"
                inputMode="decimal"
                required
                value={form.amount}
                onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                placeholder="0"
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-4 text-3xl font-black text-slate-950 outline-none focus:border-emerald-400"
              />
            </label>

            {shownCategories.length ? (
              <div className="mt-4">
                <p className="text-sm font-semibold text-slate-800">{t('app.common.category')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {shownCategories.map((category) => {
                    const active = form.category === String(category.id)
                    return (
                      <button
                        key={category.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setForm((current) => ({ ...current, category: active ? '' : String(category.id) }))}
                        className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${active ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'}`}
                      >
                        {category.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{t('app.common.account')}</span>
                <select value={form.account} onChange={(event) => setForm((current) => ({ ...current, account: event.target.value }))} className={`${fieldClass} mt-2`}>
                  {accounts.length ? null : <option value="">-</option>}
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>{account.name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{t('fx.quick.note')}</span>
                <input type="text" value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} className={`${fieldClass} mt-2`} />
              </label>
            </div>

            {message ? (
              <p role="status" className={`mt-4 rounded-2xl px-4 py-3 text-sm font-semibold ${message.type === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                {message.text}
              </p>
            ) : null}

            <button type="submit" disabled={saving} className="mt-5 w-full rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] py-3.5 text-base font-black text-white disabled:opacity-60">
              {saving ? t('fx.common.saving') : t('fx.quick.save')}
            </button>
          </form>
        </div>
      ) : null}
    </>
  )
}
