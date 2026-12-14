import { CalendarClock, ChevronLeft, ChevronRight, CopyPlus, Pause, Pencil, PiggyBank, Play, Plus, Repeat, Target, Trash2, Wallet } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { BillDueBadge } from '../components/BillDueBadge'
import { MarkBillPaidDialog } from '../components/MarkBillPaidDialog'
import { Badge, Button, Card, CardHeader, EmptyState, ErrorState, LoadingBlock, Modal, Notice, PageHeader, ProgressBar, budgetTone, fieldClass } from '../components/ui'
import { useLanguage } from '../i18n/LanguageContext'
import { useCurrency } from '../lib/currency'
import {
  contributeToGoal,
  createBill,
  createBudget,
  createGoal,
  createIncomeSource,
  createRecurringTransaction,
  deleteBill,
  deleteBudget,
  deleteGoal,
  deleteIncomeSource,
  deleteRecurringTransaction,
  fetchAccounts,
  fetchBills,
  fetchBudgets,
  fetchCategories,
  fetchGoals,
  fetchIncomeSources,
  fetchRecurringTransactions,
  updateBill,
  updateBudget,
  updateGoal,
  updateIncomeSource,
  updateRecurringTransaction,
} from '../lib/finance'
import { currentMonthKey, daysUntil, localIsoDate, longMonthLabel, shiftMonth, shortDate } from '../lib/format'
import { formatMoney } from '../lib/money'

// How many times a month something happens, to turn any schedule into a monthly figure.
const PER_MONTH = { weekly: 52 / 12, biweekly: 26 / 12, monthly: 1, yearly: 1 / 12, custom: 1 }

function monthly(amount, frequency) {
  return Number(amount || 0) * (PER_MONTH[frequency] ?? 1)
}

function categoryOptions(categories, type) {
  return categories.filter((category) => !type || category.category_type === type).map((category) => ({ value: String(category.id), label: category.name }))
}

function accountOptions(accounts) {
  return accounts.filter((account) => account.is_active !== false).map((account) => ({ value: String(account.id), label: account.name }))
}

function frequencyOptions(t, values) {
  return values.map((value) => ({ value, label: t(`app.frequency.${value}`) }))
}

const API = {
  budgets: { list: fetchBudgets, create: createBudget, update: updateBudget, remove: deleteBudget },
  goals: { list: fetchGoals, create: createGoal, update: updateGoal, remove: deleteGoal },
  bills: { list: fetchBills, create: createBill, update: updateBill, remove: deleteBill },
  income: { list: fetchIncomeSources, create: createIncomeSource, update: updateIncomeSource, remove: deleteIncomeSource },
  recurring: { list: fetchRecurringTransactions, create: createRecurringTransaction, update: updateRecurringTransaction, remove: deleteRecurringTransaction },
}
const KEYS = Object.keys(API)

