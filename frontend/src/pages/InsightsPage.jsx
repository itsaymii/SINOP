import { BarChart3, CalendarDays, ChevronLeft, ChevronRight, Lightbulb, PieChart, Receipt, TrendingUp } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { BarChart, Card, CardHeader, DonutChart, EmptyState, ErrorState, LoadingBlock, PageHeader, ProgressBar, Segmented, ShareBar, TrendBadge } from '../components/ui'
import { useLanguage } from '../i18n/LanguageContext'
import { useCurrency } from '../lib/currency'
import { fetchInsights } from '../lib/finance'
import { currentMonthKey, longMonthLabel, monthLabel, shiftMonth, shortDate } from '../lib/format'
import { formatMoney } from '../lib/money'

// Monday first, as the API sends them.
function weekdayNames(language) {
  const format = new Intl.DateTimeFormat(language === 'tl' ? 'fil-PH' : 'en-PH', { weekday: 'short' })
  // 2024-01-01 was a Monday.
  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2024, 0, 1 + index)))
}

function weekdayLongNames(language) {
  const format = new Intl.DateTimeFormat(language === 'tl' ? 'fil-PH' : 'en-PH', { weekday: 'long' })
  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2024, 0, 1 + index)))
}

// Plain-language observations drawn from the month's figures, most important first.
function buildTips({ data, t, money, language }) {
  const tips = []
  const summary = data.summary
  const income = Number(summary.income)
  const expense = Number(summary.expense)
  const categories = data.expense_categories

  if (income > 0 && expense > income) {
    tips.push({ tone: 'rose', text: t('app.ins.tipOverspent', { amount: money(expense - income) }) })
  }
  categories
    .filter((category) => category.budget && Number(category.total) > Number(category.budget))
    .slice(0, 2)
    .forEach((category) => {
      tips.push({ tone: 'rose', text: t('app.ins.tipOverBudget', { name: category.name || t('app.common.uncategorized'), amount: money(Number(category.total) - Number(category.budget)) }) })
    })
  if (summary.projected_expense && Number(summary.previous_expense) > 0 && Number(summary.projected_expense) > Number(summary.previous_expense) * 1.1) {
    tips.push({ tone: 'amber', text: t('app.ins.tipProjected', { amount: money(summary.projected_expense), previous: money(summary.previous_expense) }) })
  }
  if (summary.expense_change !== null && summary.expense_change >= 20) {
    tips.push({ tone: 'amber', text: t('app.ins.tipExpenseUp', { percent: Math.round(summary.expense_change) }) })
  }
  const rising = categories.filter((category) => category.change !== null && category.change >= 30 && Number(category.total) - Number(category.previous) > 0)
  if (rising[0]) {
    tips.push({ tone: 'amber', text: t('app.ins.tipCategoryUp', { name: rising[0].name || t('app.common.uncategorized'), percent: Math.round(rising[0].change) }) })
  }
  if (categories[0] && categories[0].share >= 40 && categories.length > 1) {
    tips.push({ tone: 'slate', text: t('app.ins.tipTopShare', { name: categories[0].name || t('app.common.uncategorized'), percent: Math.round(categories[0].share) }) })
  }
  const weekday = data.weekday.map(Number)
  const weekdayTotal = weekday.reduce((sum, value) => sum + value, 0)
  if (weekdayTotal > 0) {
    const top = weekday.indexOf(Math.max(...weekday))
    if (weekday[top] / weekdayTotal >= 0.25) {
      tips.push({ tone: 'slate', text: t('app.ins.tipWeekday', { day: weekdayLongNames(language)[top] }) })
    }
  }
  if (summary.expense_change !== null && summary.expense_change <= -10) {
    tips.push({ tone: 'emerald', text: t('app.ins.tipExpenseDown', { percent: Math.abs(Math.round(summary.expense_change)) }) })
  }
  if (summary.savings_rate !== null && summary.savings_rate >= 20) {
    tips.push({ tone: 'emerald', text: t('app.ins.tipSavingWell', { percent: Math.round(summary.savings_rate) }) })
  }
  if (!income && expense) {
    tips.push({ tone: 'slate', text: t('app.ins.tipNoIncome') })
  }
  return tips.slice(0, 5)
}

const tipDot = { rose: 'bg-rose-500', amber: 'bg-amber-500', emerald: 'bg-emerald-500', slate: 'bg-slate-400' }

