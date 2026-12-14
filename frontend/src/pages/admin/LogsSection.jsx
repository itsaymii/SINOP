import { useCallback, useState } from 'react'
import { ShieldAlert } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { fetchAdminLogs } from '../../lib/finance'
import { dateTime, numberText } from '../../lib/format'
import { useAdminList } from './useAdminList'
import { Badge, Card, CardHeader, Cell, ListState, PageHeader, Pagination, SearchBox, SelectBox, Table } from '../../components/ui'

export function LogsSection({ authToken }) {
  const { t, language } = useLanguage()
  const [state, setState] = useState('')
  const [search, setSearch] = useState('')

  const fetcher = useCallback((query) => fetchAdminLogs(authToken, query), [authToken])
  const list = useAdminList(fetcher, { status: state, search: search.trim() })

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('admin.menu.logs')} title={t('admin.logs.title')} description={t('admin.logs.description')} />

      <Card>
        <CardHeader
          title={t('admin.logs.listTitle', { count: numberText(list.count, language) })}
          icon={ShieldAlert}
          action={
            <>
              <SearchBox value={search} onChange={setSearch} placeholder={t('admin.logs.search')} />
              <SelectBox
                label={t('admin.common.status')}
                value={state}
                onChange={setState}
                options={[
                  { value: '', label: t('admin.logs.all') },
                  { value: 'failed', label: t('admin.logs.failed') },
                  { value: 'success', label: t('admin.logs.success') },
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
          emptyTitle={search || state ? t('admin.common.noMatch') : t('admin.logs.empty')}
          emptyDescription={search || state ? t('admin.common.noMatchHint') : null}
        >
          <Table
            headers={[
              { label: t('admin.logs.event') },
              { label: t('admin.logs.account') },
              { label: t('admin.logs.ip') },
              { label: t('admin.logs.time') },
              { label: t('admin.common.status') },
            ]}
          >
            {list.rows.map((log) => (
              <tr key={log.id} className="hover:bg-emerald-50/40">
                <Cell className="max-w-[22rem] font-medium text-slate-900">
                  <span className="line-clamp-2 break-words">{log.title}</span>
                </Cell>
                <Cell className="text-slate-600">{log.user || t('admin.logs.noAccount')}</Cell>
                <Cell className="whitespace-nowrap font-mono text-xs text-slate-500">{log.ip_address || '—'}</Cell>
                <Cell className="whitespace-nowrap text-slate-600">{dateTime(log.created_at, language)}</Cell>
                <Cell>
                  <Badge tone={log.status === 'failed' ? 'rose' : 'emerald'}>{log.status === 'failed' ? t('admin.logs.failed') : t('admin.logs.success')}</Badge>
                </Cell>
              </tr>
            ))}
          </Table>
        </ListState>
        <Pagination page={list.page} count={list.count} pageSize={list.pageSize} onPage={list.setPage} />
      </Card>
    </div>
  )
}
