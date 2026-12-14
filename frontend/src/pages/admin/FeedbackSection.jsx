import { useCallback, useState } from 'react'
import { CheckCircle2, Mail, MessageSquare, RotateCcw } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { fetchAdminFeedback, updateFeedbackStatus } from '../../lib/finance'
import { dateTime, numberText } from '../../lib/format'
import { useAdminList } from './useAdminList'
import { Avatar, Badge, Button, Card, CardHeader, ListState, Notice, PageHeader, Pagination, SearchBox, SelectBox } from '../../components/ui'

export function FeedbackSection({ authToken, onSummaryChange }) {
  const { t, language } = useLanguage()
  const [state, setState] = useState('unresolved')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [notice, setNotice] = useState(null)

  const fetcher = useCallback((query) => fetchAdminFeedback(authToken, query), [authToken])
  const list = useAdminList(fetcher, { status: state, search: search.trim() })

  async function setStatus(item, nextStatus) {
    setBusyId(item.id)
    setNotice(null)
    try {
      const updated = await updateFeedbackStatus(authToken, item.id, nextStatus)
      if (state && state !== updated.status) {
        list.setData((current) => ({ ...current, count: current.count - 1, results: current.results.filter((row) => row.id !== item.id) }))
      } else {
        list.setData((current) => ({ ...current, results: current.results.map((row) => (row.id === updated.id ? updated : row)) }))
      }
      setNotice({ type: 'success', text: nextStatus === 'resolved' ? t('admin.feedback.markedResolved') : t('admin.feedback.markedOpen') })
      onSummaryChange()
    } catch (error) {
      setNotice({ type: 'error', text: error.message })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('admin.menu.feedback')} title={t('admin.feedback.title')} description={t('admin.feedback.description')} />

      <Notice status={notice} onClose={() => setNotice(null)} />

      <Card>
        <CardHeader
          title={t('admin.feedback.listTitle', { count: numberText(list.count, language) })}
          icon={MessageSquare}
          action={
            <>
              <SearchBox value={search} onChange={setSearch} placeholder={t('admin.feedback.search')} />
              <SelectBox
                label={t('admin.common.status')}
                value={state}
                onChange={setState}
                options={[
                  { value: 'unresolved', label: t('admin.feedback.open') },
                  { value: 'resolved', label: t('admin.feedback.resolved') },
                  { value: '', label: t('admin.feedback.all') },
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
          emptyTitle={search ? t('admin.common.noMatch') : state === 'unresolved' ? t('admin.feedback.emptyOpen') : t('admin.feedback.empty')}
          emptyDescription={search ? t('admin.common.noMatchHint') : null}
        >
          <ul className="divide-y divide-slate-100">
            {list.rows.map((item) => {
              const name = item.user || t('admin.feedback.guest')
              const resolved = item.status === 'resolved'
              return (
                <li key={item.id} className="px-5 py-4 sm:px-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <Avatar name={name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">{name}</p>
                        <span className="text-xs text-slate-500">{item.email}</span>
                        <Badge tone={resolved ? 'emerald' : 'amber'}>{resolved ? t('admin.feedback.resolved') : t('admin.feedback.open')}</Badge>
                      </div>
                      <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-slate-700">{item.message}</p>
                      <p className="mt-2 text-xs text-slate-400">{dateTime(item.created_at, language)}</p>
                    </div>
                    <div className="flex shrink-0 gap-2 sm:flex-col">
                      <a
                        href={`mailto:${item.email}?subject=${encodeURIComponent(t('admin.feedback.replySubject'))}`}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        <Mail className="h-4 w-4" aria-hidden="true" />
                        {t('admin.feedback.reply')}
                      </a>
                      {resolved ? (
                        <Button variant="secondary" icon={RotateCcw} className="px-3 py-1.5 text-xs" busy={busyId === item.id} onClick={() => setStatus(item, 'unresolved')}>
                          {t('admin.feedback.reopen')}
                        </Button>
                      ) : (
                        <Button icon={CheckCircle2} className="px-3 py-1.5 text-xs" busy={busyId === item.id} onClick={() => setStatus(item, 'resolved')}>
                          {t('admin.feedback.resolve')}
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </ListState>
        <Pagination page={list.page} count={list.count} pageSize={list.pageSize} onPage={list.setPage} />
      </Card>
    </div>
  )
}
