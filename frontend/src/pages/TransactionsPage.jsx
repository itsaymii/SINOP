import { ArrowDownCircle, ArrowRightLeft, ArrowUpCircle, Copy, Download, FilterX, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  FormField,
  LoadingBlock,
  Notice,
  PageHeader,
  SearchBox,
  Segmented,
  SelectBox,
  fieldClass,
} from '../components/ui'
import { useLanguage } from '../i18n/LanguageContext'
import { useCurrency } from '../lib/currency'
import {
  createTransaction,
  deleteTransaction,
  fetchAccounts,
  fetchCategories,
  fetchTransactionSummary,
  fetchTransactions,
  updateTransaction,
} from '../lib/finance'
import { currentMonthKey, downloadCsv, localIsoDate, monthRange, shiftMonth } from '../lib/format'
import { formatMoney } from '../lib/money'

const PAGE_SIZE = 40
const TYPES = ['expense', 'income', 'transfer']

function blankForm(type = 'expense') {
  return {
    amount: '',
    category: '',
    account: '',
    transfer_account: '',
    transaction_type: type,
    transaction_date: localIsoDate(),
    notes: '',
  }
}

// Keeps the chosen category if it fits the type, otherwise picks the first one that does.
function pickCategory(categories, type, current) {
  if (type === 'transfer') {
    return ''
  }
  const fitting = categories.filter((category) => category.category_type === type)
  if (fitting.some((category) => String(category.id) === String(current))) {
    return String(current)
  }
  return fitting[0] ? String(fitting[0].id) : ''
}

// Start and end dates for a period filter, as "YYYY-MM-DD", or empty for no limit.
function periodRange(period, custom) {
  const today = localIsoDate()
  if (period === 'this_month') {
    return monthRange(currentMonthKey())
  }
  if (period === 'last_month') {
    return monthRange(shiftMonth(currentMonthKey(), -1))
  }
  if (period === 'last_30') {
    const start = new Date(`${today}T00:00:00`)
    start.setDate(start.getDate() - 29)
    return { start: localIsoDate(start), end: today }
  }
  if (period === 'this_year') {
    return { start: `${today.slice(0, 4)}-01-01`, end: today }
  }
  if (period === 'custom') {
    return { start: custom.start, end: custom.end }
  }
  return { start: '', end: '' }
}

