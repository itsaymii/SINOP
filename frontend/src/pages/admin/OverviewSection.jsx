import { ArrowRight, MessageSquare, ShieldAlert, TrendingDown, TrendingUp, UserPlus, Users, Wallet } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { dateTime, money, monthLabel, numberText, shortDate } from './format'
import { Avatar, Badge, BarChart, Button, Card, CardHeader, EmptyState, ErrorState, LoadingBlock, PageHeader, StatCard } from './ui'

export function OverviewSection({ summary, error, onRetry, onOpen, currentUser }) {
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

  const figures = summary.summary
  const firstName = (currentUser?.full_name || '').split(' ')[0]
  const trend = (summary.trend || []).map((item) => ({ ...item, label: monthLabel(item.month, language) }))
  const savings = Number(figures.monthly_savings)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('admin.overview.eyebrow')}
        title={firstName ? t('admin.overview.greeting', { name: firstName }) : t('admin.overview.title')}
        description={t('admin.overview.description')}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('admin.overview.users')}
          value={numberText(figures.total_users, language)}
          hint={t('admin.overview.usersHint', { active: numberText(figures.active_users, language), fresh: numberText(figures.new_users_this_month, language) })}
          icon={Users}
        />
        <StatCard
          label={t('admin.overview.transactions')}
          value={numberText(figures.total_transactions, language)}
          hint={t('admin.overview.transactionsHint', { count: numberText(figures.transactions_this_month, language) })}
          icon={Wallet}
          tone="teal"
        />
        <StatCard
          label={t('admin.overview.income')}
          value={money(figures.monthly_income)}
          hint={t('admin.overview.expensesHint', { amount: money(figures.monthly_expenses) })}
          icon={TrendingUp}
          tone="sky"
        />
        <StatCard
          label={t('admin.overview.net')}
          value={money(figures.monthly_savings)}
          hint={savings >= 0 ? t('admin.overview.netPositive') : t('admin.overview.netNegative')}
          icon={TrendingDown}
          tone={savings >= 0 ? 'emerald' : 'rose'}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader
            title={t('admin.overview.trendTitle')}
            subtitle={t('admin.overview.trendSubtitle')}
            icon={TrendingUp}
            action={
              <Button variant="ghost" onClick={() => onOpen('reports')}>
                {t('admin.overview.seeReports')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            }
          />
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

        <Card>
          <CardHeader title={t('admin.overview.needsYou')} icon={ShieldAlert} />
          <ul className="divide-y divide-slate-100">
            <AttentionRow
              icon={MessageSquare}
              label={t('admin.overview.openFeedback')}
              value={figures.open_feedback}
              tone={figures.open_feedback ? 'amber' : 'emerald'}
              onClick={() => onOpen('feedback')}
            />
            <AttentionRow
              icon={ShieldAlert}
              label={t('admin.overview.failedLogins')}
              value={figures.failed_logins_week}
              tone={figures.failed_logins_week ? 'rose' : 'emerald'}
              onClick={() => onOpen('logs')}
            />
            <AttentionRow
              icon={UserPlus}
              label={t('admin.overview.newUsers')}
              value={figures.new_users_this_month}
              tone="sky"
              onClick={() => onOpen('users')}
            />
          </ul>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title={t('admin.overview.recentUsers')}
            icon={Users}
            action={
              <Button variant="ghost" onClick={() => onOpen('users')}>
                {t('admin.common.seeAll')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            }
          />
          {summary.recent_users?.length ? (
            <ul className="divide-y divide-slate-100">
              {summary.recent_users.map((user) => (
                <li key={user.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                  <Avatar name={user.full_name || user.email} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{user.full_name || user.email}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">{shortDate(user.date_joined, language)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={t('admin.overview.noUsers')} />
          )}
        </Card>

        <Card>
          <CardHeader
            title={t('admin.overview.recentActivity')}
            icon={ShieldAlert}
            action={
              <Button variant="ghost" onClick={() => onOpen('logs')}>
                {t('admin.common.seeAll')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            }
          />
          {summary.logs?.length ? (
            <ul className="divide-y divide-slate-100">
              {summary.logs.map((log) => (
                <li key={log.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{log.title}</p>
                    <p className="truncate text-xs text-slate-500">{dateTime(log.created_at, language)}</p>
                  </div>
                  <Badge tone={log.status === 'failed' ? 'rose' : 'emerald'}>
                    {log.status === 'failed' ? t('admin.logs.failed') : t('admin.logs.success')}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={t('admin.logs.empty')} />
          )}
        </Card>
      </div>
    </div>
  )
}

function AttentionRow({ icon, label, value, tone, onClick }) {
  const Icon = icon
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-emerald-50/60 sm:px-6">
        <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        <span className="flex-1 text-sm font-medium text-slate-700">{label}</span>
        <Badge tone={tone}>{value}</Badge>
        <ArrowRight className="h-4 w-4 text-slate-300" aria-hidden="true" />
      </button>
    </li>
  )
}
