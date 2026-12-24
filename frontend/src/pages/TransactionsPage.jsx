import { useEffect, useMemo, useState } from 'react'

import {
  deleteTransaction,
  fetchAccounts,
  fetchCategories,
  fetchTransactions,
  updateTransaction,
  downloadTransactionsCsv,
  fetchReceipt,
} from '../lib/finance'
import { useLanguage } from '../i18n/LanguageContext'
import { useCurrency } from '../lib/currency'
import { cleanAmount, errorText, todayIso } from '../lib/forms'
import { formatMoney } from '../lib/money'
import { saveTransaction, TRANSACTIONS_CHANGED_EVENT } from '../lib/offlineQueue'
import { compressReceipt } from '../lib/receipt'

const createEmptyForm = () => ({
  amount: '',
  category: '',
  account: '',
  transfer_account: '',
  transaction_type: 'expense',
  transaction_date: todayIso(),
  notes: '',
})

const surfaceClass = 'rounded-[2rem] border border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.97)_0%,rgba(248,250,252,0.95)_100%)] p-6 shadow-[0_18px_50px_rgba(15,23,42,0.06)] backdrop-blur sm:p-8'
const inputClass = 'w-full rounded-[1.25rem] border border-slate-200/90 bg-white px-4 py-3.5 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] outline-none transition duration-200 placeholder:text-slate-400 focus:border-cyan-300 focus:ring-4 focus:ring-cyan-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400'
const selectClass = 'w-full appearance-none rounded-[1.25rem] border border-slate-200/90 bg-[linear-gradient(180deg,#ffffff_0%,#f8fbfd_100%)] px-4 py-3.5 pr-12 text-slate-900 shadow-[0_10px_24px_rgba(15,23,42,0.05)] outline-none transition duration-200 focus:border-cyan-300 focus:ring-4 focus:ring-cyan-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400'

