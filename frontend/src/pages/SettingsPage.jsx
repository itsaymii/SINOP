import { useEffect, useState } from 'react'

import {
  createAccount,
  createCategory,
  deleteAccount,
  deleteCategory,
  deleteOwnAccount,
  downloadTransactionsCsv,
  fetchAccounts,
  fetchCategories,
  fetchSettings,
  updateAccount,
  updateCategory,
  updateSettings,
} from '../lib/finance'
import { ACCOUNT_TYPE_OPTIONS, formatAccountTypeLabel, getSignedAccountBalance, isLiabilityAccountType } from '../lib/accountTypes'
import { useLanguage } from '../i18n/LanguageContext'
import { announceCurrency, useCurrency } from '../lib/currency'
import { cleanAmount, errorText } from '../lib/forms'
import { formatMoney } from '../lib/money'
import { clearQueue } from '../lib/offlineQueue'
import { applyTheme } from '../lib/theme'
import { AccountBadge, InstitutionPicker } from '../components/InstitutionPicker'

const initialCategoryForm = {
  name: '',
  category_type: 'expense',
  color: '#22d3ee',
  icon: 'wallet',
}

const initialAccountForm = {
  name: '',
  account_type: 'wallet',
  balance: '0',
  institution: '',
  currency: 'PHP',
}

function translateAccountType(t, accountType) {
  const key = `app.accountType.${accountType}`
  const label = t(key)
  return label === key ? formatAccountTypeLabel(accountType) : label
}

