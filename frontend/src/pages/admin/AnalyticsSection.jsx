import { useEffect, useState } from 'react'
import { Activity, BarChart3, Download, Landmark, PiggyBank, ShieldCheck, Target, TrendingDown, TrendingUp, Users, Wallet } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { fetchAdminAnalytics } from '../../lib/finance'
import { downloadCsv, money, monthLabel, numberText } from '../../lib/format'
import { BarChart, Button, Card, CardHeader, ErrorState, LoadingBlock, PageHeader, SelectBox, ShareBar, StatCard } from '../../components/ui'

const PERIODS = [1, 3, 6, 12]

function rateText(value) {
  return value === null || value === undefined ? '—' : `${value}%`
}

export function AnalyticsSection({ authToken }) {
  const { t, language } = useLanguage()
  const [months, setMonths] = useState('6')
  const [currency, setCurrency] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const requestKey = `${months}|${currency}|${reloadKey}`
  const [loadedKey, setLoadedKey] = useState(null)
  const loading = loadedKey !== requestKey

  useEffect(() => {
    let cancelled = false
    fetchAdminAnalytics(authToken, { months, currency })
      .then((payload) => {
        if (!cancelled) {
          setData(payload)
          setError('')
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message)
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey)
      })
    return () => {
      cancelled = true
    }
  }, [authToken, months, currency, requestKey])

  const header = (
    <PageHeader
      eyebrow={t('admin.menu.analytics')}
      title={t('admin.analytics.title')}
      description={t('admin.analytics.description')}
      action={
        <div className="flex flex-wrap gap-2">
          <SelectBox
            label={t('admin.analytics.period')}
            value={months}
            onChange={setMonths}
            options={PERIODS.map((value) => ({ value: String(value), label: t(`admin.analytics.period${value}`) }))}
          />
          {data?.currencies?.length > 1 ? (
            <SelectBox
              label={t('admin.analytics.currency')}
              value={currency || data.currency}
              onChange={setCurrency}
              options={data.currencies.map((item) => ({ value: item.code, label: item.code }))}
            />
          ) : null}
          <Button variant="secondary" icon={Download} disabled={!data} onClick={() => exportCsv(data, t, language)}>
            {t('admin.common.exportCsv')}
          </Button>
        </div>
      }
    />
  )

  if (!data) {
    return (
      <div className="space-y-6">
        {header}
        <Card>{error ? <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} /> : <LoadingBlock rows={6} />}</Card>
      </div>
    )
  }

  const code = data.currency
  const cash = (value) => money(value, code)
  const trend = data.trend.map((item) => ({ ...item, label: monthLabel(item.month, language) }))
  const net = Number(data.money.net)

  return (
    <div className={`space-y-6 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
      {header}

      <p className="flex items-start gap-2 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-sm text-emerald-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('admin.analytics.privacy', { currency: code })}</span>
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t('admin.analytics.income')} value={cash(data.money.income)} hint={t('admin.analytics.usersWithRecords', { count: numberText(data.money.users_with_records, language) })} icon={TrendingUp} />
        <StatCard label={t('admin.analytics.expense')} value={cash(data.money.expense)} hint={t('admin.analytics.perUser', { amount: cash(data.money.average_expense_per_user) })} icon={TrendingDown} tone="teal" />
        <StatCard
          label={t('admin.analytics.savingsRate')}
          value={rateText(data.money.savings_rate)}
          hint={t('admin.analytics.netValue', { amount: cash(data.money.net) })}
          icon={PiggyBank}
          tone={net >= 0 ? 'emerald' : 'rose'}
        />
        <StatCard
          label={t('admin.analytics.activeUsers')}
          value={rateText(data.users.active_rate)}
          hint={t('admin.analytics.activeHint', { active: numberText(data.users.active_30_days, language), total: numberText(data.users.total, language) })}
          icon={Activity}
          tone="sky"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title={t('admin.analytics.trendTitle')} subtitle={t('admin.analytics.trendHint')} icon={BarChart3} />
          <div className="p-5 sm:p-6">
            <BarChart
              data={trend}
              series={[
                { key: 'income', label: t('admin.common.income'), className: 'bg-emerald-500' },
                { key: 'expense', label: t('admin.common.expense'), className: 'bg-teal-300' },
              ]}
              formatValue={cash}
              emptyText={t('admin.analytics.noRecords')}
            />
            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center sm:grid-cols-6">
              {trend.map((item) => (
                <div key={item.month}>
                  <p className="text-xs text-slate-500">{item.label}</p>
                  <p className={`text-sm font-semibold ${item.savings_rate !== null && item.savings_rate < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{rateText(item.savings_rate)}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-xs text-slate-400">{t('admin.analytics.rateRow')}</p>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('admin.analytics.saversTitle')} subtitle={t('admin.analytics.saversHint')} icon={PiggyBank} />
          <SaversList savers={data.savers} />
        </Card>
      </div>

      <Card>
        <CardHeader title={t('admin.analytics.categoriesTitle')} subtitle={t('admin.analytics.categoriesHint')} icon={Wallet} />
        {data.categories.length ? (
          <ul className="divide-y divide-slate-100">
            {data.categories.map((item, index) => (
              <li key={`${item.name}-${index}`} className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[1.4fr_2fr_1fr] sm:items-center sm:gap-6 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-5 text-right text-xs font-semibold text-slate-400">{index + 1}</span>
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="truncate font-semibold text-slate-900">{item.name || t('admin.analytics.noCategory')}</span>
                </div>
                <div className="flex items-center gap-3">
                  <ShareBar value={item.share} color={item.color} />
                  <span className="w-12 shrink-0 text-right text-sm font-semibold text-slate-700">{item.share}%</span>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-semibold text-slate-900">{cash(item.total)}</p>
                  <p className="text-xs text-slate-500">{t('admin.analytics.categoryUsers', { users: numberText(item.users, language), amount: cash(item.average_per_user) })}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-6 py-10 text-center text-sm text-slate-500">{t('admin.analytics.noRecords')}</p>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <BudgetsCard budgets={data.budgets} />
        <GoalsCard goals={data.goals} cash={cash} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title={t('admin.analytics.usersTitle')} subtitle={t('admin.analytics.usersHint')} icon={Users} />
          <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4 sm:p-6">
            <MiniFigure label={t('admin.analytics.activeShort')} value={data.users.active_30_days} tone="text-emerald-700" />
            <MiniFigure label={t('admin.analytics.quiet')} value={data.users.quiet} tone="text-amber-700" />
            <MiniFigure label={t('admin.analytics.never')} value={data.users.never_recorded} tone="text-slate-700" />
            <MiniFigure label={t('admin.analytics.newUsers')} value={data.users.new_in_period} tone="text-sky-700" />
          </div>
          <div className="border-t border-slate-100 p-5 sm:p-6">
            <BarChart
              data={trend}
              series={[
                { key: 'users_with_records', label: t('admin.analytics.recordingUsers'), className: 'bg-emerald-400' },
                { key: 'new_users', label: t('admin.analytics.newUsers'), className: 'bg-sky-300' },
              ]}
              formatValue={(value) => numberText(value, language)}
              emptyText={t('admin.analytics.noRecords')}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title={t('admin.analytics.accountsTitle')} subtitle={t('admin.analytics.accountsHint')} icon={Landmark} />
          {data.accounts.length ? (
            <ul className="divide-y divide-slate-100">
              {data.accounts.map((item) => (
                <li key={item.type} className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                  <span className="font-medium text-slate-800">{t(`admin.accountType.${item.type}`)}</span>
                  <span className="text-right text-sm text-slate-600">{t('admin.analytics.accountCount', { count: numberText(item.count, language), users: numberText(item.users, language) })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-6 py-10 text-center text-sm text-slate-500">{t('admin.analytics.noAccounts')}</p>
          )}
        </Card>
      </div>
    </div>
  )
}

function MiniFigure({ label, value, tone }) {
  const { language } = useLanguage()
  return (
    <div className="rounded-2xl border border-slate-100 bg-white px-4 py-3">
      <p className={`text-2xl font-bold ${tone}`}>{numberText(value, language)}</p>
      <p className="mt-0.5 text-xs font-medium text-slate-500">{label}</p>
    </div>
  )
}

function SaversList({ savers }) {
  const { t, language } = useLanguage()
  const groups = [
    { key: 'over_20', className: 'bg-emerald-500' },
    { key: 'from_10_to_20', className: 'bg-emerald-300' },
    { key: 'under_10', className: 'bg-amber-300' },
    { key: 'overspent', className: 'bg-rose-400' },
    { key: 'no_income', className: 'bg-slate-300' },
  ]
  const total = groups.reduce((sum, group) => sum + (savers[group.key] || 0), 0)
  if (!total) {
    return <p className="px-6 py-10 text-center text-sm text-slate-500">{t('admin.analytics.noRecords')}</p>
  }
  return (
    <ul className="space-y-4 p-5 sm:p-6">
      {groups.map((group) => {
        const count = savers[group.key] || 0
        const share = Math.round((count * 100) / total)
        return (
          <li key={group.key}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium text-slate-700">{t(`admin.analytics.savers.${group.key}`)}</span>
              <span className="font-semibold text-slate-900">
                {numberText(count, language)} <span className="font-normal text-slate-400">· {share}%</span>
              </span>
            </div>
            <ShareBar value={share} className={group.className} />
          </li>
        )
      })}
    </ul>
  )
}

function BudgetsCard({ budgets }) {
  const { t, language } = useLanguage()
  return (
    <Card>
      <CardHeader
        title={t('admin.analytics.budgetsTitle')}
        subtitle={t('admin.analytics.budgetsHint', { month: monthLabel(budgets.month, language, { withYear: true }) })}
        icon={Target}
      />
      {budgets.total ? (
        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-3xl font-bold text-slate-950">{rateText(budgets.kept_rate)}</p>
              <p className="text-sm text-slate-500">{t('admin.analytics.keptRate', { users: numberText(budgets.users_with_budgets, language) })}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <MiniFigure label={t('admin.analytics.budgetWithin')} value={budgets.within} tone="text-emerald-700" />
            <MiniFigure label={t('admin.analytics.budgetNear')} value={budgets.near} tone="text-amber-700" />
            <MiniFigure label={t('admin.analytics.budgetOver')} value={budgets.over} tone="text-rose-700" />
          </div>
          {budgets.most_over.length ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{t('admin.analytics.mostOver')}</p>
              <ul className="space-y-2">
                {budgets.most_over.map((item) => (
                  <li key={item.name} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="truncate font-medium text-slate-800">{item.name}</span>
                    </span>
                    <span className="text-slate-600">{t('admin.analytics.overValue', { over: item.over, budgets: item.budgets, rate: item.over_rate })}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="px-6 py-10 text-center text-sm text-slate-500">{t('admin.analytics.noBudgets')}</p>
      )}
    </Card>
  )
}

function GoalsCard({ goals, cash }) {
  const { t, language } = useLanguage()
  return (
    <Card>
      <CardHeader title={t('admin.analytics.goalsTitle')} subtitle={t('admin.analytics.goalsHint')} icon={PiggyBank} />
      {goals.total ? (
        <div className="space-y-5 p-5 sm:p-6">
          <div>
            <div className="flex items-end justify-between gap-3">
              <p className="text-3xl font-bold text-slate-950">{rateText(goals.progress)}</p>
              <p className="text-right text-sm text-slate-500">{t('admin.analytics.goalsSaved', { saved: cash(goals.saved), target: cash(goals.target) })}</p>
            </div>
            <div className="mt-3">
              <ShareBar value={goals.progress} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <MiniFigure label={t('admin.analytics.goalsTotal')} value={goals.total} tone="text-slate-900" />
            <MiniFigure label={t('admin.analytics.goalsDone')} value={goals.completed} tone="text-emerald-700" />
            <MiniFigure label={t('admin.analytics.goalsLate')} value={goals.overdue} tone="text-rose-700" />
          </div>
          <p className="text-sm text-slate-500">{t('admin.analytics.goalsUsers', { users: numberText(goals.users_with_goals, language) })}</p>
        </div>
      ) : (
        <p className="px-6 py-10 text-center text-sm text-slate-500">{t('admin.analytics.noGoals')}</p>
      )}
    </Card>
  )
}

function exportCsv(data, t, language) {
  const code = data.currency
  const trendRows = data.trend.map((item) => [
    monthLabel(item.month, language, { withYear: true }),
    item.income,
    item.expense,
    item.savings_rate ?? '',
    item.users_with_records,
    item.new_users,
  ])
  const categoryRows = data.categories.map((item) => [item.name || t('admin.analytics.noCategory'), item.total, item.share, item.users, item.average_per_user])
  downloadCsv(
    `sinop-analytics-${data.period.start}-${data.period.end}-${code}.csv`,
    [t('admin.analytics.csvMonth'), `${t('admin.common.income')} (${code})`, `${t('admin.common.expense')} (${code})`, t('admin.analytics.savingsRate'), t('admin.analytics.recordingUsers'), t('admin.analytics.newUsers')],
    [
      ...trendRows,
      [],
      [t('admin.common.category'), `${t('admin.common.amount')} (${code})`, t('admin.analytics.csvShare'), t('admin.analytics.csvUsers'), t('admin.analytics.csvAverage')],
      ...categoryRows,
    ]
  )
}