function dayLabel(isoDate, t, language) {
  const today = localIsoDate()
  const yesterdayDate = new Date(`${today}T00:00:00`)
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  if (isoDate === today) {
    return t('app.tx.today')
  }
  if (isoDate === localIsoDate(yesterdayDate)) {
    return t('app.tx.yesterday')
  }
  return new Intl.DateTimeFormat(language === 'tl' ? 'fil-PH' : 'en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${isoDate}T00:00:00`))
}

function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

const typeIcons = { expense: ArrowUpCircle, income: ArrowDownCircle, transfer: ArrowRightLeft }

export function TransactionsPage({ authToken }) {
  const { t, language } = useLanguage()
  const currency = useCurrency()
  const formatCurrency = (value) => formatMoney(value, currency)
  const [searchParams] = useSearchParams()
  const initialType = TYPES.includes(searchParams.get('type')) ? searchParams.get('type') : 'expense'
  const initialAccount = /^\d+$/.test(searchParams.get('account') || '') ? searchParams.get('account') : 'all'

  const [categories, setCategories] = useState([])
  const [accounts, setAccounts] = useState([])
  const [setupError, setSetupError] = useState('')
  const [form, setForm] = useState(() => blankForm(initialType))
  const [editingId, setEditingId] = useState(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(null)

  const [searchText, setSearchText] = useState('')
  const search = useDebouncedValue(searchText)
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [accountFilter, setAccountFilter] = useState(initialAccount)
  const [period, setPeriod] = useState(initialAccount === 'all' ? 'this_month' : 'all')
  const [custom, setCustom] = useState({ start: '', end: '' })
  const [sortOrder, setSortOrder] = useState('-transaction_date')

  const [transactions, setTransactions] = useState([])
  const [summary, setSummary] = useState(null)
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const formRef = useRef(null)
  const amountRef = useRef(null)

  const range = periodRange(period, custom)
  const query = useMemo(
    () => ({
      search: search.trim(),
      type: typeFilter === 'all' ? '' : typeFilter,
      category: categoryFilter === 'all' ? '' : categoryFilter,
      account: accountFilter === 'all' ? '' : accountFilter,
      start_date: range.start,
      end_date: range.end,
      sort: sortOrder,
    }),
    [search, typeFilter, categoryFilter, accountFilter, range.start, range.end, sortOrder],
  )

  const loadSetup = useCallback(async () => {
    setSetupError('')
    try {
      const [categoryData, accountData] = await Promise.all([fetchCategories(authToken), fetchAccounts(authToken)])
      const activeAccounts = accountData.filter((account) => account.is_active !== false)
      setCategories(categoryData)
      setAccounts(activeAccounts)
      setForm((current) => ({
        ...current,
        account: current.account || (activeAccounts[0] ? String(activeAccounts[0].id) : ''),
        category: pickCategory(categoryData, current.transaction_type, current.category),
      }))
    } catch (requestError) {
      setSetupError(requestError.message)
    }
  }, [authToken])

  const loadList = useCallback(async () => {
    setListError('')
    try {
      const [rows, totals] = await Promise.all([fetchTransactions(authToken, query), fetchTransactionSummary(authToken, query)])
      setTransactions(rows)
      setSummary(totals)
    } catch (requestError) {
      setListError(requestError.message)
    } finally {
      setListLoading(false)
    }
  }, [authToken, query])

  useEffect(() => {
    loadSetup()
  }, [loadSetup])

  useEffect(() => {
    loadList()
  }, [loadList])

  const formCategories = useMemo(() => categories.filter((category) => category.category_type === form.transaction_type), [categories, form.transaction_type])
  const transferTargets = accounts.filter((account) => String(account.id) !== String(form.account))
  const filterCategories = typeFilter === 'all' || typeFilter === 'transfer' ? categories : categories.filter((category) => category.category_type === typeFilter)
  const filtersActive = searchText || typeFilter !== 'all' || categoryFilter !== 'all' || accountFilter !== 'all' || period !== 'this_month'

  const groups = useMemo(() => {
    const byDate = []
    const index = new Map()
    transactions.slice(0, visible).forEach((transaction) => {
      const key = transaction.transaction_date
      if (!index.has(key)) {
        index.set(key, byDate.length)
        byDate.push({ date: key, rows: [], net: 0 })
      }
      const group = byDate[index.get(key)]
      group.rows.push(transaction)
      if (transaction.transaction_type === 'income') {
        group.net += Number(transaction.amount)
      } else if (transaction.transaction_type === 'expense') {
        group.net -= Number(transaction.amount)
      }
    })
    return byDate
  }, [transactions, visible])

  function updateForm(field, value) {
    setForm((current) => {
      if (field === 'transaction_type') {
        return {
          ...current,
          transaction_type: value,
          category: pickCategory(categories, value, current.category),
          transfer_account: value === 'transfer' ? current.transfer_account : '',
        }
      }
      if (field === 'account') {
        return { ...current, account: value, transfer_account: current.transfer_account === value ? '' : current.transfer_account }
      }
      return { ...current, [field]: value }
    })
  }

  function resetForm(keepType = form.transaction_type) {
    setEditingId(null)
    setFormError('')
    setForm((current) => ({
      ...blankForm(keepType),
      account: current.account,
      category: pickCategory(categories, keepType, current.category),
    }))
  }

  function focusForm() {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    window.setTimeout(() => amountRef.current?.focus(), 250)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setNotice(null)
    if (!(Number(form.amount) > 0)) {
      setFormError(t('app.tx.amountRequired'))
      return
    }
    if (form.transaction_type === 'transfer' && !form.transfer_account) {
      setFormError(t('app.tx.transferTargetRequired'))
      return
    }
    const payload = {
      ...form,
      category: form.transaction_type === 'transfer' ? null : form.category || null,
      transfer_account: form.transaction_type === 'transfer' ? form.transfer_account : null,
      notes: form.notes.trim(),
    }
    setSaving(true)
    try {
      if (editingId) {
        await updateTransaction(authToken, editingId, payload)
        setNotice({ type: 'success', text: t('app.tx.updated') })
      } else {
        await createTransaction(authToken, payload)
        setNotice({ type: 'success', text: t('app.tx.saved') })
      }
      resetForm(form.transaction_type)
      amountRef.current?.focus()
      await Promise.all([loadList(), loadSetup()])
    } catch (requestError) {
      setFormError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  function fillFrom(transaction, { asCopy = false } = {}) {
    setEditingId(asCopy ? null : transaction.id)
    setFormError('')
    setForm({
      amount: transaction.amount,
      category: transaction.category ? String(transaction.category) : '',
      account: String(transaction.account),
      transfer_account: transaction.transfer_account ? String(transaction.transfer_account) : '',
      transaction_type: transaction.transaction_type,
      transaction_date: asCopy ? localIsoDate() : transaction.transaction_date,
      notes: transaction.notes || '',
    })
    focusForm()
  }

  async function handleDelete(transaction) {
    if (!window.confirm(t('app.transactions.confirmDelete'))) {
      return
    }
    setNotice(null)
    try {
      await deleteTransaction(authToken, transaction.id)
      if (editingId === transaction.id) {
        resetForm()
      }
      setNotice({ type: 'success', text: t('app.tx.deleted') })
      await Promise.all([loadList(), loadSetup()])
    } catch (requestError) {
      setNotice({ type: 'error', text: requestError.message })
    }
  }

  function clearFilters() {
    setSearchText('')
    setTypeFilter('all')
    setCategoryFilter('all')
    setAccountFilter('all')
    setPeriod('this_month')
    setVisible(PAGE_SIZE)
  }

  function exportCsv() {
    const headers = [t('app.transactions.date'), t('app.common.type'), t('app.common.category'), t('app.transactions.account'), t('app.transactions.toAccount'), t('app.transactions.amount'), t('app.transactions.notes')]
    const rows = transactions.map((transaction) => [
      transaction.transaction_date,
      t(`app.transactionType.${transaction.transaction_type}`),
      transaction.category_name || '',
      transaction.account_name || '',
      transaction.transfer_account_name || '',
      transaction.amount,
      transaction.notes || '',
    ])
    downloadCsv(`sinop-transactions-${localIsoDate()}.csv`, headers, rows)
  }

  // Filters that change the list also reset how many rows are shown.
  function withReset(setter) {
    return (value) => {
      setter(value)
      setVisible(PAGE_SIZE)
    }
  }

  const typeOptions = TYPES.map((type) => ({ value: type, label: t(`app.transactionType.${type}`), icon: typeIcons[type] }))
  const periodOptions = [
    { value: 'this_month', label: t('app.tx.period.thisMonth') },
    { value: 'last_month', label: t('app.tx.period.lastMonth') },
    { value: 'last_30', label: t('app.tx.period.last30') },
    { value: 'this_year', label: t('app.tx.period.thisYear') },
    { value: 'all', label: t('app.tx.period.all') },
    { value: 'custom', label: t('app.tx.period.custom') },
  ]
  const hasAccounts = accounts.length > 0
  const net = Number(summary?.net || 0)

  return (
    <section className="space-y-6 p-1 sm:p-2">
      <PageHeader
        eyebrow={t('app.common.transactions')}
        title={t('app.tx.title')}
        description={t('app.tx.subtitle')}
        action={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!transactions.length}>
              {t('app.tx.exportCsv')}
            </Button>
            <Button icon={Plus} onClick={() => { resetForm(); focusForm() }}>
              {t('app.transactions.addTransaction')}
            </Button>
          </>
        }
      />

      <Notice status={notice} onClose={() => setNotice(null)} />
      {setupError ? <Notice status={{ type: 'error', text: setupError }} onClose={() => setSetupError('')} /> : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <div ref={formRef} className="scroll-mt-24 xl:sticky xl:top-24">
          <Card>
            <CardHeader
              title={editingId ? t('app.transactions.editTransaction') : t('app.transactions.addTitle')}
              subtitle={editingId ? t('app.tx.editingHint') : t('app.tx.formHint')}
              icon={editingId ? Pencil : Plus}
            />
            {!hasAccounts ? (
              <p className="m-5 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-100 sm:m-6">{t('app.tx.needAccount')}</p>
            ) : null}
            <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
              <Segmented label={t('app.common.type')} options={typeOptions} value={form.transaction_type} onChange={(value) => updateForm('transaction_type', value)} />

              <FormField label={`${t('app.transactions.amount')} (${currency})`}>
                <input
                  ref={amountRef}
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={(event) => updateForm('amount', event.target.value)}
                  placeholder="0.00"
                  className={`${fieldClass} py-3 text-2xl font-bold`}
                  disabled={!hasAccounts}
                />
              </FormField>

              <FormField label={t('app.transactions.date')}>
                <div className="space-y-2">
                  <input type="date" required value={form.transaction_date} max="2100-12-31" onChange={(event) => updateForm('transaction_date', event.target.value)} className={fieldClass} disabled={!hasAccounts} />
                  <div className="flex gap-2">
                    {[0, 1].map((offset) => {
                      const date = new Date(`${localIsoDate()}T00:00:00`)
                      date.setDate(date.getDate() - offset)
                      const value = localIsoDate(date)
                      return (
                        <button
                          key={offset}
                          type="button"
                          onClick={() => updateForm('transaction_date', value)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition ${form.transaction_date === value ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-white text-slate-500 ring-slate-200 hover:text-slate-900'}`}
                        >
                          {offset === 0 ? t('app.tx.today') : t('app.tx.yesterday')}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </FormField>

              <FormField label={form.transaction_type === 'transfer' ? t('app.transactions.fromAccount') : t('app.transactions.account')}>
                <select required value={form.account} onChange={(event) => updateForm('account', event.target.value)} className={fieldClass} disabled={!hasAccounts}>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
                </select>
              </FormField>

              {form.transaction_type === 'transfer' ? (
                <FormField label={t('app.transactions.toAccount')}>
                  <select required value={form.transfer_account} onChange={(event) => updateForm('transfer_account', event.target.value)} className={fieldClass} disabled={!hasAccounts}>
                    <option value="">{t('app.transactions.selectDestination')}</option>
                    {transferTargets.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              ) : (
                <FormField label={t('app.common.category')} hint={formCategories.length ? '' : t('app.tx.noCategoryForType')}>
                  <select value={form.category} onChange={(event) => updateForm('category', event.target.value)} className={fieldClass} disabled={!hasAccounts}>
                    <option value="">{t('app.common.uncategorized')}</option>
                    {formCategories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              <FormField label={t('app.transactions.notes')}>
                <input type="text" maxLength={255} value={form.notes} onChange={(event) => updateForm('notes', event.target.value)} placeholder={t('app.tx.notesPlaceholder')} className={fieldClass} disabled={!hasAccounts} />
              </FormField>

              {formError ? <Notice status={{ type: 'error', text: formError }} /> : null}

              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="submit" busy={saving} disabled={!hasAccounts} className="flex-1">
                  {editingId ? t('app.transactions.updateTransaction') : t('app.tx.save')}
                </Button>
                {editingId ? (
                  <Button variant="secondary" onClick={() => resetForm()}>
                    {t('app.transactions.cancelEdit')}
                  </Button>
                ) : null}
              </div>
            </form>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { key: 'income', label: t('app.insights.comparisonIncome'), value: formatCurrency(summary?.income || 0), className: 'text-emerald-600' },
              { key: 'expense', label: t('app.insights.comparisonExpenses'), value: formatCurrency(summary?.expense || 0), className: 'text-slate-950' },
              { key: 'net', label: t('app.dash.netThisMonth'), value: `${net > 0 ? '+' : ''}${formatCurrency(net)}`, className: net < 0 ? 'text-rose-600' : 'text-teal-700' },
              { key: 'count', label: t('app.tx.entries'), value: String(summary?.count ?? 0), className: 'text-slate-950' },
            ].map((item) => (
              <Card key={item.key} className="px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{item.label}</p>
                <p className={`mt-1 truncate text-lg font-bold ${item.className}`}>{item.value}</p>
              </Card>
            ))}
          </div>

          <Card>
            <div className="space-y-3 border-b border-slate-100 p-4 sm:p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <SearchBox value={searchText} onChange={withReset(setSearchText)} placeholder={t('app.tx.searchPlaceholder')} />
                <Segmented
                  size="sm"
                  label={t('app.common.type')}
                  value={typeFilter}
                  onChange={(value) => {
                    withReset(setTypeFilter)(value)
                    setCategoryFilter('all')
                  }}
                  options={[{ value: 'all', label: t('app.tx.all') }, ...TYPES.map((type) => ({ value: type, label: t(`app.transactionType.${type}`) }))]}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <SelectBox label={t('app.tx.period')} value={period} onChange={withReset(setPeriod)} options={periodOptions} />
                <SelectBox
                  label={t('app.transactions.account')}
                  value={accountFilter}
                  onChange={withReset(setAccountFilter)}
                  options={[{ value: 'all', label: t('app.tx.allAccounts') }, ...accounts.map((account) => ({ value: String(account.id), label: account.name }))]}
                />
                <SelectBox
                  label={t('app.common.category')}
                  value={categoryFilter}
                  onChange={withReset(setCategoryFilter)}
                  options={[{ value: 'all', label: t('app.transactions.allCategories') }, ...filterCategories.map((category) => ({ value: String(category.id), label: category.name }))]}
                />
                <SelectBox
                  label={t('app.transactions.sort')}
                  value={sortOrder}
                  onChange={setSortOrder}
                  options={[
                    { value: '-transaction_date', label: t('app.transactions.sortLatest') },
                    { value: 'transaction_date', label: t('app.transactions.sortOldest') },
                    { value: '-amount', label: t('app.transactions.sortHighest') },
                    { value: 'amount', label: t('app.transactions.sortLowest') },
                  ]}
                />
              </div>
              {period === 'custom' ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <FormField label={t('app.tx.from')}>
                    <input type="date" value={custom.start} max={custom.end || undefined} onChange={(event) => setCustom((current) => ({ ...current, start: event.target.value }))} className={fieldClass} />
                  </FormField>
                  <FormField label={t('app.tx.to')}>
                    <input type="date" value={custom.end} min={custom.start || undefined} onChange={(event) => setCustom((current) => ({ ...current, end: event.target.value }))} className={fieldClass} />
                  </FormField>
                </div>
              ) : null}
              {filtersActive ? (
                <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900">
                  <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('app.tx.clearFilters')}
                </button>
              ) : null}
            </div>

            {listLoading ? (
              <LoadingBlock rows={6} />
            ) : listError ? (
              <ErrorState message={listError} onRetry={loadList} />
            ) : !transactions.length ? (
              <div>
                <EmptyState title={filtersActive ? t('app.tx.noMatchTitle') : t('app.transactions.emptyTitle')} description={filtersActive ? t('app.tx.noMatchHint') : t('app.transactions.emptyHint')} />
                {period !== 'all' ? (
                  <div className="-mt-6 flex justify-center pb-8">
                    <Button variant="secondary" onClick={() => withReset(setPeriod)('all')}>
                      {t('app.tx.showAllTime')}
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <div>
                  {groups.map((group) => (
                    <section key={group.date}>
                      <div className="sticky top-0 z-[1] flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/95 px-5 py-2 text-xs font-semibold text-slate-500 backdrop-blur sm:px-6">
                        <span>{dayLabel(group.date, t, language)}</span>
                        {group.net !== 0 ? (
                          <span className={group.net < 0 ? 'text-rose-600' : 'text-emerald-700'}>
                            {group.net > 0 ? '+' : ''}
                            {formatCurrency(group.net)}
                          </span>
                        ) : null}
                      </div>
                      <ul className="divide-y divide-slate-100">
                        {group.rows.map((transaction) => {
                          const type = transaction.transaction_type
                          const Icon = typeIcons[type] || ArrowUpCircle
                          const color = type === 'transfer' ? '#0f766e' : transaction.category_color || '#94a3b8'
                          return (
                            <li key={transaction.id} className={`group flex items-center gap-3 px-5 py-3 transition hover:bg-emerald-50/30 sm:px-6 ${editingId === transaction.id ? 'bg-emerald-50/60' : ''}`}>
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white" style={{ backgroundColor: color }}>
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-slate-900">
                                  {type === 'transfer' ? t('app.transactionType.transfer') : transaction.category_name || t('app.common.uncategorized')}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                  {transaction.account_name}
                                  {transaction.transfer_account_name ? ` ${t('app.common.toAccount', { name: transaction.transfer_account_name })}` : ''}
                                  {transaction.notes ? ` · ${transaction.notes}` : ''}
                                </p>
                              </div>
                              <p className={`shrink-0 text-sm font-bold ${type === 'income' ? 'text-emerald-600' : type === 'transfer' ? 'text-teal-700' : 'text-slate-950'}`}>
                                {type === 'expense' ? '-' : type === 'income' ? '+' : ''}
                                {formatCurrency(transaction.amount)}
                              </p>
                              <div className="flex shrink-0 items-center gap-0.5">
                                {[
                                  { key: 'edit', label: t('app.common.edit'), icon: Pencil, onClick: () => fillFrom(transaction) },
                                  { key: 'copy', label: t('app.tx.duplicate'), icon: Copy, onClick: () => fillFrom(transaction, { asCopy: true }) },
                                  { key: 'delete', label: t('app.common.delete'), icon: Trash2, onClick: () => handleDelete(transaction), danger: true },
                                ].map((action) => (
                                  <button
                                    key={action.key}
                                    type="button"
                                    title={action.label}
                                    aria-label={`${action.label}: ${transaction.category_name || t(`app.transactionType.${type}`)} ${transaction.amount}`}
                                    onClick={action.onClick}
                                    className={`rounded-full p-2 text-slate-400 transition hover:bg-white ${action.danger ? 'hover:text-rose-600' : 'hover:text-emerald-700'}`}
                                  >
                                    <action.icon className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                ))}
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-500 sm:px-6">
                  <span>{t('app.tx.showingCount', { shown: Math.min(visible, transactions.length), total: transactions.length })}</span>
                  {visible < transactions.length ? (
                    <Button variant="secondary" onClick={() => setVisible((current) => current + PAGE_SIZE)}>
                      {t('app.tx.showMore')}
                    </Button>
                  ) : summary?.transfers ? (
                    <Badge tone="teal">{t('app.tx.transfersNote', { count: summary.transfers })}</Badge>
                  ) : null}
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </section>
  )
}