function SimpleBars({ values, labels, formatValue, highlight, emptyText, height = 'h-36' }) {
  const max = Math.max(0, ...values)
  if (!max) {
    return <p className="py-8 text-center text-sm text-slate-500">{emptyText}</p>
  }
  return (
    <div className={`flex ${height} items-end gap-[3px]`}>
      {values.map((value, index) => (
        <div key={labels[index]} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${labels[index]}: ${formatValue(value)}`}>
          <div
            className={`w-full rounded-t-md ${index === highlight ? 'bg-[linear-gradient(180deg,#16a34a_0%,#0f766e_100%)]' : 'bg-emerald-200'}`}
            style={{ height: `${Math.max((value / max) * 100, value > 0 ? 3 : 0)}%` }}
          />
        </div>
      ))}
    </div>
  )
}

export function InsightsPage({ authToken }) {
  const { t, language } = useLanguage()
  const currency = useCurrency()
  const money = useCallback((value) => formatMoney(value, currency, { maximumFractionDigits: 0 }), [currency])
  const thisMonth = currentMonthKey()
  const [month, setMonth] = useState(thisMonth)
  const [months, setMonths] = useState(6)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      setData(await fetchInsights(authToken, { month, months }))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [authToken, month, months])

  useEffect(() => {
    load()
  }, [load])

  const tips = useMemo(() => (data ? buildTips({ data, t, money, language }) : []), [data, t, money, language])

  const header = (
    <PageHeader
      eyebrow={t('app.insights.eyebrow')}
      title={t('app.ins.title')}
      description={t('app.ins.subtitle')}
      action={
        <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
          <button type="button" onClick={() => setMonth((current) => shiftMonth(current, -1))} aria-label={t('app.plan.prevMonth')} className="rounded-full p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-36 text-center text-sm font-bold capitalize text-slate-900">{longMonthLabel(month, language)}</span>
          <button
            type="button"
            onClick={() => setMonth((current) => shiftMonth(current, 1))}
            disabled={month >= thisMonth}
            aria-label={t('app.plan.nextMonth')}
            className="rounded-full p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      }
    />
  )

  if (loading && !data) {
    return (
      <section className="space-y-6 p-1 sm:p-2">
        {header}
        <Card>
          <LoadingBlock rows={5} />
        </Card>
      </section>
    )
  }

  if (error && !data) {
    return (
      <section className="space-y-6 p-1 sm:p-2">
        {header}
        <Card>
          <ErrorState
            message={error}
            onRetry={() => {
              setLoading(true)
              load()
            }}
          />
        </Card>
      </section>
    )
  }

  if (!data.has_any_transactions) {
    return (
      <section className="space-y-6 p-1 sm:p-2">
        {header}
        <Card>
          <EmptyState title={t('app.ins.emptyTitle')} description={t('app.ins.emptyHint')} icon={BarChart3} />
          <div className="-mt-6 flex justify-center pb-10">
            <Link to="/transactions" className="rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-5 py-2.5 text-sm font-semibold text-white">
              {t('app.transactions.addTransaction')}
            </Link>
          </div>
        </Card>
      </section>
    )
  }

  const summary = data.summary
  const net = Number(summary.net)
  const isCurrent = month === thisMonth
  const series = data.series.map((item) => ({ ...item, label: monthLabel(item.month, language), income: Number(item.income), expense: Number(item.expense) }))
  const dailyValues = data.daily.map((item) => Number(item.total))
  const dailyLabels = data.daily.map((item) => shortDate(`${month}-${String(item.day).padStart(2, '0')}`, language))
  const todayIndex = isCurrent ? Number(new Date().getDate()) - 1 : -1
  const weekdayValues = data.weekday.map(Number)
  const weekdays = weekdayNames(language)
  const topWeekday = weekdayValues.indexOf(Math.max(...weekdayValues))
  const categories = data.expense_categories
  const donutSegments = categories.map((category) => ({ key: category.id ?? 'none', value: Number(category.total), color: category.color, label: `${category.name || t('app.common.uncategorized')}: ${money(category.total)}` }))

  const stats = [
    {
      key: 'income',
      label: t('app.insights.comparisonIncome'),
      value: money(summary.income),
      className: 'text-emerald-600',
      extra: <TrendBadge change={summary.income_change} label={t('app.dash.vsLastMonth')} />,
    },
    {
      key: 'expense',
      label: t('app.insights.comparisonExpenses'),
      value: money(summary.expense),
      className: 'text-slate-950',
      extra: <TrendBadge change={summary.expense_change} upIsGood={false} label={t('app.dash.vsLastMonth')} />,
    },
    {
      key: 'net',
      label: t('app.dash.netThisMonth'),
      value: `${net > 0 ? '+' : ''}${money(net)}`,
      className: net < 0 ? 'text-rose-600' : 'text-teal-700',
      extra: summary.savings_rate !== null ? <span className="text-xs text-slate-500">{t('app.ins.savingsRate', { percent: Math.round(summary.savings_rate) })}</span> : null,
    },
    {
      key: 'daily',
      label: t('app.ins.dailyAverage'),
      value: money(summary.average_daily_expense),
      className: 'text-slate-950',
      extra: summary.projected_expense ? <span className="text-xs text-slate-500">{t('app.ins.projected', { amount: money(summary.projected_expense) })}</span> : null,
    },
  ]

  return (
    <section className="space-y-6 p-1 sm:p-2">
      {header}
      {error ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">{error}</p> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.key} className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{stat.label}</p>
            <p className={`mt-2 truncate text-2xl font-bold tracking-tight ${stat.className}`}>{stat.value}</p>
            <div className="mt-1.5 min-h-5">{stat.extra}</div>
          </Card>
        ))}
      </div>

      {tips.length ? (
        <Card className="border-emerald-200/70">
          <CardHeader title={t('app.ins.tipsTitle')} subtitle={t('app.ins.tipsHint')} icon={Lightbulb} />
          <ul className="space-y-2.5 p-5 sm:p-6">
            {tips.map((tip) => (
              <li key={tip.text} className="flex gap-3 text-sm leading-6 text-slate-700">
                <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${tipDot[tip.tone]}`} />
                {tip.text}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title={t('app.ins.trendTitle')}
          subtitle={t('app.ins.trendHint')}
          icon={TrendingUp}
          action={
            <Segmented
              size="sm"
              label={t('app.ins.range')}
              value={String(months)}
              onChange={(value) => setMonths(Number(value))}
              options={[3, 6, 12].map((count) => ({ value: String(count), label: t('app.ins.monthsCount', { count }) }))}
            />
          }
        />
        <div className="p-5 sm:p-6">
          <BarChart
            data={series}
            formatValue={money}
            emptyText={t('app.insights.trendEmpty')}
            series={[
              { key: 'income', label: t('app.insights.comparisonIncome'), className: 'bg-emerald-500' },
              { key: 'expense', label: t('app.insights.comparisonExpenses'), className: 'bg-teal-800/70' },
            ]}
          />
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title={t('app.insights.breakdownTitle')} subtitle={longMonthLabel(month, language)} icon={PieChart} />
          {categories.length ? (
            <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-[200px_minmax(0,1fr)] md:items-start">
              <DonutChart segments={donutSegments} size={190} centerLabel={t('app.insights.comparisonExpenses')} centerValue={money(summary.expense)} />
              <ul className="space-y-4">
                {categories.map((category) => (
                  <li key={category.id ?? 'none'}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-800">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
                        <span className="truncate">{category.name || t('app.common.uncategorized')}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <TrendBadge change={category.change} upIsGood={false} label={t('app.dash.vsLastMonth')} />
                        <span className="font-bold text-slate-900">{money(category.total)}</span>
                      </span>
                    </div>
                    <div className="mt-1.5">
                      {category.budget ? (
                        <ProgressBar value={(Number(category.total) / Number(category.budget)) * 100} tone={Number(category.total) > Number(category.budget) ? 'rose' : Number(category.total) / Number(category.budget) >= 0.8 ? 'amber' : 'emerald'} height="h-2" />
                      ) : (
                        <ShareBar value={category.share} color={category.color} />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {t('app.ins.categoryLine', { share: Math.round(category.share), count: category.count })}
                      {category.budget ? ` · ${t('app.budgets.spentOf', { spent: money(category.total), amount: money(category.budget) })}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyState title={t('app.ins.noExpenses')} description={t('app.insights.breakdownEmpty')} icon={PieChart} />
          )}
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title={t('app.ins.topTitle')} subtitle={t('app.ins.topHint')} icon={Receipt} />
          {data.top_expenses.length ? (
            <ol className="divide-y divide-slate-100">
              {data.top_expenses.map((item, index) => (
                <li key={item.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700 ring-1 ring-emerald-100">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{item.notes || item.category || t('app.common.uncategorized')}</p>
                    <p className="truncate text-xs text-slate-500">
                      {[item.notes ? item.category : null, item.account, shortDate(item.date, language)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-slate-950">{money(item.amount)}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="p-5 text-sm text-slate-500 sm:p-6">{t('app.ins.noExpenses')}</p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title={t('app.ins.dailyTitle')} subtitle={t('app.ins.dailyHint')} icon={CalendarDays} />
          <div className="p-5 sm:p-6">
            <SimpleBars values={dailyValues} labels={dailyLabels} formatValue={money} highlight={todayIndex} emptyText={t('app.ins.noExpenses')} />
            <div className="mt-2 flex justify-between text-xs text-slate-400">
              <span>1</span>
              <span>{Math.ceil(dailyValues.length / 2)}</span>
              <span>{dailyValues.length}</span>
            </div>
          </div>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title={t('app.ins.weekdayTitle')} subtitle={t('app.ins.weekdayHint')} icon={BarChart3} />
          <div className="p-5 sm:p-6">
            <SimpleBars values={weekdayValues} labels={weekdays} formatValue={money} highlight={topWeekday} emptyText={t('app.ins.noExpenses')} />
            <div className="mt-2 flex gap-[3px] text-center text-xs text-slate-500">
              {weekdays.map((name) => (
                <span key={name} className="flex-1 truncate">
                  {name}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </section>
  )
}
