import { useCallback, useState } from 'react'
import { Settings2, UserPlus, Users } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { createAdminUser, fetchAdminUsers, setUserActive } from '../../lib/finance'
import { numberText, shortDate } from '../../lib/format'
import { useAdminList } from './useAdminList'
import { UserDetailDialog } from './UserDetailDialog'
import { Avatar, Badge, Button, Card, CardHeader, Cell, FormField, ListState, Modal, Notice, PageHeader, Pagination, SearchBox, SelectBox, Table, fieldClass } from '../../components/ui'

export function UsersSection({ authToken, onSummaryChange }) {
  const { t, language } = useLanguage()
  const [search, setSearch] = useState('')
  const [state, setState] = useState('')
  const [activity, setActivity] = useState('')
  const [notice, setNotice] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [isAdding, setIsAdding] = useState(false)
  const [openUserId, setOpenUserId] = useState(null)

  const fetcher = useCallback((query) => fetchAdminUsers(authToken, query), [authToken])
  const list = useAdminList(fetcher, { search: search.trim(), status: state, activity })
  const filtered = Boolean(search || state || activity)

  async function toggle(user) {
    if (user.is_active && !window.confirm(t('admin.users.confirmOff', { email: user.email }))) {
      return
    }
    setBusyId(user.id)
    setNotice(null)
    try {
      const updated = await setUserActive(authToken, user.id, !user.is_active)
      list.setData((current) => ({ ...current, results: current.results.map((row) => (row.id === updated.id ? updated : row)) }))
      setNotice({ type: 'success', text: updated.is_active ? t('admin.users.turnedOn', { email: updated.email }) : t('admin.users.turnedOff', { email: updated.email }) })
      onSummaryChange()
    } catch (error) {
      setNotice({ type: 'error', text: error.message })
    } finally {
      setBusyId(null)
    }
  }

  function replaceRow(updated) {
    list.setData((current) => ({ ...current, results: current.results.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)) }))
    onSummaryChange()
  }

  function handleDeleted(email) {
    setOpenUserId(null)
    setNotice({ type: 'success', text: t('admin.users.deleted', { email }) })
    list.reload()
    onSummaryChange()
  }

  function handleCreated(user) {
    setIsAdding(false)
    setNotice({ type: 'success', text: t('admin.users.created', { email: user.email }) })
    list.reload()
    onSummaryChange()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('admin.menu.users')}
        title={t('admin.users.title')}
        description={t('admin.users.description')}
        action={
          <Button icon={UserPlus} onClick={() => setIsAdding(true)}>
            {t('admin.users.add')}
          </Button>
        }
      />

      <Notice status={notice} onClose={() => setNotice(null)} />

      <Card>
        <CardHeader
          title={t('admin.users.listTitle', { count: numberText(list.count, language) })}
          icon={Users}
          action={
            <>
              <SearchBox value={search} onChange={setSearch} placeholder={t('admin.users.search')} />
              <SelectBox
                label={t('admin.common.status')}
                value={state}
                onChange={setState}
                options={[
                  { value: '', label: t('admin.users.allStatus') },
                  { value: 'active', label: t('admin.users.active') },
                  { value: 'off', label: t('admin.users.off') },
                ]}
              />
              <SelectBox
                label={t('admin.users.activityFilter')}
                value={activity}
                onChange={setActivity}
                options={[
                  { value: '', label: t('admin.users.anyActivity') },
                  { value: 'recent', label: t('admin.users.recent') },
                  { value: 'quiet', label: t('admin.users.quiet') },
                  { value: 'never', label: t('admin.users.neverRecorded') },
                ]}
              />
            </>
          }
        />
        <ListState
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          isEmpty={!list.rows.length}
          emptyTitle={filtered ? t('admin.common.noMatch') : t('admin.users.empty')}
          emptyDescription={filtered ? t('admin.common.noMatchHint') : null}
        >
          <Table
            headers={[
              { label: t('admin.users.user') },
              { label: t('admin.users.joined') },
              { label: t('admin.users.lastActivity') },
              { label: t('admin.users.activity'), align: 'right' },
              { label: t('admin.common.status') },
              { label: t('admin.common.actions'), align: 'right' },
            ]}
          >
            {list.rows.map((user) => (
              <tr key={user.id} className="hover:bg-emerald-50/40">
                <Cell>
                  <div className="flex items-center gap-3">
                    <Avatar name={user.full_name || user.email} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{user.full_name || '—'}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                  </div>
                </Cell>
                <Cell className="whitespace-nowrap text-slate-600">{shortDate(user.date_joined, language)}</Cell>
                <Cell className="whitespace-nowrap text-slate-600">{user.last_activity ? shortDate(user.last_activity, language) : t('admin.users.never')}</Cell>
                <Cell align="right" className="whitespace-nowrap text-slate-600">
                  {t('admin.users.activityValue', { accounts: user.account_count, transactions: user.transaction_count })}
                </Cell>
                <Cell>
                  <Badge tone={user.is_active ? 'emerald' : 'slate'}>{user.is_active ? t('admin.users.active') : t('admin.users.off')}</Badge>
                </Cell>
                <Cell align="right">
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" icon={Settings2} onClick={() => setOpenUserId(user.id)} className="px-3 py-1.5 text-xs">
                      {t('admin.users.manage')}
                    </Button>
                    <Button variant={user.is_active ? 'ghost' : 'secondary'} busy={busyId === user.id} onClick={() => toggle(user)} className="px-3 py-1.5 text-xs">
                      {user.is_active ? t('admin.users.turnOff') : t('admin.users.turnOn')}
                    </Button>
                  </div>
                </Cell>
              </tr>
            ))}
          </Table>
        </ListState>
        <Pagination page={list.page} count={list.count} pageSize={list.pageSize} onPage={list.setPage} />
      </Card>

      {openUserId ? (
        <UserDetailDialog authToken={authToken} userId={openUserId} onClose={() => setOpenUserId(null)} onChanged={replaceRow} onDeleted={handleDeleted} />
      ) : null}

      {isAdding ? <AddUserDialog authToken={authToken} onClose={() => setIsAdding(false)} onCreated={handleCreated} /> : null}
    </div>
  )
}

function AddUserDialog({ authToken, onClose, onCreated }) {
  const { t } = useLanguage()
  const [form, setForm] = useState({ full_name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!form.full_name.trim() || !form.email.trim() || !form.password) {
      setError(t('admin.common.fillAll'))
      return
    }
    setSaving(true)
    setError('')
    try {
      const user = await createAdminUser(authToken, { ...form, full_name: form.full_name.trim(), email: form.email.trim() })
      onCreated(user)
    } catch (createError) {
      setError(createError.message)
      setSaving(false)
    }
  }

  return (
    <Modal title={t('admin.users.addTitle')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-500">{t('admin.users.addHint')}</p>
        <FormField label={t('admin.common.fullName')}>
          <input className={fieldClass} value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} autoFocus />
        </FormField>
        <FormField label={t('admin.common.email')}>
          <input className={fieldClass} type="email" autoComplete="off" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        </FormField>
        <FormField label={t('admin.common.password')} hint={t('admin.common.passwordHint')}>
          <input className={fieldClass} type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
        </FormField>
        <Notice status={error ? { type: 'error', text: error } : null} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t('admin.common.cancel')}
          </Button>
          <Button type="submit" busy={saving} icon={UserPlus}>
            {t('admin.users.add')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
