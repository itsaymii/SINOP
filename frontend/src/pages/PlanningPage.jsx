import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarClock, HandCoins, PiggyBank, Repeat, Target, Users, Wallet } from 'lucide-react'

import { useLanguage } from '../i18n/LanguageContext'
import {
  addDebtPayment,
  createDebt,
  createPaluwagan,
  deleteDebt,
  deletePaluwagan,
  fetchDebts,
  fetchPaluwagans,
  togglePaluwaganPaid,
  updateDebt,
  updatePaluwagan,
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
  markBillPaid,
  updateBill,
  updateBudget,
  updateGoal,
  updateIncomeSource,
  updateRecurringTransaction,
} from '../lib/finance'
import { cleanAmount, errorText, todayIso } from '../lib/forms'
import { formatMoney } from '../lib/money'
import { useCurrency } from '../lib/currency'

const inputClass =
  'w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-300'

function formatDate(value, language) {
  if (!value) {
    return ''
  }
  return new Date(`${value}T00:00:00`).toLocaleDateString(language === 'tl' ? 'fil-PH' : 'en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function categoryOptions(categories, type) {
  return categories
    .filter((category) => !type || category.category_type === type)
    .map((category) => ({ value: String(category.id), label: category.name }))
}

function accountOptions(accounts) {
  return accounts
    .filter((account) => account.is_active !== false)
    .map((account) => ({ value: String(account.id), label: account.name }))
}

function frequencyOptions(t, values) {
  return values.map((value) => ({ value, label: t(`app.frequency.${value}`) }))
}

// Each tab is described here: which fields its form has, how to save it and how to show a saved row.
function buildSections({ t, categories, accounts, currency, language }) {
  const money = (value) => formatMoney(value, currency)

  return [
    {
      key: 'budgets',
      icon: Wallet,
      label: t('app.planning.tab.budgets'),
      hint: t('app.budgets.hint'),
      api: { list: fetchBudgets, create: createBudget, update: updateBudget, remove: deleteBudget },
      initial: () => ({ category: '', month: todayIso().slice(0, 7), amount: '', alert_threshold: '80' }),
      fields: [
        { name: 'category', label: t('app.common.category'), type: 'select', required: true, options: categoryOptions(categories, 'expense') },
        { name: 'month', label: t('app.budgets.month'), type: 'month', required: true },
        { name: 'amount', label: t('app.common.amount'), type: 'money', required: true },
        { name: 'alert_threshold', label: t('app.budgets.alertThreshold'), type: 'number', min: 1, max: 100 },
      ],
      toForm: (item) => ({
        category: String(item.category),
        month: item.month.slice(0, 7),
        amount: item.amount,
        alert_threshold: String(item.alert_threshold),
      }),
      toPayload: (form) => ({
        category: Number(form.category),
        month: `${form.month}-01`,
        amount: form.amount,
        alert_threshold: Number(form.alert_threshold || 80),
      }),
      title: (item) => `${item.category_name} · ${formatDate(item.month, language).replace(/\s\d+,/, '')}`,
      describe: (item) => t('app.budgets.spentOf', { spent: money(item.spent), amount: money(item.amount) }),
      progress: (item) => (Number(item.amount) ? (Number(item.spent) / Number(item.amount)) * 100 : 0),
      color: (item) => item.category_color,
    },
    {
      key: 'goals',
      icon: Target,
      label: t('app.planning.tab.goals'),
      api: { list: fetchGoals, create: createGoal, update: updateGoal, remove: deleteGoal },
      initial: () => ({ name: '', target_amount: '', current_amount: '0', target_date: '', color: '#14b8a6' }),
      fields: [
        { name: 'name', label: t('app.common.name'), type: 'text', required: true },
        { name: 'target_amount', label: t('app.goals.target'), type: 'money', required: true },
        { name: 'current_amount', label: t('app.goals.current'), type: 'money' },
        { name: 'target_date', label: t('app.goals.targetDate'), type: 'date' },
        { name: 'color', label: t('app.goals.color'), type: 'color' },
      ],
      toForm: (item) => ({
        name: item.name,
        target_amount: item.target_amount,
        current_amount: item.current_amount,
        target_date: item.target_date || '',
        color: item.color,
      }),
      toPayload: (form) => ({
        ...form,
        current_amount: form.current_amount || '0',
        target_date: form.target_date || null,
      }),
      title: (item) => item.name,
      describe: (item) =>
        `${money(item.current_amount)} / ${money(item.target_amount)} · ${t('app.goals.progress', { percent: Math.round(item.progress_percentage) })}`,
      progress: (item) => Number(item.progress_percentage),
      color: (item) => item.color,
    },
    {
      key: 'bills',
      icon: CalendarClock,
      label: t('app.planning.tab.bills'),
      api: { list: fetchBills, create: createBill, update: updateBill, remove: deleteBill },
      initial: () => ({
        title: '',
        amount: '',
        due_date: todayIso(),
        frequency: 'monthly',
        reminder_days_before: '3',
        account: '',
        category: '',
      }),
      fields: [
        { name: 'title', label: t('app.bills.title'), type: 'text', required: true },
        { name: 'amount', label: t('app.common.amount'), type: 'money', required: true },
        { name: 'due_date', label: t('app.bills.dueDate'), type: 'date', required: true },
        { name: 'frequency', label: t('app.common.frequency'), type: 'select', required: true, options: frequencyOptions(t, ['weekly', 'monthly', 'yearly']) },
        { name: 'reminder_days_before', label: t('app.bills.remindDays'), type: 'number', min: 0, max: 30 },
        { name: 'account', label: t('app.common.account'), type: 'select', options: accountOptions(accounts) },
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
        reminder_days_before: Number(form.reminder_days_before || 0),
        account: form.account ? Number(form.account) : null,
        category: form.category ? Number(form.category) : null,
      }),
      title: (item) => item.title,
      describe: (item) =>
        `${money(item.amount)} · ${t('app.bills.due', { date: formatDate(item.due_date, language) })} · ${t(`app.frequency.${item.frequency}`)}`,
      extraAction: { label: t('app.bills.markPaid'), run: markBillPaid, done: t('app.bills.paidMoved') },
    },
    {
      key: 'income',
      icon: PiggyBank,
      label: t('app.planning.tab.income'),
      api: { list: fetchIncomeSources, create: createIncomeSource, update: updateIncomeSource, remove: deleteIncomeSource },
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
      toPayload: (form) => ({
        ...form,
        next_payment_date: form.next_payment_date || null,
        account: form.account ? Number(form.account) : null,
      }),
      title: (item) => item.name,
      describe: (item) =>
        [
          money(item.amount),
          t(`app.frequency.${item.frequency}`),
          item.next_payment_date ? `${t('app.income.nextPayment')}: ${formatDate(item.next_payment_date, language)}` : '',
          item.is_active ? '' : t('app.common.paused'),
        ]
          .filter(Boolean)
          .join(' · '),
    },
    {
      key: 'recurring',
      icon: Repeat,
      label: t('app.planning.tab.recurring'),
      hint: t('app.recurring.hint'),
      api: {
        list: fetchRecurringTransactions,
        create: createRecurringTransaction,
        update: updateRecurringTransaction,
        remove: deleteRecurringTransaction,
      },
      initial: () => ({
        title: '',
        amount: '',
        transaction_type: 'expense',
        frequency: 'monthly',
        start_date: todayIso(),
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
        {
          name: 'category',
          label: t('app.common.category'),
          type: 'select',
          options: (form) => categoryOptions(categories, form.transaction_type),
        },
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
        const payload = {
          ...form,
          account: Number(form.account),
          category: form.category ? Number(form.category) : null,
        }
        if (isEditing) {
          delete payload.start_date
        }
        return payload
      },
      title: (item) => item.title,
      describe: (item) =>
        [
          money(item.amount),
          t(`app.transactionType.${item.transaction_type}`),
          t(`app.frequency.${item.frequency}`),
          item.is_active ? t('app.recurring.nextRun', { date: formatDate(item.next_run_date, language) }) : t('app.common.paused'),
        ].join(' · '),
    },
    {
      key: 'debts',
      icon: HandCoins,
      label: t('fx.debts.tab'),
      hint: t('fx.debts.hint'),
      api: { list: fetchDebts, create: createDebt, update: updateDebt, remove: deleteDebt },
      initial: () => ({ person_name: '', direction: 'owed_to_me', amount: '', paid_amount: '0', due_date: '', notes: '' }),
      fields: [
        { name: 'person_name', label: t('fx.debts.person'), type: 'text', required: true },
        {
          name: 'direction',
          label: t('fx.debts.direction'),
          type: 'select',
          required: true,
          options: [
            { value: 'owed_to_me', label: t('fx.debts.owed_to_me') },
            { value: 'i_owe', label: t('fx.debts.i_owe') },
          ],
        },
        { name: 'amount', label: t('fx.debts.total'), type: 'money', required: true },
        { name: 'paid_amount', label: t('fx.debts.paid'), type: 'money' },
        { name: 'due_date', label: t('fx.debts.due'), type: 'date' },
        { name: 'notes', label: t('app.common.notes'), type: 'text' },
      ],
      toForm: (item) => ({
        person_name: item.person_name,
        direction: item.direction,
        amount: item.amount,
        paid_amount: item.paid_amount,
        due_date: item.due_date || '',
        notes: item.notes || '',
      }),
      toPayload: (form) => ({ ...form, paid_amount: form.paid_amount || '0', due_date: form.due_date || null }),
      title: (item) => `${item.person_name} · ${t(`fx.debts.${item.direction}`)}`,
      describe: (item) =>
        [
          item.is_settled ? t('fx.debts.settled') : t('fx.debts.remaining', { amount: money(item.remaining) }),
          t('fx.debts.ofTotal', { paid: money(item.paid_amount), total: money(item.amount) }),
          item.due_date ? t('app.bills.due', { date: formatDate(item.due_date, language) }) : '',
          item.notes,
        ]
          .filter(Boolean)
          .join(' · '),
      progress: (item) => (Number(item.amount) ? (Number(item.paid_amount) / Number(item.amount)) * 100 : 0),
      color: (item) => (item.direction === 'owed_to_me' ? '#16a34a' : '#e11d48'),
      extraAction: {
        label: t('fx.debts.addPayment'),
        ask: t('fx.debts.askPayment'),
        show: (item) => !item.is_settled,
        run: (token, id, value) => addDebtPayment(token, id, cleanAmount(value)),
        done: t('fx.debts.paymentSaved'),
      },
      summary: (items) => {
        const open = items.filter((item) => !item.is_settled)
        const total = (direction) => open.filter((item) => item.direction === direction).reduce((sum, item) => sum + Number(item.remaining), 0)
        return [
          { label: t('fx.debts.totalOwedToMe'), value: money(total('owed_to_me')), tone: 'text-emerald-700' },
          { label: t('fx.debts.totalIOwe'), value: money(total('i_owe')), tone: 'text-rose-600' },
        ]
      },
    },
    {
      key: 'paluwagan',
      icon: Users,
      label: t('fx.paluwagan.tab'),
      hint: t('fx.paluwagan.hint'),
      api: { list: fetchPaluwagans, create: createPaluwagan, update: updatePaluwagan, remove: deletePaluwagan },
      initial: () => ({ name: '', contribution_amount: '', frequency: 'monthly', start_date: todayIso(), members: '', my_position: '' }),
      fields: [
        { name: 'name', label: t('fx.paluwagan.name'), type: 'text', required: true },
        { name: 'contribution_amount', label: t('fx.paluwagan.contribution'), type: 'money', required: true },
        {
          name: 'frequency',
          label: t('app.common.frequency'),
          type: 'select',
          required: true,
          options: ['weekly', 'semi_monthly', 'monthly'].map((value) => ({ value, label: t(`fx.frequency.${value}`) })),
        },
        { name: 'start_date', label: t('fx.paluwagan.start'), type: 'date', required: true },
        { name: 'members', label: t('fx.paluwagan.members'), type: 'textarea', required: true, placeholder: t('fx.paluwagan.membersPlaceholder') },
        { name: 'my_position', label: t('fx.paluwagan.myTurn'), type: 'number', min: 1, max: 60 },
      ],
      toForm: (item) => ({
        name: item.name,
        contribution_amount: item.contribution_amount,
        frequency: item.frequency,
        start_date: item.start_date,
        members: (item.members || []).join('\n'),
        my_position: item.my_position ? String(item.my_position) : '',
      }),
      toPayload: (form) => ({
        ...form,
        members: form.members.split(/\n|,/).map((name) => name.trim()).filter(Boolean),
        my_position: form.my_position ? Number(form.my_position) : null,
      }),
      title: (item) => item.name,
      describe: (item) => {
        const status = item.status
        const parts = [t('fx.paluwagan.each', { amount: money(item.contribution_amount), frequency: t(`fx.frequency.${item.frequency}`) })]
        parts.push(t('fx.paluwagan.pot', { amount: money(status.payout_amount) }))
        if (status.state === 'upcoming') parts.push(t('fx.paluwagan.startsOn', { date: formatDate(item.start_date, language) }))
        if (status.state === 'active') parts.push(t('fx.paluwagan.round', { current: status.current_round, total: status.total_rounds, name: status.current_recipient }))
        if (status.state === 'finished') parts.push(t('fx.paluwagan.finished'))
        if (status.my_round) parts.push(t('fx.paluwagan.yourTurn', { round: status.my_round.number, date: formatDate(status.my_round.date, language) }))
        if (status.unpaid_due.length) parts.push(t('fx.paluwagan.unpaid', { count: status.unpaid_due.length }))
        return parts.join(' · ')
      },
      progress: (item) => (item.status.total_rounds ? (item.status.paid_count / item.status.total_rounds) * 100 : 0),
      extraAction: {
        label: t('fx.paluwagan.markPaid'),
        show: (item) => item.status.unpaid_due.length > 0,
        run: (token, id) => togglePaluwaganPaid(token, id),
        done: t('fx.paluwagan.paidSaved'),
      },
      details: (item) => (
        <ol className="mt-3 grid gap-1.5 text-xs sm:grid-cols-2">
          {item.status.rounds.map((round) => (
            <li
              key={round.number}
              className={`flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 ${round.number === item.status.current_round ? 'bg-emerald-50 font-bold text-emerald-900' : 'bg-slate-50 text-slate-600'}`}
            >
              <span className="truncate">
                {round.number}. {round.recipient}
                {round.is_mine ? ` (${t('fx.paluwagan.you')})` : ''} · {formatDate(round.date, language)}
              </span>
              <span>{round.paid ? '✓' : ''}</span>
            </li>
          ))}
        </ol>
      ),
    },
  ]
}

function FormField({ field, value, form, onChange }) {
  const options = typeof field.options === 'function' ? field.options(form) : field.options

  if (field.type === 'textarea') {
    return (
      <label className="block space-y-2 sm:col-span-2">
        <span className="text-sm font-semibold text-slate-800">{field.label}</span>
        <textarea
          value={value}
          rows={4}
          required={field.required}
          placeholder={field.placeholder}
          onChange={(event) => onChange(event.target.value)}
          className={`${inputClass} resize-y`}
        />
      </label>
    )
  }

  if (field.type === 'checkbox') {
    return (
      <label className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
        <span className="text-sm font-semibold text-slate-800">{field.label}</span>
        <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} />
      </label>
    )
  }

  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-slate-800">{field.label}</span>
      {field.type === 'select' ? (
        <select value={value} onChange={(event) => onChange(event.target.value)} required={field.required} className={inputClass}>
          {field.required ? <option value="" disabled>-</option> : <option value="">-</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={field.type === 'money' ? 'number' : field.type}
          step={field.type === 'money' ? '0.01' : undefined}
          min={field.type === 'money' ? '0' : field.min}
          max={field.max}
          value={value}
          required={field.required}
          onChange={(event) => onChange(event.target.value)}
          className={field.type === 'color' ? 'h-12 w-full rounded-2xl border border-slate-200 bg-white px-2 py-2' : inputClass}
        />
      )}
    </label>
  )
}