// Each tab is described here: which fields its form has, how to save it and how to show a saved row.
function buildSections({ t, categories, accounts, money, language, budgetMonth }) {
  return {
    budgets: {
      icon: Wallet,
      label: t('app.planning.tab.budgets'),
      hint: t('app.budgets.hint'),
      initial: () => ({ category: '', month: budgetMonth, amount: '', alert_threshold: '80' }),
      fields: [
        { name: 'category', label: t('app.common.category'), type: 'select', required: true, options: categoryOptions(categories, 'expense') },
        { name: 'month', label: t('app.budgets.month'), type: 'month', required: true },
        { name: 'amount', label: t('app.common.amount'), type: 'money', required: true },
        { name: 'alert_threshold', label: t('app.budgets.alertThreshold'), type: 'number', min: 1, max: 100 },
      ],
      toForm: (item) => ({ category: String(item.category), month: item.month.slice(0, 7), amount: item.amount, alert_threshold: String(item.alert_threshold) }),
      toPayload: (form) => ({ category: Number(form.category), month: `${form.month}-01`, amount: form.amount, alert_threshold: Number(form.alert_threshold || 80) }),
      title: (item) => item.category_name,
      color: (item) => item.category_color,
    },
    goals: {
      icon: Target,
      label: t('app.planning.tab.goals'),
      hint: t('app.plan.goalsHint'),
      initial: () => ({ name: '', target_amount: '', current_amount: '0', target_date: '', color: '#16a34a' }),
      fields: [
        { name: 'name', label: t('app.common.name'), type: 'text', required: true },
        { name: 'target_amount', label: t('app.goals.target'), type: 'money', required: true },
        { name: 'current_amount', label: t('app.goals.current'), type: 'money' },
        { name: 'target_date', label: t('app.goals.targetDate'), type: 'date' },
        { name: 'color', label: t('app.goals.color'), type: 'color' },
      ],
      toForm: (item) => ({ name: item.name, target_amount: item.target_amount, current_amount: item.current_amount, target_date: item.target_date || '', color: item.color }),
      toPayload: (form) => ({ ...form, name: form.name.trim(), current_amount: form.current_amount || '0', target_date: form.target_date || null }),
      title: (item) => item.name,
      color: (item) => item.color,
    },
    bills: {
      icon: CalendarClock,
      label: t('app.planning.tab.bills'),
      hint: t('app.plan.billsHint'),
      initial: () => ({ title: '', amount: '', due_date: localIsoDate(), frequency: 'monthly', reminder_days_before: '3', account: '', category: '' }),
      fields: [
        { name: 'title', label: t('app.bills.title'), type: 'text', required: true },
        { name: 'amount', label: t('app.common.amount'), type: 'money', required: true },
        { name: 'due_date', label: t('app.bills.dueDate'), type: 'date', required: true },
        { name: 'frequency', label: t('app.common.frequency'), type: 'select', required: true, options: frequencyOptions(t, ['weekly', 'monthly', 'yearly']) },
        { name: 'reminder_days_before', label: t('app.bills.remindDays'), type: 'number', min: 0, max: 30 },
        { name: 'account', label: t('app.plan.payFrom'), type: 'select', options: accountOptions(accounts) },
        { name: 'category', label: t('app.common.category'), type: 'select', options: categoryOptions(categories, 'expense') },
      ],
      toForm: (item) => ({
        title: item.title,
        amount: item.amount,
        due_date: item.due_date,
        frequency: item.frequency,
        reminder_days_before: String(item.reminder_days_before),
        account: item.account ? String(item.account) : '',
        category: item.category ? String(item.category) : '',
      }),
      toPayload: (form) => ({
        ...form,
        title: form.title.trim(),
        reminder_days_before: Number(form.reminder_days_before || 0),
        account: form.account ? Number(form.account) : null,
        category: form.category ? Number(form.category) : null,
      }),
      title: (item) => item.title,
    },
    income: {
      icon: PiggyBank,
      label: t('app.planning.tab.income'),
      hint: t('app.plan.incomeHint'),
      initial: () => ({ name: '', amount: '', frequency: 'monthly', next_payment_date: '', account: '', is_active: true }),
      fields: [
        { name: 'name', label: t('app.common.name'), type: 'text', required: true },
        { name: 'amount', label: t('app.common.amount'), type: 'money', required: true },
        { name: 'frequency', label: t('app.common.frequency'), type: 'select', required: true, options: frequencyOptions(t, ['weekly', 'biweekly', 'monthly', 'custom']) },
        { name: 'next_payment_date', label: t('app.income.nextPayment'), type: 'date' },
        { name: 'account', label: t('app.common.account'), type: 'select', options: accountOptions(accounts) },
        { name: 'is_active', label: t('app.common.active'), type: 'checkbox' },
      ],
      toForm: (item) => ({
        name: item.name,
        amount: item.amount,
        frequency: item.frequency,
        next_payment_date: item.next_payment_date || '',
        account: item.account ? String(item.account) : '',
        is_active: item.is_active,
      }),
      toPayload: (form) => ({ ...form, name: form.name.trim(), next_payment_date: form.next_payment_date || null, account: form.account ? Number(form.account) : null }),
      title: (item) => item.name,
      describe: (item) =>
        [
          `${money(item.amount)} · ${t(`app.frequency.${item.frequency}`)}`,
          item.next_payment_date ? `${t('app.income.nextPayment')}: ${shortDate(item.next_payment_date, language)}` : '',
          item.account_name || '',
        ]
          .filter(Boolean)
          .join(' · '),
      perMonth: (item) => monthly(item.amount, item.frequency),
      pausable: true,
    },
    recurring: {
      icon: Repeat,
      label: t('app.planning.tab.recurring'),
      hint: t('app.recurring.hint'),
      initial: () => ({
        title: '',
        amount: '',
        transaction_type: 'expense',
        frequency: 'monthly',
        start_date: localIsoDate(),
        account: accountOptions(accounts)[0]?.value || '',
        category: '',
        notes: '',
        is_active: true,
      }),
      fields: [
        { name: 'title', label: t('app.recurring.title'), type: 'text', required: true },
        { name: 'amount', label: t('app.common.amount'), type: 'money', required: true },
        {
          name: 'transaction_type',
          label: t('app.common.type'),
          type: 'select',
          required: true,
          options: [
            { value: 'expense', label: t('app.transactionType.expense') },
            { value: 'income', label: t('app.transactionType.income') },
          ],
        },
        { name: 'frequency', label: t('app.common.frequency'), type: 'select', required: true, options: frequencyOptions(t, ['weekly', 'monthly']) },
        { name: 'start_date', label: t('app.recurring.startDate'), type: 'date', required: true, createOnly: true },
        { name: 'account', label: t('app.common.account'), type: 'select', required: true, options: accountOptions(accounts) },
        { name: 'category', label: t('app.common.category'), type: 'select', options: (form) => categoryOptions(categories, form.transaction_type) },
        { name: 'notes', label: t('app.common.notes'), type: 'text' },
        { name: 'is_active', label: t('app.common.active'), type: 'checkbox' },
      ],
      toForm: (item) => ({
        title: item.title,
        amount: item.amount,
        transaction_type: item.transaction_type,
        frequency: item.frequency,
        start_date: item.start_date,
        account: String(item.account),
        category: item.category ? String(item.category) : '',
        notes: item.notes || '',
        is_active: item.is_active,
      }),
      toPayload: (form, isEditing) => {
        const payload = { ...form, title: form.title.trim(), account: Number(form.account), category: form.category ? Number(form.category) : null }
        if (isEditing) {
          delete payload.start_date
        }
        return payload
      },
      // A category of the other type is cleared when the type changes.
      onChange: (form, name, value) => (name === 'transaction_type' ? { ...form, transaction_type: value, category: '' } : { ...form, [name]: value }),
      title: (item) => item.title,
      describe: (item) =>
        [
          `${money(item.amount)} · ${t(`app.transactionType.${item.transaction_type}`)} · ${t(`app.frequency.${item.frequency}`)}`,
          item.is_active && item.next_run_date ? t('app.recurring.nextRun', { date: shortDate(item.next_run_date, language) }) : '',
          [item.account_name, item.category_name].filter(Boolean).join(', '),
        ]
          .filter(Boolean)
          .join(' · '),
      perMonth: (item) => monthly(item.amount, item.frequency) * (item.transaction_type === 'income' ? 1 : -1),
      pausable: true,
    },
  }
}

