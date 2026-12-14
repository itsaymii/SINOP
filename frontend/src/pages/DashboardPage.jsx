import {
  ArrowDownCircle,
  ArrowRightLeft,
  ArrowUpCircle,
  BarChart3,
  CalendarClock,
  ChevronRight,
  Landmark,
  PiggyBank,
  Plus,
  Target,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { BillDueBadge } from '../components/BillDueBadge'
import { MarkBillPaidDialog } from '../components/MarkBillPaidDialog'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  FormField,
  LoadingBlock,
  Modal,
  Notice,
  ProgressBar,
  TrendBadge,
  budgetTone,
  fieldClass,
} from '../components/ui'
import { useLanguage } from '../i18n/LanguageContext'
import { ACCOUNT_TYPE_OPTIONS, formatAccountTypeLabel, getSignedAccountBalance, isLiabilityAccountType } from '../lib/accountTypes'
import { useCurrency } from '../lib/currency'
import { createAccount, fetchDashboardSummary } from '../lib/finance'
import { longMonthLabel, shortDate } from '../lib/format'
import { formatMoney } from '../lib/money'

function translateAccountType(t, accountType) {
  const key = `app.accountType.${accountType}`
  const label = t(key)
  return label === key ? formatAccountTypeLabel(accountType) : label
}

// Percent change from `previous` to `current`, or null when there is nothing to compare with.
function percentChange(current, previous) {
  const before = Number(previous || 0)
  if (!before) {
    return null
  }
  return ((Number(current || 0) - before) / before) * 100
}

function greetingKey() {
  const hour = new Date().getHours()
  if (hour < 12) {
    return 'app.dash.greetMorning'
  }
  if (hour < 18) {
    return 'app.dash.greetAfternoon'
  }
  return 'app.dash.greetEvening'
}

