import { useCallback, useState } from 'react'
import { Bell, History, Send } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { broadcastNotification, fetchBroadcastHistory } from '../../lib/finance'
import { dateTime, numberText } from '../../lib/format'
import { useAdminList } from './useAdminList'
import { Badge, Button, Card, CardHeader, FormField, ListState, Notice, PageHeader, Pagination, fieldClass } from '../../components/ui'

const TYPES = ['system', 'security', 'budget']
const TYPE_TONE = { system: 'sky', security: 'rose', budget: 'amber' }
const EMPTY = { notification_type: 'system', title: '', message: '' }

export function NotificationsSection({ authToken }) {
  const { t, language } = useLanguage()
  const [form, setForm] = useState(EMPTY)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState(null)

  const fetcher = useCallback((query) => fetchBroadcastHistory(authToken, query), [authToken])
  const history = useAdminList(fetcher, {}, 10)

  async function send(event) {
    event.preventDefault()
    if (!form.title.trim() || !form.message.trim()) {
      setNotice({ type: 'error', text: t('admin.common.fillAll') })
      return
    }
    if (!window.confirm(t('admin.notifications.confirm', { title: form.title.trim() }))) {
      return
    }
    setSending(true)
    setNotice(null)
    try {
      const result = await broadcastNotification(authToken, { ...form, title: form.title.trim(), message: form.message.trim() })
      setForm(EMPTY)
      setNotice({ type: 'success', text: t('admin.notifications.sent', { count: numberText(result.sent_to, language) }) })
      history.reload()
    } catch (error) {
      setNotice({ type: 'error', text: error.message })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('admin.menu.notifications')} title={t('admin.notifications.title')} description={t('admin.notifications.description')} />

      <Notice status={notice} onClose={() => setNotice(null)} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader title={t('admin.notifications.compose')} icon={Bell} />
          <form onSubmit={send} className="space-y-4 p-5 sm:p-6">
            <FormField label={t('admin.common.type')}>
              <select className={fieldClass} value={form.notification_type} onChange={(event) => setForm({ ...form, notification_type: event.target.value })}>
                {TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`admin.notifications.type.${type}`)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label={t('admin.notifications.titleLabel')}>
              <input className={fieldClass} maxLength={255} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder={t('admin.notifications.titlePlaceholder')} />
            </FormField>
            <FormField label={t('admin.notifications.message')} hint={t('admin.notifications.messageHint', { count: form.message.length })}>
              <textarea
                className={`${fieldClass} min-h-32 resize-y`}
                maxLength={2000}
                value={form.message}
                onChange={(event) => setForm({ ...form, message: event.target.value })}
                placeholder={t('admin.notifications.messagePlaceholder')}
              />
            </FormField>
            <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-xs leading-5 text-emerald-900 ring-1 ring-emerald-100">{t('admin.notifications.who')}</p>
            <div className="flex justify-end">
              <Button type="submit" icon={Send} busy={sending}>
                {t('admin.notifications.send')}
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title={t('admin.notifications.history')} icon={History} />
          <ListState loading={history.loading} error={history.error} onRetry={history.reload} isEmpty={!history.rows.length} emptyTitle={t('admin.notifications.noHistory')}>
            <ul className="divide-y divide-slate-100">
              {history.rows.map((item) => (
                <li key={item.id} className="px-5 py-4 sm:px-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={TYPE_TONE[item.notification_type] || 'slate'}>{t(`admin.notifications.type.${item.notification_type}`)}</Badge>
                    <p className="font-semibold text-slate-900">{item.title}</p>
                  </div>
                  <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-6 text-slate-600">{item.message}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    {t('admin.notifications.sentMeta', { count: numberText(item.recipients_count, language), when: dateTime(item.created_at, language), who: item.sent_by || '—' })}
                  </p>
                </li>
              ))}
            </ul>
          </ListState>
          <Pagination page={history.page} count={history.count} pageSize={history.pageSize} onPage={history.setPage} />
        </Card>
      </div>
    </div>
  )
}
