import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'

import { ACCOUNT_TYPE_OPTIONS, formatAccountTypeLabel, getSignedAccountBalance, isLiabilityAccountType } from '../lib/accountTypes'
import { createAccount, fetchDashboardSummary } from '../lib/finance'
import { AccountBadge, InstitutionPicker } from '../components/InstitutionPicker'
import { BudgetWarnings, PayPeriodCard, StreakCard, WeeklySummaryCard } from '../components/HabitCards'
import { OnboardingModal } from '../components/OnboardingModal'
import { useLanguage } from '../i18n/LanguageContext'
import { TRANSACTIONS_CHANGED_EVENT } from '../lib/offlineQueue'
import { useCurrency } from '../lib/currency'
import { cleanAmount } from '../lib/forms'
import { formatMoney } from '../lib/money'

const initialAccountForm = {
  name: '',
  account_type: 'wallet',
  balance: '',
  currency: 'PHP',
  institution: '',
}


function translateAccountType(t, accountType) {
  const key = `app.accountType.${accountType}`
  const label = t(key)
  return label === key ? formatAccountTypeLabel(accountType) : label
}

export function DashboardPage({ authToken, currentUser, onUserChange }) {
  const { t } = useLanguage()
  const currency = useCurrency()
  const formatCurrency = (value) => formatMoney(value, currency, { maximumFractionDigits: 0 })
  const [dashboard, setDashboard] = useState(null)
  const [showAccountForm, setShowAccountForm] = useState(false)
  const [accountForm, setAccountForm] = useState(initialAccountForm)
  const [accountError, setAccountError] = useState('')
  const [accountSuccess, setAccountSuccess] = useState('')
  const [isSavingAccount, setIsSavingAccount] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      try {
        setLoading(true)
        const response = await fetchDashboardSummary(authToken)
        if (active) {
          setDashboard(response)
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.message)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadDashboard()
    // Quick Add and offline sync tell open pages to show the new entries.
    function reload() {
      fetchDashboardSummary(authToken).then((response) => active && setDashboard(response)).catch(() => {})
    }
    window.addEventListener(TRANSACTIONS_CHANGED_EVENT, reload)

    return () => {
      active = false
      window.removeEventListener(TRANSACTIONS_CHANGED_EVENT, reload)
    }
  }, [authToken])

  async function handleAccountCreate(event) {
    event.preventDefault()
    setAccountError('')
    setAccountSuccess('')

    try {
      setIsSavingAccount(true)
      await createAccount(authToken, {
        ...accountForm,
        balance: cleanAmount(accountForm.balance) || '0',
      })

      const response = await fetchDashboardSummary(authToken)
      setDashboard(response)
      setAccountForm(initialAccountForm)
      setShowAccountForm(false)
      setAccountSuccess(t('app.dashboard.accountAdded'))
    } catch (requestError) {
      setAccountError(requestError.message)
    } finally {
      setIsSavingAccount(false)
    }
  }

  if (loading) {
    return <section className="rounded-4xl border border-slate-200/80 bg-white/80 p-8 text-slate-600">{t('app.dashboard.loading')}</section>
  }

  if (error) {
    return <section className="rounded-4xl border border-rose-200 bg-rose-50 p-8 text-rose-700">{error}</section>
  }

  const summary = dashboard?.summary || {}
  const accounts = dashboard?.accounts || []
  const transactions = dashboard?.transactions || []
  const liabilityAccounts = accounts.filter((account) => isLiabilityAccountType(account.account_type))
  const assetAccounts = accounts.length - liabilityAccounts.length
  const selectedAccountIsLiability = isLiabilityAccountType(accountForm.account_type)
  const showOnboarding = currentUser?.settings?.onboarding_completed === false && accounts.length === 0

  async function handleOnboardingDone(user) {
    onUserChange?.(user)
    const response = await fetchDashboardSummary(authToken)
    setDashboard(response)
  }

  return (
    <section className="p-1 sm:p-2">
      {showOnboarding ? <OnboardingModal authToken={authToken} onDone={handleOnboardingDone} /> : null}
      <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.28em] text-cyan-700">{t('app.dashboard.currentBalance')}</p>
          <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-950 sm:text-[4.25rem]">{formatCurrency(summary.total_balance)}</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setShowAccountForm((current) => !current)
              setAccountError('')
              setAccountSuccess('')
            }}
            className="inline-flex rounded-full bg-slate-950 px-6 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5"
          >
            {showAccountForm ? t('app.dashboard.closeAddAccount') : t('app.common.addAccount')}
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <article className="group rounded-[1.7rem] border border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.98)_0%,rgba(241,245,249,0.9)_100%)] p-5 shadow-[0_14px_35px_rgba(15,23,42,0.05)] transition duration-300 hover:-translate-y-1 hover:border-cyan-200 hover:shadow-[0_22px_50px_rgba(34,211,238,0.14)]">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs uppercase tracking-[0.22em] text-slate-500">{t('app.dashboard.totalAccounts')}</p>
            <span className="h-2.5 w-2.5 rounded-full bg-slate-950 transition duration-300 group-hover:scale-125" />
          </div>
          <p className="mt-3 text-3xl font-black text-slate-950">{accounts.length}</p>
          <p className="mt-2 text-sm text-slate-500">{t('app.dashboard.totalAccountsHint')}</p>
        </article>
        <article className="group rounded-[1.7rem] border border-emerald-200/80 bg-[linear-gradient(180deg,rgba(236,253,245,0.96)_0%,rgba(255,255,255,0.94)_100%)] p-5 shadow-[0_14px_35px_rgba(16,185,129,0.08)] transition duration-300 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-[0_22px_50px_rgba(16,185,129,0.16)]">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs uppercase tracking-[0.22em] text-emerald-700">{t('app.dashboard.assetAccounts')}</p>
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 transition duration-300 group-hover:scale-125" />
          </div>
          <p className="mt-3 text-3xl font-black text-emerald-700">{assetAccounts}</p>
          <p className="mt-2 text-sm text-emerald-800/70">{t('app.dashboard.assetAccountsHint')}</p>
        </article>
        <article className="group rounded-[1.7rem] border border-rose-200/80 bg-[linear-gradient(180deg,rgba(255,241,242,0.96)_0%,rgba(255,255,255,0.94)_100%)] p-5 shadow-[0_14px_35px_rgba(244,63,94,0.08)] transition duration-300 hover:-translate-y-1 hover:border-rose-300 hover:shadow-[0_22px_50px_rgba(244,63,94,0.16)]">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs uppercase tracking-[0.22em] text-rose-600">{t('app.dashboard.liabilityAccounts')}</p>
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 transition duration-300 group-hover:scale-125" />
          </div>
          <p className="mt-3 text-3xl font-black text-rose-600">{liabilityAccounts.length}</p>
          <p className="mt-2 text-sm text-rose-900/60">{t('app.dashboard.liabilityAccountsHint')}</p>
        </article>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <PayPeriodCard period={dashboard?.pay_period} money={formatCurrency} />
        <WeeklySummaryCard weekly={dashboard?.weekly} money={formatCurrency} />
        <StreakCard streak={dashboard?.streak} milestones={dashboard?.milestones} />
      </div>

      <BudgetWarnings budgets={dashboard?.budgets} money={formatCurrency} />

      {accountSuccess ? <p className="mt-6 rounded-3xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-700">{accountSuccess}</p> : null}

      {showAccountForm ? (
        <form onSubmit={handleAccountCreate} className="mt-6 rounded-4xl border border-slate-200/80 bg-white/92 p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)] sm:p-8">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{t('app.common.addAccount')}</p>
              <h2 className="mt-3 text-2xl font-black tracking-tight text-slate-950">{t('app.dashboard.formTitle')}</h2>
            </div>
            <p className="max-w-xl text-sm leading-7 text-slate-500">{t('app.dashboard.formHint')}</p>
          </div>

          <div className="mt-6">
            <InstitutionPicker
              label={t('fx.presets.label')}
              value={accountForm.institution}
              onPick={(item) => setAccountForm((current) => ({ ...current, institution: item.key, name: item.name, account_type: item.type }))}
            />
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.common.category')}</span>
              <select
                value={accountForm.account_type}
                onChange={(event) => setAccountForm((current) => ({ ...current, account_type: event.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300"
              >
                {ACCOUNT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{translateAccountType(t, option.value)}</option>
                ))}
              </select>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.common.accountName')}</span>
              <input
                type="text"
                value={accountForm.name}
                onChange={(event) => setAccountForm((current) => ({ ...current, name: event.target.value }))}
                placeholder={t('app.dashboard.accountNamePlaceholder')}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300"
              />
            </label>

            <label className="block space-y-2 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-800">{selectedAccountIsLiability ? t('app.dashboard.amountOwed') : t('app.common.currentMoney')}</span>
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{accountForm.currency}</span>
              </div>
              <input
                type="text"
                value={accountForm.balance}
                onChange={(event) => setAccountForm((current) => ({ ...current, balance: event.target.value }))}
                placeholder={selectedAccountIsLiability ? '12000' : '5000'}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300"
              />
              <p className="text-xs leading-6 text-slate-500">{selectedAccountIsLiability ? t('app.dashboard.liabilityBalanceHint') : t('app.dashboard.assetBalanceHint')}</p>
            </label>
          </div>

          {accountError ? <p className="mt-4 text-sm text-rose-600">{accountError}</p> : null}

          <div className="mt-6 flex flex-col gap-4 border-t border-slate-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">{t('app.dashboard.formFooter')}</p>
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={isSavingAccount} className="inline-flex rounded-full bg-[linear-gradient(135deg,#22d3ee_0%,#67e8f9_100%)] px-6 py-3 text-sm font-bold tracking-[0.01em] text-slate-950 shadow-[0_16px_35px_rgba(34,211,238,0.18)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50">
                {isSavingAccount ? t('app.dashboard.savingAccount') : t('app.dashboard.saveAccount')}
              </button>
              <button type="button" onClick={() => setAccountForm(initialAccountForm)} className="inline-flex rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                {t('app.dashboard.reset')}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="mt-12">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.24em] text-slate-500">{t('app.dashboard.yourAccounts')}</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">{t('app.dashboard.accountsTitle')}</h2>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {accounts.length ? (
            accounts.map((account) => (
              <article
                key={account.id}
                className="group rounded-[1.8rem] border border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.98)_0%,rgba(248,250,252,0.92)_100%)] p-5 shadow-[0_18px_38px_rgba(15,23,42,0.06)] transition duration-300 hover:-translate-y-1 hover:border-cyan-200 hover:shadow-[0_24px_55px_rgba(34,211,238,0.14)]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <AccountBadge account={account} />
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-[0.22em] text-slate-500">{translateAccountType(t, account.account_type)}</p>
                      <h3 className="mt-1 truncate text-xl font-black tracking-tight text-slate-950">{account.name}</h3>
                    </div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.22em] ${isLiabilityAccountType(account.account_type) ? 'bg-rose-100 text-rose-700' : 'bg-cyan-100 text-cyan-800'}`}>
                    {isLiabilityAccountType(account.account_type) ? t('app.common.liability') : t('app.common.asset')}
                  </span>
                </div>

                <div className="mt-8 rounded-[1.4rem] border border-slate-200/80 bg-white/90 p-4 transition duration-300 group-hover:border-cyan-200/80">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{t('app.common.balance')}</p>
                  <p className={`mt-3 text-3xl font-black ${isLiabilityAccountType(account.account_type) ? 'text-rose-600' : 'text-slate-950'}`}>
                    {formatCurrency(getSignedAccountBalance(account))}
                  </p>
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-[1.8rem] border border-dashed border-slate-300 bg-slate-50/80 p-6 text-sm leading-7 text-slate-500 md:col-span-2 xl:col-span-3">
              {t('app.dashboard.noAccounts')}
            </div>
          )}
        </div>
      </div>

      <div className="mt-12">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.24em] text-slate-500">{t('app.common.transactions')}</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">{t('app.dashboard.recentTitle')}</h2>
          </div>
          <Link to="/transactions" className="text-sm font-bold text-cyan-700 transition hover:text-cyan-900">
            {t('app.dashboard.openAll')}
          </Link>
        </div>

        <div className="mt-6 space-y-3">
          {transactions.length ? (
            transactions.slice(0, 8).map((transaction) => (
              <article
                key={transaction.id}
                className="rounded-[1.6rem] border border-slate-200/80 bg-white/92 p-4 shadow-[0_12px_28px_rgba(15,23,42,0.05)] transition duration-300 hover:border-cyan-200 hover:shadow-[0_18px_40px_rgba(34,211,238,0.12)]"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-black text-slate-950">
                      {transaction.transaction_type === 'transfer' ? t('app.transactionType.transfer') : transaction.category_name || t('app.common.uncategorized')}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {transaction.account_name}
                      {transaction.transfer_account_name ? ` ${t('app.common.toAccount', { name: transaction.transfer_account_name })}` : ''}
                      {transaction.notes ? ` · ${transaction.notes}` : ''}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className={`text-lg font-black ${transaction.transaction_type === 'income' ? 'text-emerald-600' : transaction.transaction_type === 'transfer' ? 'text-cyan-700' : 'text-slate-950'}`}>
                      {transaction.transaction_type === 'expense' ? '-' : transaction.transaction_type === 'income' ? '+' : ''}
                      {formatCurrency(transaction.amount)}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-400">{transaction.transaction_date}</p>
                  </div>
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-[1.8rem] border border-dashed border-slate-300 bg-slate-50/80 p-6 text-sm leading-7 text-slate-500">
              {t('app.dashboard.noTransactions')}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
