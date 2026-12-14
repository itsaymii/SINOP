import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { createAdminCategory, deleteAdminCategory, fetchAdminCategories, updateAdminCategory } from '../../lib/finance'
import { Badge, Button, Card, CardHeader, Cell, FormField, ListState, Modal, Notice, PageHeader, SelectBox, Table, fieldClass } from '../../components/ui'

const EMPTY_FORM = { name: '', category_type: 'expense', color: '#16a34a', icon: 'wallet' }

export function CategoriesSection({ authToken }) {
  const { t } = useLanguage()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [typeFilter, setTypeFilter] = useState('')
  const [notice, setNotice] = useState(null)
  const [editing, setEditing] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const reload = useCallback(() => setReloadKey((value) => value + 1), [])

  useEffect(() => {
    let cancelled = false
    fetchAdminCategories(authToken)
      .then((data) => {
        if (!cancelled) {
          setRows(Array.isArray(data) ? data : data.results || [])
          setError('')
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [authToken, reloadKey])

  const visible = typeFilter ? rows.filter((row) => row.category_type === typeFilter) : rows

  async function remove(category) {
    const inUse = category.total + category.budgets + category.recurring
    if (inUse) {
      setNotice({ type: 'error', text: t('admin.categories.inUse', { name: category.name, transactions: category.total, budgets: category.budgets }) })
      return
    }
    if (!window.confirm(t('admin.categories.confirmDelete', { name: category.name }))) {
      return
    }
    setBusyId(category.id)
    setNotice(null)
    try {
      await deleteAdminCategory(authToken, category.id)
      setRows((current) => current.filter((row) => row.id !== category.id))
      setNotice({ type: 'success', text: t('admin.categories.deleted', { name: category.name }) })
    } catch (deleteError) {
      const text =
        deleteError.code === 'category_in_use'
          ? t('admin.categories.inUse', { name: category.name, transactions: deleteError.payload?.transactions ?? 0, budgets: deleteError.payload?.budgets ?? 0 })
          : deleteError.message
      setNotice({ type: 'error', text })
    } finally {
      setBusyId(null)
    }
  }

  function handleSaved(category, isNew) {
    setEditing(null)
    setNotice({ type: 'success', text: isNew ? t('admin.categories.added', { name: category.name }) : t('admin.categories.saved', { name: category.name }) })
    reload()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('admin.menu.categories')}
        title={t('admin.categories.title')}
        description={t('admin.categories.description')}
        action={
          <Button icon={Plus} onClick={() => setEditing(EMPTY_FORM)}>
            {t('admin.categories.add')}
          </Button>
        }
      />

      <Notice status={notice} onClose={() => setNotice(null)} />

      <Card>
        <CardHeader
          title={t('admin.categories.listTitle', { count: visible.length })}
          icon={Tags}
          action={
            <SelectBox
              label={t('admin.common.type')}
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: '', label: t('admin.categories.allTypes') },
                { value: 'expense', label: t('admin.type.expense') },
                { value: 'income', label: t('admin.type.income') },
              ]}
            />
          }
        />
        <ListState loading={loading} error={error} onRetry={reload} isEmpty={!visible.length} emptyTitle={t('admin.categories.empty')} emptyDescription={t('admin.categories.emptyHint')}>
          <Table
            headers={[
              { label: t('admin.categories.name') },
              { label: t('admin.common.type') },
              { label: t('admin.categories.usedBy'), align: 'right' },
              { label: t('admin.common.actions'), align: 'right' },
            ]}
          >
            {visible.map((category) => (
              <tr key={category.id} className="hover:bg-emerald-50/40">
                <Cell>
                  <div className="flex items-center gap-3">
                    <span className="h-4 w-4 shrink-0 rounded-full ring-4 ring-white" style={{ backgroundColor: category.color }} />
                    <span className="font-semibold text-slate-900">{category.name}</span>
                  </div>
                </Cell>
                <Cell>
                  <Badge tone={category.category_type === 'income' ? 'emerald' : 'rose'}>{t(`admin.type.${category.category_type}`)}</Badge>
                </Cell>
                <Cell align="right" className="whitespace-nowrap text-slate-600">
                  {t('admin.categories.usedByValue', { transactions: category.total, budgets: category.budgets })}
                </Cell>
                <Cell align="right">
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" icon={Pencil} className="px-3 py-1.5 text-xs" onClick={() => setEditing(category)}>
                      {t('admin.common.edit')}
                    </Button>
                    <Button variant="danger" icon={Trash2} className="px-3 py-1.5 text-xs" busy={busyId === category.id} onClick={() => remove(category)}>
                      {t('admin.common.delete')}
                    </Button>
                  </div>
                </Cell>
              </tr>
            ))}
          </Table>
        </ListState>
      </Card>

      {editing ? <CategoryDialog authToken={authToken} category={editing} onClose={() => setEditing(null)} onSaved={handleSaved} /> : null}
    </div>
  )
}

function CategoryDialog({ authToken, category, onClose, onSaved }) {
  const { t } = useLanguage()
  const isNew = !category.id
  const [form, setForm] = useState({
    name: category.name || '',
    category_type: category.category_type || 'expense',
    color: category.color || EMPTY_FORM.color,
    icon: category.icon || EMPTY_FORM.icon,
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!form.name.trim()) {
      setError(t('admin.categories.nameRequired'))
      return
    }
    setSaving(true)
    setError('')
    const payload = { ...form, name: form.name.trim(), icon: form.icon.trim() || 'wallet' }
    try {
      const saved = isNew ? await createAdminCategory(authToken, payload) : await updateAdminCategory(authToken, category.id, payload)
      onSaved(saved, isNew)
    } catch (saveError) {
      setError(saveError.message)
      setSaving(false)
    }
  }

  return (
    <Modal title={isNew ? t('admin.categories.addTitle') : t('admin.categories.editTitle')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <FormField label={t('admin.categories.name')}>
          <input className={fieldClass} value={form.name} maxLength={255} onChange={(event) => setForm({ ...form, name: event.target.value })} autoFocus />
        </FormField>
        <FormField label={t('admin.common.type')}>
          <select className={fieldClass} value={form.category_type} onChange={(event) => setForm({ ...form, category_type: event.target.value })}>
            <option value="expense">{t('admin.type.expense')}</option>
            <option value="income">{t('admin.type.income')}</option>
          </select>
        </FormField>
        <div className="grid grid-cols-[auto_1fr] gap-4">
          <FormField label={t('admin.categories.color')}>
            <input type="color" className="h-11 w-16 cursor-pointer rounded-2xl border border-slate-200 bg-white p-1" value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} />
          </FormField>
          <FormField label={t('admin.categories.icon')} hint={t('admin.categories.iconHint')}>
            <input className={fieldClass} value={form.icon} maxLength={50} onChange={(event) => setForm({ ...form, icon: event.target.value })} />
          </FormField>
        </div>
        {!isNew && category.total ? <p className="text-xs text-slate-500">{t('admin.categories.renameHint', { count: category.total })}</p> : null}
        <Notice status={error ? { type: 'error', text: error } : null} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t('admin.common.cancel')}
          </Button>
          <Button type="submit" busy={saving}>
            {isNew ? t('admin.categories.add') : t('admin.common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