function AccountForm({ authToken, onClose, onSaved }) {
  const { t } = useLanguage()
  const currency = useCurrency()
  const [form, setForm] = useState({ name: '', account_type: 'wallet', balance: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isLiability = isLiabilityAccountType(form.account_type)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!form.name.trim()) {
      setError(t('app.dash.accountNameRequired'))
      return
    }
    setBusy(true)
    setError('')
    try {
      await createAccount(authToken, { ...form, name: form.name.trim(), balance: form.balance || '0', currency })
      onSaved()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={t('app.common.addAccount')} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm leading-6 text-slate-500">{t('app.dashboard.formHint')}</p>
        <FormField label={t('app.dash.accountType')}>
          <select value={form.account_type} onChange={(event) => setForm((current) => ({ ...current, account_type: event.target.value }))} className={fieldClass}>
            {ACCOUNT_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {translateAccountType(t, option.value)}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={t('app.common.accountName')}>
          <input
            type="text"
            value={form.name}
            maxLength={120}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            placeholder={t('app.dashboard.accountNamePlaceholder')}
            className={fieldClass}
          />
        </FormField>
        <FormField
          label={`${isLiability ? t('app.dashboard.amountOwed') : t('app.common.currentMoney')} (${currency})`}
          hint={isLiability ? t('app.dashboard.liabilityBalanceHint') : t('app.dashboard.assetBalanceHint')}
        >
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={form.balance}
            onChange={(event) => setForm((current) => ({ ...current, balance: event.target.value }))}
            placeholder={isLiability ? '12000' : '5000'}
            className={fieldClass}
          />
        </FormField>
        {error ? <Notice status={{ type: 'error', text: error }} /> : null}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            {t('app.common.cancel')}
          </Button>
          <Button type="submit" busy={busy}>
            {busy ? t('app.dashboard.savingAccount') : t('app.dashboard.saveAccount')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function TransactionRow({ transaction, formatCurrency }) {
  const { t, language } = useLanguage()
  const type = transaction.transaction_type
  const isTransfer = type === 'transfer'
  const sign = type === 'expense' ? '-' : type === 'income' ? '+' : ''
  const amountClass = type === 'income' ? 'text-emerald-600' : isTransfer ? 'text-teal-700' : 'text-slate-950'
  const color = isTransfer ? '#0f766e' : transaction.category_color || '#94a3b8'
  const Icon = isTransfer ? ArrowRightLeft : type === 'income' ? ArrowDownCircle : ArrowUpCircle
  return (
    <li className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white" style={{ backgroundColor: color }}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">
            {isTransfer ? t('app.transactionType.transfer') : transaction.category_name || t('app.common.uncategorized')}
          </p>
          <p className="truncate text-xs text-slate-500">
            {transaction.account_name}
            {transaction.transfer_account_name ? ` ${t('app.common.toAccount', { name: transaction.transfer_account_name })}` : ''}
            {transaction.notes ? ` · ${transaction.notes}` : ''}
          </p>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-sm font-bold ${amountClass}`}>
          {sign}
          {formatCurrency(transaction.amount)}
        </p>
        <p className="text-xs text-slate-400">{shortDate(transaction.transaction_date, language)}</p>
      </div>
    </li>
  )
}

function ManageLink({ to }) {
  const { t } = useLanguage()
  return (
    <Link to={to} className="text-sm font-semibold text-emerald-700 hover:text-emerald-900">
      {t('app.dash.manage')}
    </Link>
  )
}

export function DashboardPage({ authToken, currentUser }) {
  const { t, language } = useLanguage()
  const currency = useCurrency()
  const formatCurrency = (value) => formatMoney(value, currency, { maximumFractionDigits: 0 })
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [showAccountForm, setShowAccountForm] = useState(false)
  const [payingBill, setPayingBill] = useState(null)
  const [notice, setNotice] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      setDashboard(await fetchDashboardSummary(authToken))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [authToken])

  useEffect(() => {
    load()
  }, [load])

  if (loading && !dashboard) {
    return (
      <Card>
        <LoadingBlock rows={5} />
      </Card>
    )
  }

  if (error && !dashboard) {
    return (
      <Card>
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            load()
          }}
        />
      </Card>
    )
  }

  const summary = dashboard?.summary || {}
  const accounts = dashboard?.accounts || []
  const transactions = dashboard?.recent_transactions || dashboard?.transactions || []
  const budgets = dashboard?.budgets || []
  const bills = dashboard?.bills || []
  const goals = dashboard?.goals || []
  const assetAccounts = accounts.filter((account) => !isLiabilityAccountType(account.account_type))
  const liabilityAccounts = accounts.filter((account) => isLiabilityAccountType(account.account_type))
  const income = Number(summary.monthly_income || 0)
  const expenses = Number(summary.monthly_expenses || 0)
  const net = income - expenses
  const budgetGoal = summary.monthly_budget_goal ? Number(summary.monthly_budget_goal) : null
  const budgetGoalPercent = budgetGoal ? (expenses / budgetGoal) * 100 : 0
  const firstName = (currentUser?.full_name || '').trim().split(/\s+/)[0]
  const monthName = summary.month ? longMonthLabel(summary.month, language) : ''
  const unpaidBills = bills.filter((bill) => !bill.is_paid)
  const isNewUser = !accounts.length && !transactions.length

  const quickActions = [
    { to: '/transactions?type=expense', label: t('app.dash.addExpense'), icon: ArrowUpCircle, tone: 'bg-rose-50 text-rose-600 ring-rose-100' },
    { to: '/transactions?type=income', label: t('app.dash.addIncome'), icon: ArrowDownCircle, tone: 'bg-emerald-50 text-emerald-700 ring-emerald-100' },
    { to: '/transactions?type=transfer', label: t('app.dash.addTransfer'), icon: ArrowRightLeft, tone: 'bg-teal-50 text-teal-700 ring-teal-100' },
    { to: '/planning', label: t('app.dash.openPlanning'), icon: Target, tone: 'bg-amber-50 text-amber-700 ring-amber-100' },
    { to: '/insights', label: t('app.dash.openInsights'), icon: BarChart3, tone: 'bg-sky-50 text-sky-700 ring-sky-100' },
  ]

  const accountGroups = [
    { key: 'assets', title: t('app.dash.assets'), rows: assetAccounts, total: summary.assets_total, tone: 'text-emerald-700' },
    { key: 'liabilities', title: t('app.dash.liabilities'), rows: liabilityAccounts, total: summary.liabilities_total, tone: 'text-rose-600' },
  ]

  return (
    <section className="space-y-6 p-1 sm:p-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">{monthName}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            {firstName ? t(greetingKey(), { name: firstName }) : t(`${greetingKey()}NoName`)}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('app.dash.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={Wallet} onClick={() => setShowAccountForm(true)}>
            {t('app.common.addAccount')}
          </Button>
          <Link
            to="/transactions"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(16,185,129,0.22)] transition hover:-translate-y-0.5"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('app.transactions.addTransaction')}
          </Link>
        </div>
      </div>

      <Notice status={notice} onClose={() => setNotice(null)} />
      {error ? <Notice status={{ type: 'error', text: error }} onClose={() => setError('')} /> : null}

      {isNewUser ? (
        <Card className="border-emerald-200/80 p-5 sm:p-6">
          <p className="text-sm font-bold text-emerald-800">{t('app.dash.startTitle')}</p>
          <ol className="mt-3 grid gap-3 text-sm text-slate-600 sm:grid-cols-3">
            {['app.dash.startStep1', 'app.dash.startStep2', 'app.dash.startStep3'].map((key, index) => (
              <li key={key} className="flex gap-3 rounded-2xl bg-emerald-50/60 p-3 ring-1 ring-emerald-100">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-bold text-white">{index + 1}</span>
                {t(key)}
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="relative overflow-hidden rounded-[1.7rem] bg-[linear-gradient(135deg,#065f46_0%,#0f766e_55%,#16a34a_100%)] p-6 text-white shadow-[0_24px_60px_rgba(16,185,129,0.25)] lg:col-span-2">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-16 right-10 h-40 w-40 rounded-full bg-white/5" />
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-100">{t('app.dash.netWorth')}</p>
          <p className="mt-3 break-words text-4xl font-black tracking-tight sm:text-5xl">{formatCurrency(summary.total_balance)}</p>
          <p className="mt-2 text-sm text-emerald-50/80">{t('app.dash.netWorthHint')}</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
              <p className="text-xs text-emerald-100">{t('app.dash.assets')}</p>
              <p className="mt-1 truncate text-lg font-bold">{formatCurrency(summary.assets_total)}</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
              <p className="text-xs text-emerald-100">{t('app.dash.liabilities')}</p>
              <p className="mt-1 truncate text-lg font-bold">{formatCurrency(summary.liabilities_total)}</p>
            </div>
          </div>
        </section>

        <Card className="p-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{t('app.dash.thisMonth')}</p>
            <span className="text-xs text-slate-400">{t('app.dash.entriesCount', { count: summary.transaction_count || 0 })}</span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-sm text-slate-500">{t('app.insights.comparisonIncome')}</p>
              <p className="mt-1 truncate text-2xl font-bold text-emerald-600">{formatCurrency(income)}</p>
              <div className="mt-1">
                <TrendBadge change={percentChange(income, summary.previous_income)} label={t('app.dash.vsLastMonth')} />
              </div>
            </div>
            <div>
              <p className="text-sm text-slate-500">{t('app.insights.comparisonExpenses')}</p>
              <p className="mt-1 truncate text-2xl font-bold text-slate-950">{formatCurrency(expenses)}</p>
              <div className="mt-1">
                <TrendBadge change={percentChange(expenses, summary.previous_expenses)} upIsGood={false} label={t('app.dash.vsLastMonth')} />
              </div>
            </div>
            <div>
              <p className="text-sm text-slate-500">{t('app.dash.netThisMonth')}</p>
              <p className={`mt-1 truncate text-2xl font-bold ${net < 0 ? 'text-rose-600' : 'text-teal-700'}`}>
                {net > 0 ? '+' : ''}
                {formatCurrency(net)}
              </p>
              <p className="mt-1 text-xs text-slate-500">{net < 0 ? t('app.dash.netNegative') : t('app.dash.netPositive')}</p>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4">
            {budgetGoal ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-800">{t('app.dash.monthlyLimit')}</span>
                  <span className="text-slate-500">{t('app.budgets.spentOf', { spent: formatCurrency(expenses), amount: formatCurrency(budgetGoal) })}</span>
                </div>
                <div className="mt-2">
                  <ProgressBar value={budgetGoalPercent} tone={budgetTone(budgetGoalPercent)} />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {budgetGoal - expenses >= 0
                    ? t('app.dash.limitLeft', { amount: formatCurrency(budgetGoal - expenses) })
                    : t('app.dash.limitOver', { amount: formatCurrency(expenses - budgetGoal) })}
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-500">
                {t('app.dash.noLimit')}{' '}
                <Link to="/settings" className="font-semibold text-emerald-700 hover:text-emerald-900">
                  {t('app.dash.setLimit')}
                </Link>
              </p>
            )}
          </div>
        </Card>
      </div>

      <nav aria-label={t('app.dash.quickActions')} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {quickActions.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-3 text-sm font-semibold text-slate-800 shadow-[0_10px_24px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-[0_16px_34px_rgba(16,185,129,0.12)]"
          >
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1 ${action.tone}`}>
              <action.icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 leading-tight">{action.label}</span>
          </Link>
        ))}
      </nav>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader
              title={t('app.dashboard.yourAccounts')}
              subtitle={t('app.dash.accountsCount', { count: accounts.length })}
              icon={Landmark}
              action={<ManageLink to="/settings" />}
            />
            {accounts.length ? (
              <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-2">
                {accountGroups.map((group) => (
                  <div key={group.key}>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{group.title}</p>
                      <p className={`text-sm font-bold ${group.tone}`}>{formatCurrency(group.total)}</p>
                    </div>
                    {group.rows.length ? (
                      <ul className="mt-3 space-y-2">
                        {group.rows.map((account) => (
                          <li key={account.id}>
                            <Link
                              to={`/transactions?account=${account.id}`}
                              title={t('app.dash.seeAccountEntries')}
                              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 transition hover:border-emerald-200 hover:bg-emerald-50/40"
                            >
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-semibold text-slate-900">{account.name}</span>
                                <span className="block text-xs text-slate-500">{translateAccountType(t, account.account_type)}</span>
                              </span>
                              <span className={`shrink-0 text-sm font-bold ${isLiabilityAccountType(account.account_type) ? 'text-rose-600' : 'text-slate-950'}`}>
                                {formatCurrency(getSignedAccountBalance(account))}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 rounded-2xl border border-dashed border-slate-200 px-4 py-3 text-xs text-slate-500">{t('app.dash.noneInGroup')}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title={t('app.dash.noAccountsTitle')} description={t('app.dashboard.noAccounts')} icon={Wallet} />
            )}
          </Card>

          <Card>
            <CardHeader
              title={t('app.dashboard.recentTitle')}
              icon={ArrowRightLeft}
              action={
                <Link to="/transactions" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-900">
                  {t('app.dashboard.openAll')}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />
            {transactions.length ? (
              <ul className="divide-y divide-slate-100">
                {transactions.slice(0, 8).map((transaction) => (
                  <TransactionRow key={transaction.id} transaction={transaction} formatCurrency={formatCurrency} />
                ))}
              </ul>
            ) : (
              <EmptyState title={t('app.transactions.emptyTitle')} description={t('app.dashboard.noTransactions')} />
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t('app.dash.budgetsTitle')} icon={Target} action={<ManageLink to="/planning?tab=budgets" />} />
            {budgets.length ? (
              <ul className="space-y-4 p-5 sm:p-6">
                {budgets.slice(0, 5).map((budget) => {
                  const percent = Number(budget.progress_percentage || 0)
                  const left = Number(budget.budget_amount) - Number(budget.spent_amount)
                  return (
                    <li key={budget.id}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-800">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: budget.color || '#16a34a' }} />
                          <span className="truncate">{budget.category}</span>
                        </span>
                        <span className="shrink-0 text-xs text-slate-500">{Math.round(percent)}%</span>
                      </div>
                      <div className="mt-2">
                        <ProgressBar value={percent} tone={budget.status === 'exceeded' ? 'rose' : budget.status === 'nearing-limit' ? 'amber' : 'emerald'} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {left >= 0 ? t('app.dash.limitLeft', { amount: formatCurrency(left) }) : t('app.dash.limitOver', { amount: formatCurrency(-left) })}
                      </p>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="p-5 text-sm text-slate-500 sm:p-6">
                {t('app.dash.noBudgets')}{' '}
                <Link to="/planning?tab=budgets" className="font-semibold text-emerald-700 hover:text-emerald-900">
                  {t('app.dash.createBudget')}
                </Link>
              </p>
            )}
          </Card>

          <Card>
            <CardHeader title={t('app.dash.billsTitle')} icon={CalendarClock} action={<ManageLink to="/planning?tab=bills" />} />
            {unpaidBills.length ? (
              <ul className="divide-y divide-slate-100">
                {unpaidBills.map((bill) => (
                  <li key={bill.id} className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{bill.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <BillDueBadge dueDate={bill.due_date} />
                        <span>{formatCurrency(bill.amount)}</span>
                      </div>
                    </div>
                    <Button variant="secondary" className="shrink-0 px-3 py-1.5 text-xs" onClick={() => setPayingBill(bill)}>
                      {t('app.bills.markPaid')}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-5 text-sm text-slate-500 sm:p-6">{t('app.dash.noBills')}</p>
            )}
          </Card>

          <Card>
            <CardHeader title={t('app.dash.goalsTitle')} icon={PiggyBank} action={<ManageLink to="/planning?tab=goals" />} />
            {goals.length ? (
              <ul className="space-y-4 p-5 sm:p-6">
                {goals.slice(0, 4).map((goal) => (
                  <li key={goal.id}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-semibold text-slate-800">{goal.name}</span>
                      <span className="shrink-0 text-xs text-slate-500">{Math.round(Number(goal.progress_percentage || 0))}%</span>
                    </div>
                    <div className="mt-2">
                      <ProgressBar value={goal.progress_percentage} color={goal.color || undefined} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatCurrency(goal.current_amount)} / {formatCurrency(goal.target_amount)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-5 text-sm text-slate-500 sm:p-6">
                {t('app.dash.noGoals')}{' '}
                <Link to="/planning?tab=goals" className="font-semibold text-emerald-700 hover:text-emerald-900">
                  {t('app.dash.createGoal')}
                </Link>
              </p>
            )}
          </Card>
        </div>
      </div>

      {showAccountForm ? (
        <AccountForm
          authToken={authToken}
          onClose={() => setShowAccountForm(false)}
          onSaved={() => {
            setShowAccountForm(false)
            setNotice({ type: 'success', text: t('app.dashboard.accountAdded') })
            load()
          }}
        />
      ) : null}

      {payingBill ? (
        <MarkBillPaidDialog
          authToken={authToken}
          bill={payingBill}
          onClose={() => setPayingBill(null)}
          onDone={(_, recorded) => {
            setPayingBill(null)
            setNotice({ type: 'success', text: recorded ? t('app.billPay.doneRecorded') : t('app.bills.paidMoved') })
            load()
          }}
        />
      ) : null}
    </section>
  )
}
