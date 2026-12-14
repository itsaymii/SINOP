import { Activity, ArrowRight, BarChart3, Database, MessageSquare, ShieldAlert, Tags, UserPlus, UserX, Users } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { dateTime, monthLabel, numberText, shortDate } from '../../lib/format'
import { Avatar, Badge, BarChart, Button, Card, CardHeader, EmptyState, ErrorState, LoadingBlock, PageHeader, StatCard } from '../../components/ui'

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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('admin.overview.eyebrow')}
        title={firstName ? t('admin.overview.greeting', { name: firstName }) : t('admin.overview.title')}
        description={t('admin.overview.description')}
        action={
          <Button icon={BarChart3} onClick={() => onOpen('analytics')}>
            {t('admin.overview.openAnalytics')}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('admin.overview.users')}
          value={numberText(figures.total_users, language)}
          hint={t('admin.overview.usersHint', { off: numberText(figures.total_users - figures.active_users, language), fresh: numberText(figures.new_users_this_month, language) })}
          icon={Users}
        />
        <StatCard
          label={t('admin.overview.active')}
          value={numberText(figures.active_30_days, language)}
          hint={t('admin.overview.activeHint', { never: numberText(figures.never_recorded, language) })}
          icon={Activity}
          tone="sky"
        />
        <StatCard
          label={t('admin.overview.records')}
          value={numberText(figures.total_transactions, language)}
          hint={t('admin.overview.recordsHint', { count: numberText(figures.transactions_this_month, language) })}
          icon={Database}
          tone="teal"
        />
        <StatCard
          label={t('admin.overview.openFeedback')}
          value={numberText(figures.open_feedback, language)}
          hint={t('admin.overview.feedbackHint', { count: numberText(figures.total_feedback, language) })}
          icon={MessageSquare}
          tone={figures.open_feedback ? 'amber' : 'emerald'}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title={t('admin.overview.growthTitle')} subtitle={t('admin.overview.growthHint')} icon={UserPlus} />
          <div className="p-5 sm:p-6">
            <BarChart
              data={trend}
              series={[
                { key: 'new_users', label: t('admin.overview.newUsers'), className: 'bg-emerald-500' },
                { key: 'transactions', label: t('admin.overview.recordsShort'), className: 'bg-teal-300' },
              ]}
              formatValue={(value) => numberText(value, language)}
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
              icon={UserX}
              label={t('admin.overview.neverRecorded')}
              value={figures.never_recorded}
              tone={figures.never_recorded ? 'amber' : 'emerald'}
              onClick={() => onOpen('users')}
            />
            <AttentionRow
              icon={Tags}
              label={t('admin.overview.defaultCategories')}
              value={figures.total_categories}
              tone={figures.total_categories ? 'emerald' : 'amber'}
              onClick={() => onOpen('categories')}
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