function Field({ field, value, form, onChange }) {
  const options = typeof field.options === 'function' ? field.options(form) : field.options

  if (field.type === 'checkbox') {
    return (
      <label className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 sm:col-span-2">
        <span className="text-sm font-semibold text-slate-800">{field.label}</span>
        <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} />
      </label>
    )
  }

  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-semibold text-slate-800">{field.label}</span>
      {field.type === 'select' ? (
        <select value={value} onChange={(event) => onChange(event.target.value)} required={field.required} className={fieldClass}>
          {field.required ? (
            <option value="" disabled>
              -
            </option>
          ) : (
            <option value="">-</option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={field.type === 'money' ? 'number' : field.type}
          inputMode={field.type === 'money' ? 'decimal' : undefined}
          step={field.type === 'money' ? '0.01' : undefined}
          min={field.type === 'money' ? '0' : field.min}
          max={field.max}
          maxLength={field.type === 'text' ? 120 : undefined}
          value={value}
          required={field.required}
          onChange={(event) => onChange(event.target.value)}
          className={field.type === 'color' ? 'h-11 w-full rounded-2xl border border-slate-200 bg-white px-2 py-1.5' : fieldClass}
        />
      )}
    </label>
  )
}

function IconButton({ label, icon, onClick, danger = false }) {
  const Icon = icon
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`rounded-full p-2 text-slate-400 transition hover:bg-slate-100 ${danger ? 'hover:text-rose-600' : 'hover:text-emerald-700'}`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  )
}

