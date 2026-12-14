import { useCallback, useState } from 'react'
import { AlertTriangle, CheckCircle2, PiggyBank } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { fetchAdminBudgets } from '../../lib/finance'
import { currentMonth, money, monthLabel, numberText } from './format'
import { useAdminList } from './useAdminList'
import { Badge, Card, CardHeader, Cell, ListState, PageHeader, Pagination, SearchBox, StatCard, Table, fieldClass } from './ui'

function budgetTone(row) {
  if (row.percent >= 100) return 'rose'
  if (row.percent >= row.alert_threshold) return 'amber'
  return 'emerald'
}

const BAR_COLOR = { rose: 'bg-rose-500', amber: 'bg-amber-400', emerald: 'bg-emerald-500' }

export function BudgetsSection({ authToken }) {
  const { t, language } = useLanguage()
  const [month, setMonth] = useState(currentMonth())
  const [search, setSearch] = useState('')

  const fetcher = useCallback((query) => fetchAdminBudgets(authToken, query), [authToken])
  const list = useAdminList(fetcher, { month, search: search.trim() })
  const onTrack = Math.max(0, list.count - (list.over_limit || 0) - (list.near_limit || 0))

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('admin.menu.budgets')} title={t('admin.budgets.title')} description={t('admin.budgets.description')} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label={t('admin.budgets.over')} value={numberText(list.over_limit || 0, language)} icon={AlertTriangle} tone="rose" />
        <StatCard label={t('admin.budgets.near')} value={numberText(list.near_limit || 0, language)} icon={AlertTriangle} tone="amber" />
        <StatCard label={t('admin.budgets.onTrack')} value={numberText(onTrack, language)} icon={CheckCircle2} />
      </div>

      <Card>
        <CardHeader
          title={t('admin.budgets.listTitle', { month: monthLabel(month, language, { withYear: true }) })}
          icon={PiggyBank}
          action={
            <>
              <SearchBox value={search} onChange={setSearch} placeholder={t('admin.budgets.search')} />
              <label className="block">
                <span className="sr-only">{t('admin.budgets.month')}</span>
                <input type="month" aria-label={t('admin.budgets.month')} className={fieldClass} value={month} onChange={(event) => setMonth(event.target.value || currentMonth())} />
              </label>
            </>
          }
        />
        <ListState
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          isEmpty={!list.rows.length}
          emptyTitle={search ? t('admin.common.noMatch') : t('admin.budgets.empty')}
          emptyDescription={search ? t('admin.common.noMatchHint') : t('admin.budgets.emptyHint')}
        >
          <Table
            headers={[
              { label: t('admin.transactions.user') },
              { label: t('admin.common.category') },
              { label: t('admin.budgets.used') },
              { label: t('admin.budgets.spentOfLimit'), align: 'right' },
            ]}
          >
            {list.rows.map((row) => {
              const tone = budgetTone(row)
              return (
                <tr key={row.id} className="hover:bg-emerald-50/40">
                  <Cell>
                    <p className="max-w-[14rem] truncate font-semibold text-slate-900">{row.user}</p>
                    <p className="max-w-[14rem] truncate text-xs text-slate-500">{row.user_email}</p>
                  </Cell>
                  <Cell className="text-slate-700">{row.category}</Cell>
                  <Cell>
                    <div className="flex min-w-[10rem] items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className={`h-full rounded-full ${BAR_COLOR[tone]}`} style={{ width: `${Math.min(row.percent, 100)}%` }} />
                      </div>
                      <Badge tone={tone}>{row.percent}%</Badge>
                    </div>
                  </Cell>
                  <Cell align="right" className="whitespace-nowrap text-slate-700">
                    <span className="font-semibold text-slate-900">{money(row.spent)}</span> / {money(row.limit)}
                  </Cell>
                </tr>
              )
            })}
          </Table>
        </ListState>
        <Pagination page={list.page} count={list.count} pageSize={list.pageSize} onPage={list.setPage} />
      </Card>
    </div>
  )
}