function SelectChevron() {
  return (
    <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-slate-400">
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
        <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

function translateTransactionType(t, transactionType) {
  const key = `app.transactionType.${transactionType}`
  const label = t(key)
  return label === key ? transactionType : label
}

export function TransactionsPage({ authToken, currentUser }) {
  const { t } = useLanguage()
  const currency = useCurrency()
  const formatCurrency = (value) => formatMoney(value, currency, { maximumFractionDigits: 0 })
  const [transactions, setTransactions] = useState([])
  const [categories, setCategories] = useState([])
  const [accounts, setAccounts] = useState([])
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState('-transaction_date')
  const [accountFilter, setAccountFilter] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  // null keeps the saved receipt as it is, '' removes it, and a data URL is a new photo.
  const [receipt, setReceipt] = useState(null)
  const [editingHasReceipt, setEditingHasReceipt] = useState(false)
  const [receiptBusy, setReceiptBusy] = useState(false)
  const [viewedReceipt, setViewedReceipt] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState(createEmptyForm)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const hasAccounts = accounts.length > 0
  const availableTransferAccounts = accounts.filter((account) => String(account.id) !== String(form.account))

  function filterQuery() {
    return {
      search,
      type: typeFilter === 'all' ? '' : typeFilter,
      category: categoryFilter === 'all' ? '' : categoryFilter,
      account: accountFilter === 'all' ? '' : accountFilter,
      start_date: startDate,
      end_date: endDate,
      sort: sortOrder,
    }
  }

  async function handleExport() {
    setError('')
    try {
      await downloadTransactionsCsv(authToken, filterQuery())
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  async function handleReceiptFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setReceiptBusy(true)
    setError('')
    try {
      setReceipt(await compressReceipt(file))
    } catch (problem) {
      setError(t(problem.message === 'too_large' ? 'app.error.receipt_too_large' : 'app.error.receipt_invalid'))
    } finally {
      setReceiptBusy(false)
    }
  }

  async function showReceipt(id) {
    setError('')
    try {
      const data = await fetchReceipt(authToken, id)
      setViewedReceipt(data.receipt)
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  async function loadData() {
    setLoading(true)
    setError('')

    try {
      const [transactionData, categoryData, accountData] = await Promise.all([
        fetchTransactions(authToken, filterQuery()),
        fetchCategories(authToken),
        fetchAccounts(authToken),
      ])

      setTransactions(transactionData)
      setCategories(categoryData)
      const activeAccounts = accountData.filter((account) => account.is_active !== false)
      const firstExpenseCategory = categoryData.find((category) => category.category_type === 'expense')
      setAccounts(activeAccounts)

      if (!form.account && activeAccounts[0]) {
        setForm((current) => ({ ...current, account: String(activeAccounts[0].id) }))
      }
      if (!form.category && firstExpenseCategory) {
        setForm((current) => ({ ...current, category: String(firstExpenseCategory.id) }))
      }
    } catch (requestError) {
      setError(errorText(requestError, t))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [authToken, search, typeFilter, categoryFilter, sortOrder, accountFilter, startDate, endDate])

  useEffect(() => {
    // Quick Add and offline sync add entries from outside this page.
    window.addEventListener(TRANSACTIONS_CHANGED_EVENT, loadData)
    return () => window.removeEventListener(TRANSACTIONS_CHANGED_EVENT, loadData)
  })

  const filteredCategories = useMemo(() => {
    if (form.transaction_type === 'transfer') {
      return []
    }

    if (form.transaction_type === 'all') {
      return categories
    }

    return categories.filter((category) => category.category_type === form.transaction_type)
  }, [categories, form.transaction_type])
  // Switching between income and expense can leave a category of the other type in the form.
  // Use only a category that is in the list, so what is saved is what the user sees.
  const selectedCategory = filteredCategories.some((category) => String(category.id) === form.category) ? form.category : ''

  function updateForm(field, value) {
    setForm((current) => {
      if (field === 'transaction_type') {
        return {
          ...current,
          transaction_type: value,
          category: value === 'transfer' ? '' : current.category,
          transfer_account: value === 'transfer' ? current.transfer_account : '',
        }
      }

      if (field === 'account') {
        return {
          ...current,
          account: value,
          transfer_account: current.transfer_account === value ? '' : current.transfer_account,
        }
      }

      return { ...current, [field]: value }
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const payload = {
      ...form,
      amount: cleanAmount(form.amount),
      category: selectedCategory || null,
      account: form.account,
      transfer_account: form.transaction_type === 'transfer' ? form.transfer_account || null : null,
    }
    if (receipt !== null) {
      payload.receipt = receipt
    }
    setNotice('')

    try {
      if (editingId) {
        await updateTransaction(authToken, editingId, payload)
      } else {
        const result = await saveTransaction(authToken, payload, currentUser?.id)
        if (result?.queued) {
          setNotice(receipt ? t('fx.quick.queuedNoReceipt') : t('fx.quick.queued'))
        }
      }
      setReceipt(null)
      setEditingHasReceipt(false)

      setForm((current) => ({
        ...createEmptyForm(),
        account: current.account,
        category: current.category,
        transfer_account: '',
      }))
      setEditingId(null)
      await loadData()
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  function handleEdit(transaction) {
    setEditingId(transaction.id)
    setReceipt(null)
    setEditingHasReceipt(Boolean(transaction.has_receipt))
    setForm({
      amount: transaction.amount,
      category: transaction.category ? String(transaction.category) : '',
      account: String(transaction.account),
      transfer_account: transaction.transfer_account ? String(transaction.transfer_account) : '',
      transaction_type: transaction.transaction_type,
      transaction_date: transaction.transaction_date,
      notes: transaction.notes || '',
    })
  }

  async function handleDelete(id) {
    if (!window.confirm(t('app.transactions.confirmDelete'))) {
      return
    }

    setError('')

    try {
      await deleteTransaction(authToken, id)
      await loadData()
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  return (
    <section className="space-y-10">
      {viewedReceipt ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4" onClick={() => setViewedReceipt('')} role="dialog" aria-modal="true" aria-label={t('fx.receipt.label')}>
          <div className="relative max-h-full max-w-2xl" onClick={(event) => event.stopPropagation()}>
            <img src={viewedReceipt} alt={t('fx.receipt.label')} className="max-h-[85vh] rounded-2xl bg-white object-contain" />
            <button type="button" onClick={() => setViewedReceipt('')} className="absolute right-3 top-3 rounded-full bg-white px-4 py-2 text-sm font-bold text-slate-800 shadow">
              {t('fx.common.close')}
            </button>
          </div>
        </div>
      ) : null}
      <div className="rounded-[2.25rem] border border-cyan-100/80 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.16),transparent_28%),linear-gradient(135deg,rgba(255,255,255,0.98)_0%,rgba(240,249,255,0.9)_52%,rgba(248,250,252,0.96)_100%)] p-6 shadow-[0_22px_60px_rgba(14,116,144,0.08)] sm:p-8">
        <div>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.28em] text-cyan-700">{t('app.common.transactions')}</p>
            <h1 className="mt-4 max-w-2xl text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">{t('app.transactions.title')}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">{t('app.transactions.subtitle')}</p>
          </div>
        </div>
      </div>

      {!hasAccounts ? (
        <p className="rounded-3xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          {t('app.transactions.needAccount')}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <form onSubmit={handleSubmit} className={surfaceClass}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{editingId ? t('app.transactions.editTransaction') : t('app.transactions.addTransaction')}</p>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">{editingId ? t('app.transactions.editTitle') : t('app.transactions.addTitle')}</h2>
            </div>
            <div className="inline-flex items-center gap-2 self-start rounded-full border border-cyan-100 bg-cyan-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-cyan-700">
              {t('app.transactions.manualEntry')}
            </div>
          </div>
          <div className="mt-6 grid gap-5">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.transactions.amount')}</span>
              <input
                type="text"
                value={form.amount}
                onChange={(event) => updateForm('amount', event.target.value)}
                placeholder="1,250"
                disabled={!hasAccounts}
                className={inputClass}
              />
            </label>

            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.common.type')}</span>
                <div className="relative">
                  <select
                    value={form.transaction_type}
                    onChange={(event) => updateForm('transaction_type', event.target.value)}
                    disabled={!hasAccounts}
                    className={selectClass}
                  >
                    <option value="expense">{t('app.transactionType.expense')}</option>
                    <option value="income">{t('app.transactionType.income')}</option>
                    <option value="transfer">{t('app.transactionType.transfer')}</option>
                  </select>
                  <SelectChevron />
                </div>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.transactions.date')}</span>
                <input
                  type="date"
                  value={form.transaction_date}
                  onChange={(event) => updateForm('transaction_date', event.target.value)}
                  disabled={!hasAccounts}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.common.category')}</span>
                <div className="relative">
                  <select
                    value={selectedCategory}
                    onChange={(event) => updateForm('category', event.target.value)}
                    disabled={!hasAccounts || form.transaction_type === 'transfer'}
                    className={selectClass}
                  >
                    <option value="">{form.transaction_type === 'transfer' ? t('app.transactions.categoryNotNeeded') : t('app.transactions.selectCategory')}</option>
                    {filteredCategories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{form.transaction_type === 'transfer' ? t('app.transactions.fromAccount') : t('app.transactions.account')}</span>
                <div className="relative">
                  <select
                    value={form.account}
                    onChange={(event) => updateForm('account', event.target.value)}
                    disabled={!hasAccounts}
                    className={selectClass}
                  >
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
              </label>
            </div>

            {form.transaction_type === 'transfer' ? (
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800">{t('app.transactions.toAccount')}</span>
                <div className="relative">
                  <select
                    value={form.transfer_account}
                    onChange={(event) => updateForm('transfer_account', event.target.value)}
                    disabled={!hasAccounts}
                    className={selectClass}
                  >
                    <option value="">{t('app.transactions.selectDestination')}</option>
                    {availableTransferAccounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
              </label>
            ) : null}

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('app.transactions.notes')}</span>
              <textarea
                value={form.notes}
                onChange={(event) => updateForm('notes', event.target.value)}
                rows="4"
                disabled={!hasAccounts}
                className={`${inputClass} min-h-28 resize-y`}
              />
            </label>

            <div className="space-y-2">
              <span className="text-sm font-semibold text-slate-800">{t('fx.receipt.label')}</span>
              <div className="flex flex-wrap items-center gap-3">
                {receipt ? <img src={receipt} alt={t('fx.receipt.preview')} className="h-16 w-16 rounded-xl border border-slate-200 object-cover" /> : null}
                <label className={`inline-flex cursor-pointer items-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 ${!hasAccounts ? 'pointer-events-none opacity-50' : ''}`}>
                  {receiptBusy ? t('fx.receipt.working') : receipt || (editingHasReceipt && receipt === null) ? t('fx.receipt.replace') : t('fx.receipt.add')}
                  <input type="file" accept="image/*" capture="environment" onChange={handleReceiptFile} className="sr-only" disabled={!hasAccounts} />
                </label>
                {editingHasReceipt && receipt === null ? <span className="text-sm text-slate-500">{t('fx.receipt.saved')}</span> : null}
                {receipt || (editingHasReceipt && receipt === null) ? (
                  <button type="button" onClick={() => setReceipt('')} className="text-sm font-bold text-rose-600 hover:text-rose-800">
                    {t('fx.receipt.remove')}
                  </button>
                ) : null}
                {receipt === '' && editingHasReceipt ? <span className="text-sm text-rose-600">{t('fx.receipt.willRemove')}</span> : null}
              </div>
            </div>
          </div>

          {error ? <p className="mt-4 text-sm text-rose-600">{error}</p> : null}
          {notice ? <p role="status" className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">{notice}</p> : null}

          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" disabled={!hasAccounts} className="inline-flex rounded-full bg-[linear-gradient(135deg,#22d3ee_0%,#67e8f9_100%)] px-6 py-3 text-sm font-bold tracking-[0.01em] text-slate-950 shadow-[0_16px_35px_rgba(34,211,238,0.18)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50">
              {editingId ? t('app.transactions.updateTransaction') : t('app.transactions.addTransaction')}
            </button>
            {editingId ? (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null)
                  setReceipt(null)
                  setEditingHasReceipt(false)
                  setForm((current) => ({ ...createEmptyForm(), account: current.account, category: current.category, transfer_account: '' }))
                }}
                className="inline-flex rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold tracking-[0.01em] text-slate-700 transition hover:bg-slate-50"
              >
                {t('app.transactions.cancelEdit')}
              </button>
            ) : null}
          </div>
        </form>

        <div className={surfaceClass}>
          <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{t('app.transactions.browseEntries')}</p>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">{t('app.transactions.browseTitle')}</h2>
            </div>
            <div className="inline-flex self-start rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
              {t('app.transactions.searchTools')}
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-[1.35fr_0.9fr_0.9fr] xl:grid-cols-[1.5fr_1fr_1fr]">
            <label className="block space-y-2 md:col-span-3 xl:col-span-1">
              <span className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">{t('app.transactions.search')}</span>
              <input
                type="text"
                placeholder={t('app.transactions.searchPlaceholder')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block space-y-2">
              <span className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">{t('app.common.type')}</span>
              <div className="relative">
                <select
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                  className={selectClass}
                >
                  <option value="all">{t('app.transactions.allTypes')}</option>
                  <option value="income">{t('app.transactionType.income')}</option>
                  <option value="expense">{t('app.transactionType.expense')}</option>
                  <option value="transfer">{t('app.transactionType.transfer')}</option>
                </select>
                <SelectChevron />
              </div>
            </label>
            <label className="block space-y-2">
              <span className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">{t('app.common.category')}</span>
              <div className="relative">
                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                  className={selectClass}
                >
                  <option value="all">{t('app.transactions.allCategories')}</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <SelectChevron />
              </div>
            </label>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <label className="block space-y-2">
              <span className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">{t('app.common.account')}</span>
              <div className="relative">
                <select value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)} className={selectClass}>
                  <option value="all">{t('fx.filters.allAccounts')}</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>{account.name}</option>
                  ))}
                </select>
                <SelectChevron />
              </div>
            </label>
            <label className="block space-y-2">
              <span className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">{t('fx.filters.from')}</span>
              <input type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-2">
              <span className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">{t('fx.filters.to')}</span>
              <input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} className={inputClass} />
            </label>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={handleExport} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
                {t('fx.data.exportFiltered')}
              </button>
              {search || typeFilter !== 'all' || categoryFilter !== 'all' || accountFilter !== 'all' || startDate || endDate ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('')
                    setTypeFilter('all')
                    setCategoryFilter('all')
                    setAccountFilter('all')
                    setStartDate('')
                    setEndDate('')
                  }}
                  className="text-sm font-bold text-cyan-700 hover:text-cyan-900"
                >
                  {t('fx.filters.clear')}
                </button>
              ) : null}
            </div>
            <label className="block w-full max-w-xs space-y-2">
              <span className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">{t('app.transactions.sort')}</span>
              <div className="relative">
                <select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                  className={selectClass}
                >
                  <option value="-transaction_date">{t('app.transactions.sortLatest')}</option>
                  <option value="transaction_date">{t('app.transactions.sortOldest')}</option>
                  <option value="-amount">{t('app.transactions.sortHighest')}</option>
                  <option value="amount">{t('app.transactions.sortLowest')}</option>
                </select>
                <SelectChevron />
              </div>
            </label>
          </div>

          <div className="mt-6 space-y-3">
            {loading ? (
              <p className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">{t('app.transactions.loading')}</p>
            ) : transactions.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/80 p-6">
                <p className="text-sm font-bold text-slate-900">{t('app.transactions.emptyTitle')}</p>
                <p className="mt-2 text-sm leading-7 text-slate-500">{t('app.transactions.emptyHint')}</p>
              </div>
            ) : (
              transactions.map((transaction) => (
                <article key={transaction.id} className="rounded-[1.8rem] border border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92)_0%,rgba(248,250,252,0.86)_100%)] p-5 shadow-[0_10px_28px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-[0_18px_38px_rgba(34,211,238,0.1)]">
                  <div className="flex flex-col gap-3 min-[560px]:flex-row min-[560px]:items-center min-[560px]:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-black text-slate-900">{transaction.transaction_type === 'transfer' ? t('app.transactionType.transfer') : transaction.category_name || t('app.common.uncategorized')}</p>
                        <span className={`rounded-full px-2.5 py-1 text-[0.68rem] font-black uppercase tracking-[0.18em] ${transaction.transaction_type === 'income' ? 'bg-emerald-100 text-emerald-700' : transaction.transaction_type === 'transfer' ? 'bg-cyan-100 text-cyan-700' : 'bg-slate-200 text-slate-600'}`}>
                          {translateTransactionType(t, transaction.transaction_type)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        {transaction.notes || t('app.transactions.noNotes')} · {transaction.account_name}
                        {transaction.transfer_account_name ? ` ${t('app.common.toAccount', { name: transaction.transfer_account_name })}` : ''} · {transaction.transaction_date}
                      </p>
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-3 min-[560px]:w-auto min-[560px]:shrink-0 min-[560px]:flex-nowrap">
                      <p className={`rounded-full px-3 py-2 text-lg font-black ${transaction.transaction_type === 'income' ? 'bg-emerald-50 text-emerald-600' : transaction.transaction_type === 'transfer' ? 'bg-cyan-50 text-cyan-700' : 'bg-slate-100 text-slate-900'}`}>
                        {transaction.transaction_type === 'expense' ? '-' : transaction.transaction_type === 'income' ? '+' : ''}{formatCurrency(transaction.amount)}
                      </p>
                      {transaction.has_receipt ? (
                        <button type="button" onClick={() => showReceipt(transaction.id)} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                          {t('fx.receipt.view')}
                        </button>
                      ) : null}
                      <button type="button" onClick={() => handleEdit(transaction)} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                        {t('app.common.edit')}
                      </button>
                      <button type="button" onClick={() => handleDelete(transaction.id)} className="rounded-full border border-rose-200 bg-white px-4 py-2 text-sm font-bold text-rose-600 transition hover:bg-rose-50">
                        {t('app.common.delete')}
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
