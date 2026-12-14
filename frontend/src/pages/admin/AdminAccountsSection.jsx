import { useCallback, useEffect, useState } from 'react'
import { KeyRound, ShieldCheck, UserPlus } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { createAdminAccount, fetchAdminAccounts, resetAdminPassword, setAdminAccountActive } from '../../lib/finance'
import { Avatar, Badge, Button, Card, CardHeader, FormField, ListState, Modal, Notice, PageHeader, fieldClass } from '../../components/ui'

// Superuser only: add admins, give one a new password, or turn an admin account off.
export function AdminAccountsSection({ authToken, currentUser }) {
  const { t } = useLanguage()
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState(null)
  const [isAdding, setIsAdding] = useState(false)
  const [resetFor, setResetFor] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const reload = useCallback(() => setReloadKey((value) => value + 1), [])

  useEffect(() => {
    let cancelled = false
    fetchAdminAccounts(authToken)
      .then((rows) => {
        if (!cancelled) {
          setAccounts(rows)
          setError('')
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [authToken, reloadKey])

  async function toggle(account) {
    if (account.is_active && !window.confirm(t('app.adminAccounts.confirmOff', { email: account.email }))) {
      return
    }
    setBusyId(account.id)
    setNotice(null)
    try {
      await setAdminAccountActive(authToken, account.id, !account.is_active)
      setNotice({ type: 'success', text: account.is_active ? t('admin.users.turnedOff', { email: account.email }) : t('admin.users.turnedOn', { email: account.email }) })
      reload()
    } catch (toggleError) {
      setNotice({ type: 'error', text: toggleError.message })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('admin.menu.adminAccounts')}
        title={t('app.adminAccounts.title')}
        description={t('app.adminAccounts.subtitle')}
        action={
          <Button icon={UserPlus} onClick={() => setIsAdding(true)}>
            {t('app.adminAccounts.addTitle')}
          </Button>
        }
      />

      <Notice status={notice} onClose={() => setNotice(null)} />

      <Card>
        <CardHeader title={t('admin.accounts.listTitle', { count: accounts.length })} icon={ShieldCheck} />
        <ListState loading={loading} error={error} onRetry={reload} isEmpty={!accounts.length} emptyTitle={t('admin.accounts.empty')}>
          <ul className="divide-y divide-slate-100">
            {accounts.map((account) => {
              const isMe = account.id === currentUser?.id
              return (
                <li key={account.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={account.full_name || account.email} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {account.full_name || account.email}
                        {isMe ? <span className="ml-2 text-xs font-medium text-slate-400">{t('app.adminAccounts.you')}</span> : null}
                      </p>
                      <p className="truncate text-xs text-slate-500">{account.email}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={account.is_superuser ? 'teal' : 'sky'}>{account.is_superuser ? t('app.adminAccounts.superuser') : t('app.adminAccounts.admin')}</Badge>
                    <Badge tone={account.is_active ? 'emerald' : 'slate'}>{account.is_active ? t('app.adminAccounts.on') : t('app.adminAccounts.off')}</Badge>
                    <Button variant="secondary" icon={KeyRound} className="px-3 py-1.5 text-xs" onClick={() => setResetFor(account)}>
                      {t('app.adminAccounts.resetPassword')}
                    </Button>
                    {!isMe ? (
                      <Button variant={account.is_active ? 'danger' : 'secondary'} className="px-3 py-1.5 text-xs" busy={busyId === account.id} onClick={() => toggle(account)}>
                        {account.is_active ? t('app.adminAccounts.turnOff') : t('app.adminAccounts.turnOn')}
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </ListState>
      </Card>

      {isAdding ? (
        <AddAdminDialog
          authToken={authToken}
          onClose={() => setIsAdding(false)}
          onCreated={(created) => {
            setIsAdding(false)
            setNotice({ type: 'success', text: t('app.adminAccounts.created', { email: created.email }) })
            reload()
          }}
        />
      ) : null}

      {resetFor ? (
        <ResetPasswordDialog
          authToken={authToken}
          account={resetFor}
          onClose={() => setResetFor(null)}
          onDone={() => {
            setNotice({ type: 'success', text: t('app.adminAccounts.passwordReset', { email: resetFor.email }) })
            setResetFor(null)
          }}
        />
      ) : null}
    </div>
  )
}

function AddAdminDialog({ authToken, onClose, onCreated }) {
  const { t } = useLanguage()
  const [form, setForm] = useState({ full_name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!form.full_name.trim() || !form.email.trim() || !form.password) {
      setError(t('app.adminAccounts.fillAll'))
      return
    }
    setSaving(true)
    setError('')
    try {
      onCreated(await createAdminAccount(authToken, { ...form, full_name: form.full_name.trim(), email: form.email.trim() }))
    } catch (createError) {
      setError(createError.message)
      setSaving(false)
    }
  }

  return (
    <Modal title={t('app.adminAccounts.addTitle')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <FormField label={t('app.adminAccounts.fullName')}>
          <input className={fieldClass} value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} autoFocus />
        </FormField>
        <FormField label={t('app.adminAccounts.email')}>
          <input className={fieldClass} type="email" autoComplete="off" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        </FormField>
        <FormField label={t('app.adminAccounts.password')} hint={t('app.adminAccounts.passwordHint')}>
          <input className={fieldClass} type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
        </FormField>
        <Notice status={error ? { type: 'error', text: error } : null} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t('app.common.cancel')}
          </Button>
          <Button type="submit" icon={UserPlus} busy={saving}>
            {t('app.adminAccounts.add')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function ResetPasswordDialog({ authToken, account, onClose, onDone }) {
  const { t } = useLanguage()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!password) {
      setError(t('app.adminAccounts.fillAll'))
      return
    }
    setSaving(true)
    setError('')
    try {
      await resetAdminPassword(authToken, account.id, password)
      onDone()
    } catch (resetError) {
      setError(resetError.message)
      setSaving(false)
    }
  }

  return (
    <Modal title={t('app.adminAccounts.resetTitle', { email: account.email })} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <FormField label={t('app.adminAccounts.newPassword')} hint={t('app.adminAccounts.resetHint')}>
          <input className={fieldClass} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} autoFocus />
        </FormField>
        <Notice status={error ? { type: 'error', text: error } : null} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t('app.common.cancel')}
          </Button>
          <Button type="submit" icon={KeyRound} busy={saving}>
            {t('app.common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

// Lets any admin change their own password. They are signed out afterwards.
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormField label={t('app.adminAccounts.currentPassword')}>
        <input className={fieldClass} type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
      </FormField>
      <FormField label={t('app.adminAccounts.newPassword')} hint={t('app.adminAccounts.passwordHint')}>
        <input className={fieldClass} type="password" autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} />
      </FormField>
      <Notice status={status} />
      <div className="flex justify-end">
        <Button type="submit" busy={saving}>
          {t('app.adminAccounts.changeOwn')}
        </Button>
      </div>
    </form>
  )
}
