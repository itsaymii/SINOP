import { useEffect, useState } from 'react'
import { KeyRound, Pencil, Power, ShieldCheck, Trash2 } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { deleteAdminUser, fetchAdminUser, resetUserPassword, updateAdminUser } from '../../lib/finance'
import { dateTime, money, numberText, shortDate } from '../../lib/format'
import { Avatar, Badge, Button, ErrorState, FormField, LoadingBlock, Modal, Notice, fieldClass } from '../../components/ui'

// Everything an admin can see and change for one user. It shows counts and totals only,
// never single transactions, and opening it is written to the security log.
export function UserDetailDialog({ authToken, userId, onClose, onChanged, onDeleted }) {
  const { t, language } = useLanguage()
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchAdminUser(authToken, userId)
      .then((data) => {
        if (!cancelled) {
          setUser(data)
          setError('')
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message)
      })
    return () => {
      cancelled = true
    }
  }, [authToken, userId, reloadKey])

  function applyUpdate(updated, text) {
    setUser((current) => ({ ...current, ...updated }))
    onChanged(updated)
    setNotice({ type: 'success', text })
  }

  const title = user ? user.full_name || user.email : t('admin.users.detailTitle')

  return (
    <Modal title={title} onClose={onClose} size="lg">
      {!user ? (
        error ? <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} /> : <LoadingBlock rows={5} />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={user.full_name || user.email} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-900">{user.email}</p>
              <p className="text-sm text-slate-500">
                {t('admin.users.joinedOn', { date: shortDate(user.date_joined, language) })} ·{' '}
                {user.last_activity ? t('admin.users.lastActiveOn', { date: shortDate(user.last_activity, language) }) : t('admin.users.noActivity')}
              </p>
            </div>
            <Badge tone={user.is_active ? 'emerald' : 'slate'}>{user.is_active ? t('admin.users.active') : t('admin.users.off')}</Badge>
          </div>

          <p className="flex items-start gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{t('admin.users.detailPrivacy')}</span>
          </p>

          <Notice status={notice} onClose={() => setNotice(null)} />

          <DetailFigures details={user.details} />

          {user.recent_security?.length ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{t('admin.users.recentSecurity')}</p>
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-100">
                {user.recent_security.map((log) => (
                  <li key={log.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <span className="min-w-0 truncate text-slate-700">{log.title}</span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                      {dateTime(log.created_at, language)}
                      <Badge tone={log.status === 'failed' ? 'rose' : 'emerald'}>{log.status === 'failed' ? t('admin.logs.failed') : t('admin.logs.success')}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <EditDetailsForm authToken={authToken} user={user} onSaved={(updated) => applyUpdate(updated, t('admin.users.detailsSaved'))} />
          <ResetPasswordForm authToken={authToken} user={user} onDone={() => setNotice({ type: 'success', text: t('admin.users.passwordReset', { email: user.email }) })} />
          <AccessToggle authToken={authToken} user={user} onSaved={(updated) => applyUpdate(updated, updated.is_active ? t('admin.users.turnedOn', { email: updated.email }) : t('admin.users.turnedOff', { email: updated.email }))} />
          <DeleteUserForm authToken={authToken} user={user} onDeleted={() => onDeleted(user.email)} />
        </div>
      )}
    </Modal>
  )
}

function DetailFigures({ details }) {
  const { t, language } = useLanguage()
  const figures = [
    { label: t('admin.users.figAccounts'), value: t('admin.users.figAccountsValue', { count: numberText(details.accounts, language), active: numberText(details.active_accounts, language) }) },
    { label: t('admin.users.figTransactions'), value: numberText(details.transactions, language) },
    {
      label: t('admin.users.figRecording'),
      value: details.first_transaction_date ? `${shortDate(details.first_transaction_date, language)} – ${shortDate(details.last_transaction_date, language)}` : t('admin.common.none'),
    },
    {
      label: t('admin.users.figBudgets'),
      value: details.budgets_this_month ? t('admin.users.figBudgetsValue', { count: details.budgets_this_month, over: details.budgets_over }) : t('admin.common.none'),
      warn: details.budgets_over > 0,
    },
    {
      label: t('admin.users.figGoals'),
      value: details.goals ? t('admin.users.figGoalsValue', { count: details.goals, done: details.goals_completed, progress: details.goals_progress ?? 0 }) : t('admin.common.none'),
    },
    { label: t('admin.users.figFeedback'), value: numberText(details.feedback, language) },
    { label: t('admin.users.figFailed'), value: numberText(details.failed_logins_week, language), warn: details.failed_logins_week > 0 },
  ]
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {figures.map((item) => (
          <div key={item.label} className="rounded-2xl border border-slate-100 bg-white px-4 py-3">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className={`mt-0.5 font-semibold ${item.warn ? 'text-rose-700' : 'text-slate-900'}`}>{item.value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-100 bg-white px-4 py-3">
        <p className="text-xs font-medium text-slate-500">{t('admin.users.figThisMonth')}</p>
        {details.this_month.length ? (
          details.this_month.map((row) => (
            <p key={row.currency} className="mt-0.5 font-semibold text-slate-900">
              {t('admin.users.figThisMonthValue', { income: money(row.income, row.currency), expense: money(row.expense, row.currency) })}
            </p>
          ))
        ) : (
          <p className="mt-0.5 font-semibold text-slate-900">{t('admin.common.none')}</p>
        )}
      </div>
    </div>
  )
}

function Section({ icon, title, hint, tone = 'slate', children }) {
  const Icon = icon
  const border = tone === 'rose' ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200'
  return (
    <section className={`rounded-2xl border p-4 sm:p-5 ${border}`}>
      <div className="mb-3 flex items-start gap-3">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone === 'rose' ? 'text-rose-600' : 'text-emerald-700'}`} aria-hidden="true" />
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {hint ? <p className="mt-0.5 text-xs text-slate-500">{hint}</p> : null}
        </div>
      </div>
      {children}
    </section>
  )
}

function EditDetailsForm({ authToken, user, onSaved }) {
  const { t } = useLanguage()
  const [form, setForm] = useState({ full_name: user.full_name || '', email: user.email })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const changes = {}
  if (form.full_name.trim() !== (user.full_name || '')) changes.full_name = form.full_name.trim()
  if (form.email.trim().toLowerCase() !== user.email) changes.email = form.email.trim()

  async function submit(event) {
    event.preventDefault()
    if (!form.full_name.trim() || !form.email.trim()) {
      setError(t('admin.common.fillAll'))
      return
    }
    setSaving(true)
    setError('')
    try {
      onSaved(await updateAdminUser(authToken, user.id, changes))
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Section icon={Pencil} title={t('admin.users.editTitle')} hint={t('admin.users.editHint')}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label={t('admin.common.fullName')}>
          <input className={fieldClass} value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} />
        </FormField>
        <FormField label={t('admin.common.email')}>
          <input className={fieldClass} type="email" autoComplete="off" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        </FormField>
        <div className="sm:col-span-2">
          <Notice status={error ? { type: 'error', text: error } : null} />
        </div>
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" busy={saving} disabled={!Object.keys(changes).length}>
            {t('admin.common.save')}
          </Button>
        </div>
      </form>
    </Section>
  )
}

function ResetPasswordForm({ authToken, user, onDone }) {
  const { t } = useLanguage()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!password) {
      setError(t('admin.common.fillAll'))
      return
    }
    setSaving(true)
    setError('')
    try {
      await resetUserPassword(authToken, user.id, password)
      setPassword('')
      onDone()
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Section icon={KeyRound} title={t('admin.users.resetTitle')} hint={t('admin.users.resetHint')}>
      <form onSubmit={submit} className="space-y-3">
        <FormField label={t('admin.users.newPassword')} hint={t('admin.common.passwordHint')}>
          <input className={fieldClass} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </FormField>
        <Notice status={error ? { type: 'error', text: error } : null} />
        <div className="flex justify-end">
          <Button type="submit" variant="secondary" icon={KeyRound} busy={saving}>
            {t('admin.users.resetButton')}
          </Button>
        </div>
      </form>
    </Section>
  )
}

function AccessToggle({ authToken, user, onSaved }) {
  const { t } = useLanguage()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function toggle() {
    if (user.is_active && !window.confirm(t('admin.users.confirmOff', { email: user.email }))) {
      return
    }
    setSaving(true)
    setError('')
    try {
      onSaved(await updateAdminUser(authToken, user.id, { is_active: !user.is_active }))
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Section icon={Power} title={t('admin.users.accessTitle')} hint={user.is_active ? t('admin.users.accessHintOn') : t('admin.users.accessHintOff')}>
      <Notice status={error ? { type: 'error', text: error } : null} />
      <div className="flex justify-end">
        <Button variant={user.is_active ? 'danger' : 'primary'} icon={Power} busy={saving} onClick={toggle}>
          {user.is_active ? t('admin.users.turnOff') : t('admin.users.turnOn')}
        </Button>
      </div>
    </Section>
  )
}

function DeleteUserForm({ authToken, user, onDeleted }) {
  const { t } = useLanguage()
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const matches = confirm.trim().toLowerCase() === user.email.toLowerCase()

  async function submit(event) {
    event.preventDefault()
    if (!matches) {
      return
    }
    setDeleting(true)
    setError('')
    try {
      await deleteAdminUser(authToken, user.id, confirm.trim())
      onDeleted()
    } catch (deleteError) {
      setError(deleteError.message)
      setDeleting(false)
    }
  }

  return (
    <Section icon={Trash2} title={t('admin.users.deleteTitle')} hint={t('admin.users.deleteHint')} tone="rose">
      <form onSubmit={submit} className="space-y-3">
        <FormField label={t('admin.users.deleteConfirm', { email: user.email })}>
          <input className={fieldClass} autoComplete="off" value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder={user.email} />
        </FormField>
        <Notice status={error ? { type: 'error', text: error } : null} />
        <div className="flex justify-end">
          <Button type="submit" variant="danger" icon={Trash2} busy={deleting} disabled={!matches}>
            {t('admin.users.deleteButton')}
          </Button>
        </div>
      </form>
    </Section>
  )
}
