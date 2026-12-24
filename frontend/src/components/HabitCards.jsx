import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarRange, Flame, TrendingDown, TrendingUp, Trophy } from 'lucide-react'

import { useLanguage } from '../i18n/LanguageContext'

const cardClass = 'rounded-[1.7rem] border border-slate-200/80 bg-white/92 p-5 shadow-[0_14px_35px_rgba(15,23,42,0.05)]'

function shortDate(value, language) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(language === 'tl' ? 'fil-PH' : 'en-PH', { month: 'short', day: 'numeric' })
}

function milestoneText(t, item) {
  if (item.code === 'streak') return t('fx.milestone.streak', { days: item.value })
  if (item.code === 'transactions') return t('fx.milestone.transactions', { count: item.value })
  if (item.code === 'goal_done') return t('fx.milestone.goalDone', { name: item.name })
  return t('fx.milestone.goalHalf', { name: item.name })
}

export function WeeklySummaryCard({ weekly, money }) {
  const { t } = useLanguage()
  if (!weekly) return null
  const change = weekly.change_percentage
  const down = change !== null && change <= 0
  return (
    <article className={cardClass}>
      <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-500">{t('fx.weekly.title')}</p>
      <p className="mt-3 text-3xl font-black text-slate-950">{money(weekly.this_week_expenses)}</p>
      <p className="mt-1 text-sm text-slate-500">{t('fx.weekly.spentSoFar')}</p>
      {change === null ? (
        <p className="mt-3 text-sm text-slate-600">{t('fx.weekly.noLastWeek')}</p>
      ) : (
        <p className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${down ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
          {down ? <TrendingDown className="h-4 w-4" aria-hidden="true" /> : <TrendingUp className="h-4 w-4" aria-hidden="true" />}
          {down ? t('fx.weekly.lower', { percent: Math.abs(change) }) : t('fx.weekly.higher', { percent: change })}
        </p>
      )}
      {weekly.top_category ? (
        <p className="mt-3 text-sm text-slate-600">{t('fx.weekly.top', { name: weekly.top_category, amount: money(weekly.top_category_total) })}</p>
      ) : null}
    </article>
  )
}

export function StreakCard({ streak, milestones }) {
  const { t } = useLanguage()
  if (!streak) return null
  const latest = milestones?.reached?.slice(-2).reverse() || []
  return (
    <article className={cardClass}>
      <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-500">{t('fx.streak.title')}</p>
      <p className="mt-3 inline-flex items-center gap-2 text-3xl font-black text-slate-950">
        <Flame className={`h-7 w-7 ${streak.days ? 'text-orange-500' : 'text-slate-300'}`} aria-hidden="true" />
        {t('fx.streak.days', { days: streak.days })}
      </p>
      <p className="mt-1 text-sm text-slate-500">
        {streak.logged_today ? t('fx.streak.doneToday') : streak.days ? t('fx.streak.keepGoing') : t('fx.streak.start')}
      </p>
      {milestones?.next_streak ? (
        <p className="mt-3 text-sm text-slate-600">{t('fx.streak.next', { days: milestones.next_streak - streak.days, target: milestones.next_streak })}</p>
      ) : null}
      {latest.length ? (
        <ul className="mt-3 space-y-1.5">
          {latest.map((item) => (
            <li key={`${item.code}-${item.value || item.name}`} className="inline-flex w-full items-center gap-2 text-sm font-semibold text-emerald-800">
              <Trophy className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              {milestoneText(t, item)}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  )
}

export function PayPeriodCard({ period, money }) {
  const { t, language } = useLanguage()
  if (!period) return null
  const progress = period.progress_percentage
  const over = progress !== null && progress >= 100
  const warn = progress !== null && progress >= 80
  return (
    <article className={cardClass}>
      <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.22em] text-slate-500">
        <CalendarRange className="h-4 w-4" aria-hidden="true" />
        {period.schedule === 'semi_monthly' ? t('fx.period.titleSemi') : t('fx.period.titleMonthly')}
      </p>
      <p className="mt-1 text-sm text-slate-500">
        {shortDate(period.start, language)} – {shortDate(period.end, language)} · {t('fx.period.daysLeft', { days: period.days_left })}
      </p>
      {period.budget_source === 'none' ? (
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {t('fx.period.noBudget')}{' '}
          <Link to="/planning" className="font-bold text-emerald-700 underline underline-offset-4">{t('fx.period.setBudget')}</Link>
        </p>
      ) : (
        <>
          <p className={`mt-3 text-3xl font-black ${over ? 'text-rose-600' : 'text-slate-950'}`}>{money(period.remaining)}</p>
          <p className="mt-1 text-sm text-slate-500">{t('fx.period.left', { spent: money(period.spent), budget: money(period.budget) })}</p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(progress || 0)} aria-valuemin={0} aria-valuemax={100}>
            <div className={`h-full rounded-full ${over ? 'bg-rose-500' : warn ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(progress || 0, 100)}%` }} />
          </div>
        </>
      )}
    </article>
  )
}

// Budgets at or above their warning level (80% unless the user changed it).
export function BudgetWarnings({ budgets, money }) {
  const { t } = useLanguage()
  const near = (budgets || []).filter((item) => item.status !== 'on-track')
  if (!near.length) return null
  return (
    <div className="mt-6 rounded-[1.7rem] border border-amber-200 bg-amber-50/80 p-5">
      <p className="inline-flex items-center gap-2 text-sm font-black text-amber-900">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        {t('fx.budgetWarn.title')}
      </p>
      <ul className="mt-3 space-y-2">
        {near.map((item) => (
          <li key={item.id} className="text-sm text-amber-900">
            <span className="font-bold">{item.category}</span>:{' '}
            {item.status === 'exceeded'
              ? t('fx.budgetWarn.over', { spent: money(item.spent_amount), budget: money(item.budget_amount) })
              : t('fx.budgetWarn.near', { percent: Math.round(item.progress_percentage), budget: money(item.budget_amount) })}
          </li>
        ))}
      </ul>
    </div>
  )
}