function GoalMoneyDialog({ authToken, goal, onClose, onDone }) {
  const { t } = useLanguage()
  const currency = useCurrency()
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState('add')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (!(Number(amount) > 0)) {
      setError(t('app.tx.amountRequired'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const updated = await contributeToGoal(authToken, goal.id, mode === 'add' ? amount : `-${amount}`)
      onDone(updated, mode)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={t('app.plan.goalMoneyTitle', { name: goal.name })} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-500">
          {t('app.plan.goalSavedSoFar', { saved: formatMoney(goal.current_amount, currency), target: formatMoney(goal.target_amount, currency) })}
        </p>
        <div className="flex gap-2">
          {['add', 'remove'].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${mode === value ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-white text-slate-500 ring-slate-200'}`}
            >
              {value === 'add' ? t('app.plan.goalAdd') : t('app.plan.goalWithdraw')}
            </button>
          ))}
        </div>
        <label className="block space-y-1.5">
          <span className="block text-sm font-semibold text-slate-800">{`${t('app.common.amount')} (${currency})`}</span>
          <input type="number" inputMode="decimal" min="0.01" step="0.01" autoFocus value={amount} onChange={(event) => setAmount(event.target.value)} className={`${fieldClass} text-lg font-bold`} />
        </label>
        <p className="text-xs text-slate-500">{t('app.plan.goalMoneyHint')}</p>
        {error ? <Notice status={{ type: 'error', text: error }} /> : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {t('app.common.cancel')}
          </Button>
          <Button type="submit" busy={busy}>
            {t('app.common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function Overview({ data, money }) {
  const { t } = useLanguage()
  const month = currentMonthKey()
  const monthBudgets = data.budgets.filter((budget) => budget.month.slice(0, 7) === month)
  const budgetTotal = monthBudgets.reduce((sum, budget) => sum + Number(budget.amount), 0)
  const budgetSpent = monthBudgets.reduce((sum, budget) => sum + Number(budget.spent || 0), 0)
  const saved = data.goals.reduce((sum, goal) => sum + Number(goal.current_amount), 0)
  const target = data.goals.reduce((sum, goal) => sum + Number(goal.target_amount), 0)
  const dueSoon = data.bills.filter((bill) => bill.is_active !== false && !bill.is_paid && daysUntil(bill.due_date) !== null && daysUntil(bill.due_date) <= 7)
  const dueSoonTotal = dueSoon.reduce((sum, bill) => sum + Number(bill.amount), 0)
  const incomePerMonth = data.income.filter((item) => item.is_active).reduce((sum, item) => sum + monthly(item.amount, item.frequency), 0)
  const recurringOut = data.recurring
    .filter((item) => item.is_active && item.transaction_type === 'expense')
    .reduce((sum, item) => sum + monthly(item.amount, item.frequency), 0)
  const billsPerMonth = data.bills.filter((bill) => bill.is_active !== false).reduce((sum, bill) => sum + monthly(bill.amount, bill.frequency), 0)
  const freeAfterFixed = incomePerMonth - recurringOut - billsPerMonth

  const cards = [
    {
      key: 'budget',
      label: t('app.plan.ovBudget'),
      value: budgetTotal ? `${Math.round((budgetSpent / budgetTotal) * 100)}%` : '—',
      hint: budgetTotal ? t('app.budgets.spentOf', { spent: money(budgetSpent), amount: money(budgetTotal) }) : t('app.dash.noBudgets'),
      progress: budgetTotal ? (budgetSpent / budgetTotal) * 100 : null,
    },
    {
      key: 'goals',
      label: t('app.plan.ovSaved'),
      value: money(saved),
      hint: target ? t('app.plan.ovOfTarget', { target: money(target) }) : t('app.dash.noGoals'),
      progress: target ? (saved / target) * 100 : null,
    },
    {
      key: 'bills',
      label: t('app.plan.ovBillsSoon'),
      value: String(dueSoon.length),
      hint: dueSoon.length ? t('app.plan.ovBillsTotal', { amount: money(dueSoonTotal) }) : t('app.dash.noBills'),
    },
    {
      key: 'free',
      label: t('app.plan.ovFree'),
      value: incomePerMonth ? money(freeAfterFixed) : '—',
      hint: incomePerMonth ? t('app.plan.ovFreeHint', { income: money(incomePerMonth) }) : t('app.plan.ovNoIncome'),
      negative: incomePerMonth && freeAfterFixed < 0,
    },
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.key} className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{card.label}</p>
          <p className={`mt-1 truncate text-xl font-bold ${card.negative ? 'text-rose-600' : 'text-slate-950'}`}>{card.value}</p>
          {card.progress !== undefined && card.progress !== null ? (
            <div className="mt-2">
              <ProgressBar value={card.progress} tone={card.key === 'budget' ? budgetTone(card.progress) : undefined} height="h-1.5" />
            </div>
          ) : null}
          <p className="mt-1.5 text-xs text-slate-500">{card.hint}</p>
        </Card>
      ))}
    </div>
  )
}

export function PlanningPage({ authToken }) {
  const { t, language } = useLanguage()
  const currency = useCurrency()
  const money = useCallback((value) => formatMoney(value, currency, { maximumFractionDigits: 0 }), [currency])
  const [searchParams, setSearchParams] = useSearchParams()
  const activeKey = KEYS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'budgets'
  const [categories, setCategories] = useState([])
  const [accounts, setAccounts] = useState([])
  const [data, setData] = useState({ budgets: [], goals: [], bills: [], income: [], recurring: [] })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState(null)
  const [formError, setFormError] = useState('')
  const [budgetMonth, setBudgetMonth] = useState(currentMonthKey())
  // The form belongs to one tab; when the tab changes (also by the browser's back button) it starts fresh.
  const [formState, setFormState] = useState({ key: null, values: {}, editingId: null })
  const [saving, setSaving] = useState(false)
  const [payingBill, setPayingBill] = useState(null)
  const [goalForMoney, setGoalForMoney] = useState(null)
  const [copying, setCopying] = useState(false)
  const formRef = useRef(null)

  const sections = useMemo(() => buildSections({ t, categories, accounts, money, language, budgetMonth }), [t, categories, accounts, money, language, budgetMonth])
  const section = sections[activeKey]

  const loadAll = useCallback(async () => {
    setLoadError('')
    try {
      const [categoryData, accountData, ...lists] = await Promise.all([fetchCategories(authToken), fetchAccounts(authToken), ...KEYS.map((key) => API[key].list(authToken))])
      setCategories(categoryData)
      setAccounts(accountData)
      setData(Object.fromEntries(KEYS.map((key, index) => [key, Array.isArray(lists[index]) ? lists[index] : lists[index]?.results || []])))
    } catch (requestError) {
      setLoadError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [authToken])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const reload = useCallback(
    async (key) => {
      const rows = await API[key].list(authToken)
      setData((current) => ({ ...current, [key]: Array.isArray(rows) ? rows : rows?.results || [] }))
    },
    [authToken],
  )

  function openTab(key) {
    setSearchParams(key === 'budgets' ? {} : { tab: key }, { replace: true })
    setFormState({ key, values: sections[key].initial(), editingId: null })
    setFormError('')
  }

  // The form starts empty for each tab; this fills it the first time a tab is shown.
  const ownForm = formState.key === activeKey
  const currentForm = ownForm ? formState.values : section.initial()
  const editingId = ownForm ? formState.editingId : null

  function setForm(values) {
    setFormState({ key: activeKey, values, editingId })
  }

  function changeField(name, value) {
    setForm(section.onChange ? section.onChange(currentForm, name, value) : { ...currentForm, [name]: value })
  }

  function resetForm() {
    setFormState({ key: activeKey, values: section.initial(), editingId: null })
    setFormError('')
  }

  function startEdit(item) {
    setFormState({ key: activeKey, values: { ...section.initial(), ...section.toForm(item) }, editingId: item.id })
    setFormError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setNotice(null)
    setSaving(true)
    try {
      const payload = section.toPayload(currentForm, Boolean(editingId))
      if (editingId) {
        await API[activeKey].update(authToken, editingId, payload)
      } else {
        await API[activeKey].create(authToken, payload)
      }
      setFormState({ key: activeKey, values: activeKey === 'budgets' ? { ...section.initial(), month: currentForm.month } : section.initial(), editingId: null })
      if (activeKey === 'budgets') {
        setBudgetMonth(currentForm.month)
      }
      setNotice({ type: 'success', text: t('app.planning.saved') })
      await reload(activeKey)
    } catch (requestError) {
      setFormError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(t('app.common.confirmDelete', { name: section.title(item) }))) {
      return
    }
    setNotice(null)
    try {
      await API[activeKey].remove(authToken, item.id)
      if (editingId === item.id) {
        resetForm()
      }
      setNotice({ type: 'success', text: t('app.planning.deleted') })
      await reload(activeKey)
    } catch (requestError) {
      setNotice({ type: 'error', text: requestError.message })
    }
  }

  async function togglePause(item) {
    setNotice(null)
    try {
      await API[activeKey].update(authToken, item.id, { is_active: !item.is_active })
      setNotice({ type: 'success', text: item.is_active ? t('app.plan.paused', { name: section.title(item) }) : t('app.plan.resumed', { name: section.title(item) }) })
      await reload(activeKey)
    } catch (requestError) {
      setNotice({ type: 'error', text: requestError.message })
    }
  }

  function goMonth(step) {
    const next = shiftMonth(budgetMonth, step)
    setBudgetMonth(next)
    if (!editingId && activeKey === 'budgets') {
      setForm({ ...currentForm, month: next })
    }
  }

  const monthBudgets = data.budgets.filter((budget) => budget.month.slice(0, 7) === budgetMonth)
  const previousBudgets = data.budgets.filter((budget) => budget.month.slice(0, 7) === shiftMonth(budgetMonth, -1))

  async function copyPreviousBudgets() {
    setCopying(true)
    setNotice(null)
    const taken = new Set(monthBudgets.map((budget) => budget.category))
    const toCopy = previousBudgets.filter((budget) => !taken.has(budget.category))
    try {
      for (const budget of toCopy) {
        await createBudget(authToken, { category: budget.category, month: `${budgetMonth}-01`, amount: budget.amount, alert_threshold: budget.alert_threshold })
      }
      setNotice({ type: 'success', text: t('app.plan.copiedBudgets', { count: toCopy.length }) })
    } catch (requestError) {
      setNotice({ type: 'error', text: requestError.message })
    } finally {
      setCopying(false)
      await reload('budgets')
    }
  }

  const visibleItems = useMemo(() => {
    if (activeKey === 'budgets') {
      return [...monthBudgets].sort((a, b) => Number(b.spent || 0) / Number(b.amount || 1) - Number(a.spent || 0) / Number(a.amount || 1))
    }
    if (activeKey === 'bills') {
      return [...data.bills].sort((a, b) => (a.is_active === b.is_active ? a.due_date.localeCompare(b.due_date) : a.is_active ? -1 : 1))
    }
    return data[activeKey]
  }, [activeKey, data, monthBudgets])

  function renderDetails(item) {
    if (activeKey === 'budgets') {
      const spent = Number(item.spent || 0)
      const amount = Number(item.amount || 0)
      const percent = amount ? (spent / amount) * 100 : 0
      const tone = budgetTone(percent, Number(item.alert_threshold || 80))
      const left = amount - spent
      return (
        <>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <Badge tone={tone}>{tone === 'rose' ? t('app.plan.budgetOver') : tone === 'amber' ? t('app.plan.budgetNear') : t('app.plan.budgetOk')}</Badge>
            <span>{t('app.budgets.spentOf', { spent: money(spent), amount: money(amount) })}</span>
          </div>
          <div className="mt-3">
            <ProgressBar value={percent} tone={tone} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">{left >= 0 ? t('app.dash.limitLeft', { amount: money(left) }) : t('app.dash.limitOver', { amount: money(-left) })}</p>
        </>
      )
    }
    if (activeKey === 'goals') {
      const current = Number(item.current_amount || 0)
      const target = Number(item.target_amount || 0)
      const remaining = Math.max(target - current, 0)
      const days = daysUntil(item.target_date)
      const monthsLeft = days !== null && days > 0 ? Math.max(days / 30.44, 1) : null
      let pace = ''
      if (remaining === 0) {
        pace = t('app.plan.goalReached')
      } else if (days !== null && days <= 0) {
        pace = t('app.plan.goalPastDate', { amount: money(remaining) })
      } else if (monthsLeft) {
        pace = t('app.plan.goalPace', { amount: money(remaining / monthsLeft), days })
      } else {
        pace = t('app.plan.goalRemaining', { amount: money(remaining) })
      }
      return (
        <>
          <p className="mt-1 text-sm text-slate-500">
            {money(current)} / {money(target)}
            {item.target_date ? ` · ${t('app.goals.targetDate')}: ${shortDate(item.target_date, language)}` : ''}
          </p>
          <div className="mt-3">
            <ProgressBar value={item.progress_percentage} color={item.color || undefined} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">{pace}</p>
        </>
      )
    }
    if (activeKey === 'bills') {
      return (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          {item.is_active === false ? <Badge tone="slate">{t('app.common.paused')}</Badge> : <BillDueBadge dueDate={item.due_date} />}
          <span>{money(item.amount)}</span>
          <span>· {t('app.bills.due', { date: shortDate(item.due_date, language) })}</span>
          <span>· {t(`app.frequency.${item.frequency}`)}</span>
          {item.account_name ? <span>· {item.account_name}</span> : null}
          {item.category_name ? <span>· {item.category_name}</span> : null}
        </div>
      )
    }
    const perMonth = section.perMonth(item)
    return (
      <>
        <p className="mt-1 text-sm text-slate-500">{section.describe(item)}</p>
        <p className="mt-1 text-xs text-slate-500">
          {item.is_active ? (
            <>
              {t('app.plan.perMonth')}: <span className={`font-semibold ${perMonth < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{money(Math.abs(perMonth))}</span>
            </>
          ) : (
            <Badge tone="slate">{t('app.common.paused')}</Badge>
          )}
        </p>
      </>
    )
  }

  const tabCount = (key) => (key === 'budgets' ? data.budgets.filter((budget) => budget.month.slice(0, 7) === currentMonthKey()).length : data[key].length)

  return (
    <section className="space-y-6 p-1 sm:p-2">
      <PageHeader eyebrow={t('app.planning.eyebrow')} title={t('app.planning.title')} description={t('app.planning.intro')} />

      {loading ? (
        <Card>
          <LoadingBlock rows={3} />
        </Card>
      ) : loadError ? (
        <Card>
          <ErrorState
            message={loadError}
            onRetry={() => {
              setLoading(true)
              loadAll()
            }}
          />
        </Card>
      ) : (
        <>
          <Overview data={data} money={money} />

          <div role="tablist" aria-label={t('app.planning.eyebrow')} className="flex flex-wrap gap-2">
            {KEYS.map((key) => {
              const Icon = sections[key].icon
              const isActive = key === activeKey
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => openTab(key)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] text-white shadow-[0_10px_24px_rgba(16,185,129,0.22)]' : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:bg-emerald-50'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {sections[key].label}
                  <span className={`rounded-full px-1.5 text-xs ${isActive ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}>{tabCount(key)}</span>
                </button>
              )
            })}
          </div>

          <Notice status={notice} onClose={() => setNotice(null)} />

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div ref={formRef} className="scroll-mt-24 xl:sticky xl:top-24">
              <Card>
                <CardHeader title={`${editingId ? t('app.planning.update') : t('app.planning.add')}: ${section.label}`} subtitle={section.hint} icon={editingId ? Pencil : Plus} />
                <form onSubmit={handleSubmit} className="p-5 sm:p-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {section.fields
                      .filter((field) => !(field.createOnly && editingId))
                      .map((field) => (
                        <Field key={field.name} field={field} form={currentForm} value={currentForm[field.name] ?? ''} onChange={(value) => changeField(field.name, value)} />
                      ))}
                  </div>
                  {formError ? (
                    <div className="mt-4">
                      <Notice status={{ type: 'error', text: formError }} />
                    </div>
                  ) : null}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button type="submit" busy={saving}>
                      {editingId ? t('app.planning.update') : t('app.planning.add')}
                    </Button>
                    {editingId ? (
                      <Button variant="secondary" onClick={resetForm}>
                        {t('app.common.cancel')}
                      </Button>
                    ) : null}
                  </div>
                </form>
              </Card>
            </div>

            <Card>
              {activeKey === 'budgets' ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 sm:px-6">
                  <div className="flex items-center gap-1">
                    <IconButton label={t('app.plan.prevMonth')} icon={ChevronLeft} onClick={() => goMonth(-1)} />
                    <span className="min-w-36 text-center text-sm font-bold capitalize text-slate-900">{longMonthLabel(budgetMonth, language)}</span>
                    <IconButton label={t('app.plan.nextMonth')} icon={ChevronRight} onClick={() => goMonth(1)} />
                  </div>
                  {previousBudgets.length && previousBudgets.some((budget) => !monthBudgets.some((own) => own.category === budget.category)) ? (
                    <Button variant="secondary" icon={CopyPlus} busy={copying} onClick={copyPreviousBudgets} className="px-3 py-1.5 text-xs">
                      {t('app.plan.copyBudgets')}
                    </Button>
                  ) : null}
                </div>
              ) : null}

              {visibleItems.length ? (
                <ul className="divide-y divide-slate-100">
                  {visibleItems.map((item) => {
                    const color = section.color ? section.color(item) : null
                    const paused = item.is_active === false
                    return (
                      <li key={item.id} className={`px-5 py-4 sm:px-6 ${editingId === item.id ? 'bg-emerald-50/50' : ''} ${paused ? 'opacity-70' : ''}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                              {color ? <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} /> : null}
                              <span className="truncate">{section.title(item)}</span>
                            </p>
                            {renderDetails(item)}
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                            {activeKey === 'goals' ? (
                              <Button variant="secondary" icon={PiggyBank} className="px-3 py-1.5 text-xs" onClick={() => setGoalForMoney(item)}>
                                {t('app.plan.goalMoney')}
                              </Button>
                            ) : null}
                            {activeKey === 'bills' && !paused ? (
                              <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => setPayingBill(item)}>
                                {t('app.bills.markPaid')}
                              </Button>
                            ) : null}
                            {section.pausable ? (
                              <IconButton label={item.is_active ? t('app.plan.pause') : t('app.plan.resume')} icon={item.is_active ? Pause : Play} onClick={() => togglePause(item)} />
                            ) : null}
                            <IconButton label={t('app.common.edit')} icon={Pencil} onClick={() => startEdit(item)} />
                            <IconButton label={t('app.common.delete')} icon={Trash2} danger onClick={() => handleDelete(item)} />
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <EmptyState
                  title={activeKey === 'budgets' ? t('app.plan.noBudgetsMonth', { month: longMonthLabel(budgetMonth, language) }) : t('app.planning.empty')}
                  description={t(`app.plan.empty.${activeKey}`)}
                  icon={section.icon}
                />
              )}
            </Card>
          </div>
        </>
      )}

      {payingBill ? (
        <MarkBillPaidDialog
          authToken={authToken}
          bill={payingBill}
          onClose={() => setPayingBill(null)}
          onDone={(_, recorded) => {
            setPayingBill(null)
            setNotice({ type: 'success', text: recorded ? t('app.billPay.doneRecorded') : t('app.bills.paidMoved') })
            reload('bills')
          }}
        />
      ) : null}

      {goalForMoney ? (
        <GoalMoneyDialog
          authToken={authToken}
          goal={goalForMoney}
          onClose={() => setGoalForMoney(null)}
          onDone={(updated, mode) => {
            setGoalForMoney(null)
            setNotice({ type: 'success', text: mode === 'add' ? t('app.plan.goalAdded', { name: updated.name }) : t('app.plan.goalWithdrawn', { name: updated.name }) })
            reload('goals')
          }}
        />
      ) : null}
    </section>
  )
}
