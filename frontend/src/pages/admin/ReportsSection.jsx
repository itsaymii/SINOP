import { Download, FileBarChart, PieChart, Users } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { downloadCsv, money, monthLabel, numberText } from './format'
import { BarChart, Button, Card, CardHeader, EmptyState, ErrorState, LoadingBlock, PageHeader, StatCard } from './ui'

export function ReportsSection({ summary, error, onRetry }) {
  const { t, language } = useLanguage()

  if (error && !summary) {
    return (
      <Card>
        <ErrorState message={error} onRetry={onRetry} />
      </Card>
    )
  }
  if (!summary) {
    return (
      <Card>
        <LoadingBlock rows={6} />
      </Card>
    )
  }

  const trend = (summary.trend || []).map((item) => ({ ...item, label: monthLabel(item.month, language) }))
  const totals = trend.reduce(
    (sum, item) => ({ income: sum.income + Number(item.income), expense: sum.expense + Number(item.expense), users: sum.users + item.new_users }),
    { income: 0, expense: 0, users: 0 }
  )
  const categories = summary.top_categories || []
  const topTotal = Math.max(1, ...categories.map((item) => Number(item.total)))
  const expenseThisMonth = Number(summary.summary.monthly_expenses) || 0

  function exportTrend() {
    downloadCsv(
      `sinop-report-${new Date().toISOString().slice(0, 10)}.csv`,
      [t('admin.reports.month'), t('admin.common.income'), t('admin.common.expense'), t('admin.transactions.net'), t('admin.reports.transactionCount'), t('admin.reports.newUsers')],
      trend.map((item) => [item.month, item.income, item.expense, (Number(item.income) - Number(item.expense)).toFixed(2), item.transactions, item.new_users])
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('admin.menu.reports')}
        title={t('admin.reports.title')}
        description={t('admin.reports.description')}
        action={
          <Button variant="secondary" icon={Download} onClick={exportTrend}>
            {t('admin.common.exportCsv')}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label={t('admin.reports.income6')} value={money(totals.income)} tone="emerald" />
        <StatCard label={t('admin.reports.expense6')} value={money(totals.expense)} tone="rose" />
        <StatCard label={t('admin.reports.users6')} value={numberText(totals.users, language)} tone="sky" />
      </div>

      <Card>
        <CardHeader title={t('admin.overview.trendTitle')} subtitle={t('admin.overview.trendSubtitle')} icon={FileBarChart} />
        <div className="p-5 sm:p-6">
          <BarChart
            data={trend}
            series={[
              { key: 'income', label: t('admin.common.income'), className: 'bg-emerald-500' },
              { key: 'expense', label: t('admin.common.expense'), className: 'bg-teal-300' },
            ]}
            formatValue={money}
            emptyText={t('admin.overview.noTrend')}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={t('admin.reports.topCategories')} subtitle={t('admin.reports.topCategoriesHint')} icon={PieChart} />
          {categories.length ? (
            <ul className="space-y-4 p-5 sm:p-6">
              {categories.map((item) => (
                <li key={item.name}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2 font-medium text-slate-800">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="shrink-0 text-slate-600">
                      {money(item.total)}
                      {expenseThisMonth ? <span className="ml-2 text-xs text-slate-400">{Math.round((Number(item.total) / expenseThisMonth) * 100)}%</span> : null}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-[linear-gradient(90deg,#16a34a_0%,#0f766e_100%)]" style={{ width: `${(Number(item.total) / topTotal) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={t('admin.reports.noCategories')} />
          )}
        </Card>

        <Card>
          <CardHeader title={t('admin.reports.signups')} subtitle={t('admin.reports.signupsHint')} icon={Users} />
          <div className="p-5 sm:p-6">
            <BarChart
              data={trend}
              series={[{ key: 'new_users', label: t('admin.reports.newUsers'), className: 'bg-sky-400' }]}
              formatValue={(value) => numberText(value, language)}
              emptyText={t('admin.reports.noSignups')}
            />
          </div>
        </Card>
      </div>
    </div>
  )
}