function PlanSection({ section, authToken, t }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(section.initial)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const { list } = section.api

  const load = useCallback(async () => {
    try {
      const data = await list(authToken)
      setItems(Array.isArray(data) ? data : data?.results || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [authToken, list])

  useEffect(() => {
    load()
  }, [load])

  function resetForm() {
    setForm(section.initial())
    setEditingId(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    try {
      const payload = section.toPayload(form, Boolean(editingId))
      if (editingId) {
        await section.api.update(authToken, editingId, payload)
      } else {
        await section.api.create(authToken, payload)
      }
      resetForm()
      setSuccess(t('app.planning.saved'))
      await load()
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(t('app.common.confirmDelete', { name: section.title(item) }))) {
      return
    }
    setError('')
    setSuccess('')
    try {
      await section.api.remove(authToken, item.id)
      if (editingId === item.id) {
        resetForm()
      }
      setSuccess(t('app.planning.deleted'))
      await load()
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  async function handleExtra(item) {
    setError('')
    setSuccess('')
    let value
    if (section.extraAction.ask) {
      value = window.prompt(section.extraAction.ask)
      if (value === null || !value.trim()) return
    }
    try {
      await section.extraAction.run(authToken, item.id, value)
      setSuccess(section.extraAction.done)
      await load()
    } catch (requestError) {
      setError(errorText(requestError, t))
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <form onSubmit={handleSubmit} className="rounded-4xl border border-slate-200/80 bg-white/88 p-6 shadow-[0_15px_45px_rgba(15,23,42,0.05)] sm:p-8">
        <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
          {editingId ? t('app.planning.update') : t('app.planning.add')} · {section.label}
        </p>
        {section.hint ? <p className="mt-3 text-sm leading-7 text-slate-500">{section.hint}</p> : null}
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {section.fields
            .filter((field) => !(field.createOnly && editingId))
            .map((field) => (
              <FormField
                key={field.name}
                field={field}
                form={form}
                value={form[field.name] ?? ''}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    // Income and expense have different categories, so choose again after switching.
                    ...(field.name === 'transaction_type' ? { category: '' } : {}),
                    [field.name]: value,
                  }))
                }
              />
            ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="submit"
            className="inline-flex rounded-full bg-[linear-gradient(135deg,#22d3ee_0%,#67e8f9_100%)] px-6 py-3 text-sm font-bold tracking-[0.01em] text-slate-950 shadow-[0_16px_35px_rgba(34,211,238,0.18)] transition hover:-translate-y-0.5"
          >
            {editingId ? t('app.planning.update') : t('app.planning.add')}
          </button>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {t('app.common.cancel')}
            </button>
          ) : null}
        </div>
        {error ? <p className="mt-5 rounded-3xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">{error}</p> : null}
        {success ? <p className="mt-5 rounded-3xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-700">{success}</p> : null}
      </form>

      <div className="space-y-3">
        {section.summary && items.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {section.summary(items).map((entry) => (
              <div key={entry.label} className="rounded-3xl border border-slate-200/80 bg-white/90 p-4">
                <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-500">{entry.label}</p>
                <p className={`mt-2 text-2xl font-black ${entry.tone}`}>{entry.value}</p>
              </div>
            ))}
          </div>
        ) : null}
        {loading ? <p className="text-sm text-slate-500">{t('app.common.loading')}</p> : null}
        {!loading && items.length === 0 ? (
          <p className="rounded-4xl border border-dashed border-slate-200 bg-white/70 p-8 text-center text-sm text-slate-500">
            {t('app.planning.empty')}
          </p>
        ) : null}
        {items.map((item) => {
          const progress = section.progress ? Math.min(Math.max(section.progress(item), 0), 100) : null
          const color = section.color ? section.color(item) : null
          return (
            <article key={item.id} className="rounded-3xl border border-slate-200/70 bg-white/88 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    {color ? <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} /> : null}
                    <span className="truncate">{section.title(item)}</span>
                  </p>
                  <p className="mt-1 text-sm text-slate-500">{section.describe(item)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {section.extraAction && (!section.extraAction.show || section.extraAction.show(item)) ? (
                    <button
                      type="button"
                      onClick={() => handleExtra(item)}
                      className="rounded-full bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      {section.extraAction.label}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setForm({ ...section.initial(), ...section.toForm(item) })
                      setEditingId(item.id)
                    }}
                    className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    {t('app.common.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="rounded-full border border-rose-200 bg-white px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50"
                  >
                    {t('app.common.delete')}
                  </button>
                </div>
              </div>
              {section.details ? section.details(item) : null}
              {progress !== null ? (
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${progress >= 100 && section.key === 'budgets' ? 'bg-rose-500' : 'bg-emerald-500'}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              ) : null}
            </article>
          )
        })}
      </div>
    </div>
  )
}

export function PlanningPage({ authToken }) {
  const { t, language } = useLanguage()
  const currency = useCurrency()
  const [searchParams] = useSearchParams()
  const [activeKey, setActiveKey] = useState(() => searchParams.get('tab') || 'budgets')
  const [categories, setCategories] = useState([])
  const [accounts, setAccounts] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function loadLookups() {
      try {
        const [categoryData, accountData] = await Promise.all([fetchCategories(authToken), fetchAccounts(authToken)])
        if (!cancelled) {
          setCategories(categoryData)
          setAccounts(accountData)
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError.message)
        }
      }
    }
    loadLookups()
    return () => {
      cancelled = true
    }
  }, [authToken])

  const sections = useMemo(
    () => buildSections({ t, categories, accounts, currency, language }),
    [t, categories, accounts, currency, language],
  )
  const active = sections.find((section) => section.key === activeKey) || sections[0]

  return (
    <section className="space-y-10">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.28em] text-cyan-700">{t('app.planning.eyebrow')}</p>
        <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">{t('app.planning.title')}</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-slate-600">{t('app.planning.intro')}</p>
      </div>

      {error ? <p className="rounded-3xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">{error}</p> : null}

      <div role="tablist" className="flex flex-wrap gap-2">
        {sections.map((section) => {
          const Icon = section.icon
          const isActive = section.key === active.key
          return (
            <button
              key={section.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveKey(section.key)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                isActive
                  ? 'bg-emerald-500/10 text-emerald-900 ring-1 ring-emerald-300/30'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-emerald-50'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {section.label}
            </button>
          )
        })}
      </div>

      <PlanSection key={active.key} section={active} authToken={authToken} t={t} />
    </section>
  )
}