export function SettingsPage({ authToken, currentUser, onUpdateProfile, onUserChange, onAccountDeleted }) {
  const { t } = useLanguage()
  const currency = useCurrency()
  const [settings, setSettings] = useState(null)
  const [categories, setCategories] = useState([])
  const [accounts, setAccounts] = useState([])
  const [profileName, setProfileName] = useState(currentUser?.full_name || '')
  const [profileGoal, setProfileGoal] = useState(currentUser?.monthly_budget_goal || '')
  const [categoryForm, setCategoryForm] = useState(initialCategoryForm)
  const [accountForm, setAccountForm] = useState(initialAccountForm)
  const [editingCategoryId, setEditingCategoryId] = useState(null)
  const [editingAccountId, setEditingAccountId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [deletePassword, setDeletePassword] = useState('')
  const [dataMessage, setDataMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  async function loadData() {
    try {
      const [settingsData, categoryData, accountData] = await Promise.all([
        fetchSettings(authToken),
        fetchCategories(authToken),
        fetchAccounts(authToken),
      ])
      setSettings(settingsData.settings)
      setCategories(categoryData)
      setAccounts(accountData)
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the requests finish
    loadData()
  }, [authToken])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refill the form when the saved profile changes
    setProfileName(currentUser?.full_name || '')
    setProfileGoal(currentUser?.monthly_budget_goal || '')
  }, [currentUser])

  async function handleProfileSave(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    try {
      await onUpdateProfile({ fullName: profileName, monthlyBudgetGoal: profileGoal })
      setSuccess(t('app.settings.profileUpdated'))
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  async function handlePreferenceSave(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    try {
      const response = await updateSettings(authToken, {
        currency: settings?.currency,
        locale: settings?.locale,
        pay_schedule: settings?.pay_schedule,
        dark_mode: Boolean(settings?.dark_mode),
      })
      setSettings(response.settings)
      announceCurrency(response.settings?.currency)
      if (currentUser) onUserChange?.({ ...currentUser, settings: response.settings })
      setSuccess(t('app.settings.appSettingsUpdated'))
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  async function handleExport() {
    setDataMessage(null)
    try {
      await downloadTransactionsCsv(authToken, {})
      setDataMessage({ type: 'success', text: t('fx.data.exported') })
    } catch (requestError) {
      setDataMessage({ type: 'error', text: errorText(requestError, t) })
    }
  }

  async function handleDeleteAccount(event) {
    event.preventDefault()
    setDataMessage(null)
    if (!window.confirm(t('fx.data.confirmDelete'))) return
    setBusy(true)
    try {
      await deleteOwnAccount(authToken, deletePassword)
      clearQueue(currentUser?.id)
      onAccountDeleted?.()
    } catch (requestError) {
      setDataMessage({ type: 'error', text: errorText(requestError, t) })
      setBusy(false)
    }
  }

  async function handleCategoryCreate(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    try {
      if (editingCategoryId) {
        await updateCategory(authToken, editingCategoryId, categoryForm)
      } else {
        await createCategory(authToken, categoryForm)
      }
      setCategoryForm(initialCategoryForm)
      setEditingCategoryId(null)
      await loadData()
      setSuccess(t(editingCategoryId ? 'app.settings.categoryUpdated' : 'app.settings.categoryCreated'))
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  function startCategoryEdit(category) {
    setEditingCategoryId(category.id)
    setCategoryForm({
      name: category.name,
      category_type: category.category_type,
      color: category.color,
      icon: category.icon,
    })
  }

  function cancelCategoryEdit() {
    setEditingCategoryId(null)
    setCategoryForm(initialCategoryForm)
  }

  async function handleCategoryDelete(category) {
    if (!window.confirm(t('app.settings.confirmDeleteCategory', { name: category.name }))) {
      return
    }
    setError('')
    setSuccess('')
    try {
      await deleteCategory(authToken, category.id)
      if (editingCategoryId === category.id) {
        cancelCategoryEdit()
      }
      await loadData()
      setSuccess(t('app.settings.categoryDeleted'))
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  async function handleAccountCreate(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const payload = { ...accountForm, balance: cleanAmount(accountForm.balance) || '0' }

    try {
      if (editingAccountId) {
        await updateAccount(authToken, editingAccountId, payload)
      } else {
        await createAccount(authToken, payload)
      }
      setAccountForm(initialAccountForm)
      setEditingAccountId(null)
      await loadData()
      setSuccess(t(editingAccountId ? 'app.settings.accountUpdated' : 'app.settings.accountCreated'))
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  function startAccountEdit(account) {
    setEditingAccountId(account.id)
    setAccountForm({
      name: account.name,
      account_type: account.account_type,
      balance: account.balance,
      institution: account.institution || '',
      currency: account.currency || 'PHP',
    })
  }

  function cancelAccountEdit() {
    setEditingAccountId(null)
    setAccountForm(initialAccountForm)
  }

  async function handleAccountVisibility(account) {
    setError('')
    setSuccess('')
    try {
      await updateAccount(authToken, account.id, { is_active: !account.is_active })
      await loadData()
      setSuccess(t('app.settings.accountUpdated'))
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  async function handleAccountDelete(account) {
    if (!window.confirm(t('app.settings.confirmDeleteAccount', { name: account.name }))) {
      return
    }
    setError('')
    setSuccess('')
    try {
      await deleteAccount(authToken, account.id)
      if (editingAccountId === account.id) {
        cancelAccountEdit()
      }
      await loadData()
      setSuccess(t('app.settings.accountDeleted'))
    } catch (requestError) {
      setError(requestError.code === 'account_in_use' ? t('app.settings.accountInUse') : requestError.message)
    }
  }

  return (
    <section className="space-y-10">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.28em] text-cyan-700">{t('app.settings.eyebrow')}</p>
        <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">{t('app.settings.title')}</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-slate-600">
          {t('app.settings.intro')}
        </p>
      </div>

      {error ? <p className="rounded-3xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">{error}</p> : null}
      {success ? <p className="rounded-3xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-700">{success}</p> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <form onSubmit={handleProfileSave} className="rounded-4xl border border-slate-200/80 bg-white/88 p-6 shadow-[0_15px_45px_rgba(15,23,42,0.05)] sm:p-8">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{t('app.settings.profile')}</p>
          <div className="mt-6 grid gap-5">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.settings.fullName')}</span>
              <input
                type="text"
                value={profileName}
                onChange={(event) => setProfileName(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300"
              />
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.settings.monthlyBudgetGoal')}</span>
              <input
                type="text"
                value={profileGoal}
                onChange={(event) => setProfileGoal(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300"
              />
            </label>
          </div>
          <button type="submit" className="mt-6 inline-flex rounded-full bg-[linear-gradient(135deg,#22d3ee_0%,#67e8f9_100%)] px-6 py-3 text-sm font-bold tracking-[0.01em] text-slate-950 shadow-[0_16px_35px_rgba(34,211,238,0.18)] transition hover:-translate-y-0.5">
            {t('app.settings.saveProfile')}
          </button>
        </form>

        <form onSubmit={handlePreferenceSave} className="rounded-4xl border border-slate-200/80 bg-white/88 p-6 shadow-[0_15px_45px_rgba(15,23,42,0.05)] sm:p-8">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{t('app.settings.appPreferences')}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.settings.currency')}</span>
              <select
                value={settings?.currency || 'PHP'}
                onChange={(event) => setSettings((current) => ({ ...current, currency: event.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300"
              >
                <option value="PHP">PHP</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.settings.locale')}</span>
              <input
                type="text"
                value={settings?.locale || 'en-PH'}
                onChange={(event) => setSettings((current) => ({ ...current, locale: event.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300"
              />
            </label>
            <label className="block space-y-2 sm:col-span-2">
              <span className="text-sm font-semibold text-slate-800">{t('fx.onboarding.schedule')}</span>
              <select
                value={settings?.pay_schedule || 'monthly'}
                onChange={(event) => setSettings((current) => ({ ...current, pay_schedule: event.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300"
              >
                <option value="semi_monthly">{t('fx.schedule.semi_monthly')}</option>
                <option value="monthly">{t('fx.schedule.monthly')}</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 sm:col-span-2">
              <span>
                <span className="block text-sm font-semibold text-slate-800">{t('fx.theme.dark')}</span>
                <span className="block text-xs text-slate-500">{t('fx.theme.hint')}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={Boolean(settings?.dark_mode)}
                onChange={(event) => {
                  const dark = event.target.checked
                  setSettings((current) => ({ ...current, dark_mode: dark }))
                  applyTheme(dark)
                }}
                className="h-5 w-5"
              />
            </label>
          </div>
          <button type="submit" className="mt-6 inline-flex rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
            {t('app.settings.savePreferences')}
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <form onSubmit={handleCategoryCreate} className="rounded-4xl border border-slate-200/80 bg-white/88 p-6 shadow-[0_15px_45px_rgba(15,23,42,0.05)] sm:p-8">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{t('app.settings.categoryManagement')}</p>
          <div className="mt-6 grid gap-5">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.settings.categoryName')}</span>
              <input type="text" value={categoryForm.name} onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300" />
            </label>
            <div className="grid gap-5 sm:grid-cols-3">
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.common.type')}</span>
                <select value={categoryForm.category_type} onChange={(event) => setCategoryForm((current) => ({ ...current, category_type: event.target.value }))} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300">
                  <option value="expense">{t('app.transactionType.expense')}</option>
                  <option value="income">{t('app.transactionType.income')}</option>
                </select>
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.settings.color')}</span>
                <input type="color" value={categoryForm.color} onChange={(event) => setCategoryForm((current) => ({ ...current, color: event.target.value }))} className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-2 py-2" />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.settings.icon')}</span>
                <input type="text" value={categoryForm.icon} onChange={(event) => setCategoryForm((current) => ({ ...current, icon: event.target.value }))} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300" />
              </label>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" className="inline-flex rounded-full bg-[linear-gradient(135deg,#22d3ee_0%,#67e8f9_100%)] px-6 py-3 text-sm font-bold tracking-[0.01em] text-slate-950 shadow-[0_16px_35px_rgba(34,211,238,0.18)] transition hover:-translate-y-0.5">
              {editingCategoryId ? t('app.settings.saveCategory') : t('app.settings.addCategory')}
            </button>
            {editingCategoryId ? (
              <button type="button" onClick={cancelCategoryEdit} className="inline-flex rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                {t('app.common.cancel')}
              </button>
            ) : null}
          </div>
          <div className="mt-6 space-y-2">
            {categories.length ? (
              categories.map((category) => (
                <div key={category.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2">
                  <span className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-slate-700">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
                    <span className="truncate">{category.name}</span>
                    <span className="text-xs text-slate-400">{t(`app.transactionType.${category.category_type}`)}</span>
                  </span>
                  {category.is_default ? (
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{t('app.settings.sharedCategory')}</span>
                  ) : (
                    <span className="flex shrink-0 gap-2">
                      <button type="button" onClick={() => startCategoryEdit(category)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100">
                        {t('app.common.edit')}
                      </button>
                      <button type="button" onClick={() => handleCategoryDelete(category)} className="rounded-full border border-rose-200 bg-white px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50">
                        {t('app.common.delete')}
                      </button>
                    </span>
                  )}
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">{t('app.settings.noCategories')}</p>
            )}
          </div>
        </form>

        <form onSubmit={handleAccountCreate} className="rounded-4xl border border-slate-200/80 bg-white/88 p-6 shadow-[0_15px_45px_rgba(15,23,42,0.05)] sm:p-8">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{t('app.settings.multipleAccounts')}</p>
          <div className="mt-6 grid gap-5">
            <InstitutionPicker
              label={t('fx.presets.label')}
              value={accountForm.institution}
              onPick={(item) => setAccountForm((current) => ({ ...current, institution: item.key, name: item.name, account_type: item.type }))}
            />
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.common.accountName')}</span>
              <input type="text" value={accountForm.name} onChange={(event) => setAccountForm((current) => ({ ...current, name: event.target.value }))} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300" />
            </label>
            <div className="grid gap-5 sm:grid-cols-3">
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.common.category')}</span>
                <select value={accountForm.account_type} onChange={(event) => setAccountForm((current) => ({ ...current, account_type: event.target.value }))} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300">
                  {ACCOUNT_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{translateAccountType(t, option.value)}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.common.currentMoney')}</span>
                <input type="text" value={accountForm.balance} onChange={(event) => setAccountForm((current) => ({ ...current, balance: event.target.value }))} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300" />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.settings.institution')}</span>
                <input type="text" value={accountForm.institution} onChange={(event) => setAccountForm((current) => ({ ...current, institution: event.target.value }))} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300" />
              </label>
            </div>
            <p className="text-sm leading-7 text-slate-500">{t('app.settings.liabilityHint')}</p>
            {editingAccountId ? <p className="text-sm leading-7 text-amber-700">{t('app.settings.balanceEditHint')}</p> : null}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" className="inline-flex rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
              {editingAccountId ? t('app.settings.saveAccount') : t('app.common.addAccount')}
            </button>
            {editingAccountId ? (
              <button type="button" onClick={cancelAccountEdit} className="inline-flex rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-500 transition hover:bg-slate-50">
                {t('app.common.cancel')}
              </button>
            ) : null}
          </div>
          <div className="mt-6 space-y-3">
            {accounts.length ? (
              accounts.map((account) => (
                <article key={account.id} className={`rounded-3xl border border-slate-200/70 bg-slate-50/70 p-4 ${account.is_active ? '' : 'opacity-60'}`}>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <AccountBadge account={account} size="sm" />
                      <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{account.name}</p>
                      <p className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-400">{translateAccountType(t, account.account_type)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${isLiabilityAccountType(account.account_type) ? 'text-rose-600' : 'text-slate-700'}`}>{formatMoney(getSignedAccountBalance(account), currency)}</p>
                      <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
                        {isLiabilityAccountType(account.account_type) ? t('app.common.liability') : t('app.common.asset')}
                        {account.is_active ? '' : ` · ${t('app.settings.hidden')}`}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    <button type="button" onClick={() => startAccountEdit(account)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100">
                      {t('app.common.edit')}
                    </button>
                    <button type="button" onClick={() => handleAccountVisibility(account)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100">
                      {account.is_active ? t('app.settings.hideAccount') : t('app.settings.showAccount')}
                    </button>
                    <button type="button" onClick={() => handleAccountDelete(account)} className="rounded-full border border-rose-200 bg-white px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50">
                      {t('app.common.delete')}
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <p className="text-sm text-slate-500">{t('app.settings.noAccounts')}</p>
            )}
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-4xl border border-slate-200/80 bg-white/88 p-6 shadow-[0_15px_45px_rgba(15,23,42,0.05)] sm:p-8">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{t('fx.data.title')}</p>
          <h2 className="mt-3 text-xl font-black text-slate-950">{t('fx.data.exportTitle')}</h2>
          <p className="mt-2 text-sm leading-7 text-slate-600">{t('fx.data.exportHint')}</p>
          <button type="button" onClick={handleExport} className="mt-5 inline-flex rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
            {t('fx.data.exportButton')}
          </button>
        </div>

        <form onSubmit={handleDeleteAccount} className="rounded-4xl border border-rose-200/80 bg-rose-50/40 p-6 sm:p-8">
          <p className="text-xs uppercase tracking-[0.24em] text-rose-600">{t('fx.data.danger')}</p>
          <h2 className="mt-3 text-xl font-black text-slate-950">{t('fx.data.deleteTitle')}</h2>
          <p className="mt-2 text-sm leading-7 text-slate-600">{t('fx.data.deleteHint')}</p>
          <label className="mt-5 block space-y-2">
            <span className="text-sm font-semibold text-slate-800">{t('fx.data.password')}</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-rose-300"
            />
          </label>
          <button type="submit" disabled={busy} className="mt-5 inline-flex rounded-full bg-rose-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-60">
            {busy ? t('fx.common.saving') : t('fx.data.deleteButton')}
          </button>
        </form>
      </div>
      {dataMessage ? (
        <p role="status" className={`rounded-3xl border px-5 py-4 text-sm ${dataMessage.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          {dataMessage.text}
        </p>
      ) : null}
    </section>
  )
}
