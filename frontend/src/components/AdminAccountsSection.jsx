import { useCallback, useEffect, useState } from 'react'
import { KeyRound, ShieldCheck, UserPlus } from 'lucide-react'
import { useLanguage } from '../i18n/LanguageContext'
import { createAdminAccount, fetchAdminAccounts, resetAdminPassword, setAdminAccountActive } from '../lib/finance'

const inputClass =
  'w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-600'

function StatusMessage({ status }) {
  if (!status) {
    return null
  }

  return (
    <div
      className={`rounded-2xl px-4 py-3 text-sm font-medium ${
        status.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
      }`}
    >
      {status.text}
    </div>
  )
}

export function AdminAccountsSection({ authToken, currentUser }) {
  const { t } = useLanguage()
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState(null)
  const [form, setForm] = useState({ full_name: '', email: '', password: '' })
  const [saving, setSaving] = useState(false)
  const [resetFor, setResetFor] = useState(null)
  const [resetPassword, setResetPassword] = useState('')
  const [busyId, setBusyId] = useState(null)

  const loadAccounts = useCallback(async () => {
    try {
      setAccounts(await fetchAdminAccounts(authToken))
    } catch (error) {
      setStatus({ type: 'error', text: error.message })
    } finally {
      setLoading(false)
    }
  }, [authToken])

  useEffect(() => {
    let cancelled = false
    fetchAdminAccounts(authToken)
      .then((rows) => {
        if (!cancelled) setAccounts(rows)
      })
      .catch((error) => {
        if (!cancelled) setStatus({ type: 'error', text: error.message })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [authToken])

  async function handleCreate(event) {
    event.preventDefault()
    if (!form.full_name.trim() || !form.email.trim() || !form.password) {
      setStatus({ type: 'error', text: t('app.adminAccounts.fillAll') })
      return
    }
    setSaving(true)
    setStatus(null)
    try {
      const created = await createAdminAccount(authToken, { ...form, full_name: form.full_name.trim(), email: form.email.trim() })
      setForm({ full_name: '', email: '', password: '' })
      setStatus({ type: 'success', text: t('app.adminAccounts.created', { email: created.email }) })
      await loadAccounts()
    } catch (error) {
      setStatus({ type: 'error', text: error.message })
    } finally {
      setSaving(false)
    }
  }

  async function handleReset(event) {
    event.preventDefault()
    if (!resetFor || !resetPassword) {
      return
    }
    setBusyId(resetFor.id)
    setStatus(null)
    try {
      await resetAdminPassword(authToken, resetFor.id, resetPassword)
      setStatus({ type: 'success', text: t('app.adminAccounts.passwordReset', { email: resetFor.email }) })
      setResetFor(null)
      setResetPassword('')
    } catch (error) {
      setStatus({ type: 'error', text: error.message })
    } finally {
      setBusyId(null)
    }
  }

  async function handleToggle(account) {
    const turningOff = account.is_active
    if (turningOff && !window.confirm(t('app.adminAccounts.confirmOff', { email: account.email }))) {
      return
    }
    setBusyId(account.id)
    setStatus(null)
    try {
      await setAdminAccountActive(authToken, account.id, !account.is_active)
      await loadAccounts()
    } catch (error) {
      setStatus({ type: 'error', text: error.message })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-950">{t('app.adminAccounts.title')}</h1>
            <p className="mt-1 text-sm text-slate-500">{t('app.adminAccounts.subtitle')}</p>
          </div>
        </div>
      </section>

      <StatusMessage status={status} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">{t('app.common.loading')}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {accounts.map((account) => {
                const isMe = account.id === currentUser?.id
                return (
                  <li key={account.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-950">
                        {account.full_name || account.email}
                        {isMe && <span className="ml-2 text-xs font-semibold text-slate-400">{t('app.adminAccounts.you')}</span>}
                      </p>
                      <p className="truncate text-sm text-slate-500">{account.email}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
                        <span className={`rounded-full px-2.5 py-1 ${account.is_superuser ? 'bg-violet-50 text-violet-700' : 'bg-blue-50 text-blue-700'}`}>
                          {account.is_superuser ? t('app.adminAccounts.superuser') : t('app.adminAccounts.admin')}
                        </span>
                        <span className={`rounded-full px-2.5 py-1 ${account.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                          {account.is_active ? t('app.adminAccounts.on') : t('app.adminAccounts.off')}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setResetFor(account)
                          setResetPassword('')
                        }}
                        className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                      >
                        {t('app.adminAccounts.resetPassword')}
                      </button>
                      {!isMe && (
                        <button
                          type="button"
                          disabled={busyId === account.id}
                          onClick={() => handleToggle(account)}
                          className={`rounded-full border px-4 py-2 text-sm font-bold disabled:opacity-60 ${
                            account.is_active ? 'border-rose-200 text-rose-600 hover:bg-rose-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {account.is_active ? t('app.adminAccounts.turnOff') : t('app.adminAccounts.turnOn')}
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="space-y-6">
          <form onSubmit={handleCreate} className="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <UserPlus className="h-5 w-5" />
              </div>
              <h3 className="text-base font-black text-slate-950">{t('app.adminAccounts.addTitle')}</h3>
            </div>
            <input className={inputClass} placeholder={t('app.adminAccounts.fullName')} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            <input className={inputClass} type="email" autoComplete="off" placeholder={t('app.adminAccounts.email')} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input className={inputClass} type="password" autoComplete="new-password" placeholder={t('app.adminAccounts.password')} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <p className="text-xs text-slate-500">{t('app.adminAccounts.passwordHint')}</p>
            <button type="submit" disabled={saving} className="w-full rounded-2xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60">
              {saving ? t('app.common.loading') : t('app.adminAccounts.add')}
            </button>
          </form>

          {resetFor && (
            <form onSubmit={handleReset} className="space-y-4 rounded-[2rem] border border-amber-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h3 className="text-base font-black text-slate-950">{t('app.adminAccounts.resetTitle', { email: resetFor.email })}</h3>
              </div>
              <input className={inputClass} type="password" autoComplete="new-password" placeholder={t('app.adminAccounts.newPassword')} value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} />
              <p className="text-xs text-slate-500">{t('app.adminAccounts.resetHint')}</p>
              <div className="flex gap-2">
                <button type="submit" disabled={!resetPassword || busyId === resetFor.id} className="flex-1 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60">
                  {t('app.common.save')}
                </button>
                <button type="button" onClick={() => setResetFor(null)} className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">
                  {t('app.common.cancel')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export function OwnPasswordForm({ onChange, onDone }) {
  const { t } = useLanguage()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [status, setStatus] = useState(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!current || !next) {
      setStatus({ type: 'error', text: t('app.adminAccounts.fillAll') })
      return
    }
    setSaving(true)
    setStatus(null)
    try {
      await onChange(current, next)
      setStatus({ type: 'success', text: t('app.adminAccounts.ownChanged') })
      setTimeout(onDone, 1500)
    } catch (error) {
      setStatus({ type: 'error', text: error.message })
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input className={inputClass} type="password" autoComplete="current-password" placeholder={t('app.adminAccounts.currentPassword')} value={current} onChange={(e) => setCurrent(e.target.value)} />
      <input className={inputClass} type="password" autoComplete="new-password" placeholder={t('app.adminAccounts.newPassword')} value={next} onChange={(e) => setNext(e.target.value)} />
      <StatusMessage status={status} />
      <button type="submit" disabled={saving} className="w-full rounded-2xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60">
        {t('app.adminAccounts.changeOwn')}
      </button>
    </form>
  )
}
