import { useCallback, useState } from 'react'
import { Download, RotateCcw, Wallet } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { fetchAdminTransactions } from '../../lib/finance'
import { downloadCsv, money, numberText, shortDate } from './format'
import { useAdminList } from './useAdminList'
import { Badge, Button, Card, CardHeader, Cell, ListState, Notice, PageHeader, Pagination, SearchBox, SelectBox, StatCard, Table, fieldClass } from './ui'

const TYPE_TONE = { income: 'emerald', expense: 'rose', transfer: 'sky' }
const EMPTY_FILTERS = { type: '', search: '', start_date: '', end_date: '' }

export function TransactionsSection({ authToken }) {
  const { t, language } = useLanguage()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [exporting, setExporting] = useState(false)
  const [notice, setNotice] = useState(null)

  const fetcher = useCallback((query) => fetchAdminTransactions(authToken, query), [authToken])
  const query = { ...filters, search: filters.search.trim() }
  const list = useAdminList(fetcher, query)
  const hasFilters = Object.values(filters).some(Boolean)
  const totals = list.totals || { income: 0, expense: 0, net: 0 }

  function update(key, value) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  async function exportCsv() {
    setExporting(true)
    setNotice(null)
    try {
      const rows = []
      let page = 1
      let more = true
      // Up to 10,000 rows, which is plenty for a spreadsheet.
      while (more && page <= 20) {
        const data = await fetchAdminTransactions(authToken, { ...query, page, page_size: 500 })
        rows.push(...data.results)
        more = Boolean(data.next)
        page += 1
      }
      downloadCsv(
        `sinop-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
        [t('admin.common.date'), t('admin.transactions.user'), t('admin.common.email'), t('admin.common.type'), t('admin.common.category'), t('admin.transactions.account'), t('admin.common.amount'), t('admin.transactions.currency'), t('admin.transactions.notes')],
        rows.map((row) => [row.date, row.user, row.user_email, t(`admin.type.${row.type}`), row.category, row.account, row.amount, row.currency, row.notes])
      )
      setNotice({ type: 'success', text: t('admin.transactions.exported', { count: numberText(rows.length, language) }) })
    } catch (error) {
      setNotice({ type: 'error', text: error.message })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('admin.menu.transactions')}
        title={t('admin.transactions.title')}
        description={t('admin.transactions.description')}
        action={
          <Button variant="secondary" icon={Download} busy={exporting} disabled={!list.count} onClick={exportCsv}>
            {t('admin.common.exportCsv')}
          </Button>
        }
      />

      <Notice status={notice} onClose={() => setNotice(null)} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label={t('admin.common.income')} value={money(totals.income)} tone="emerald" />
        <StatCard label={t('admin.common.expense')} value={money(totals.expense)} tone="rose" />
        <StatCard label={t('admin.transactions.net')} value={money(totals.net)} hint={hasFilters ? t('admin.transactions.filteredHint') : t('admin.transactions.allHint')} tone="teal" />
      </div>

      <Card>
        <CardHeader title={t('admin.transactions.listTitle', { count: numberText(list.count, language) })} icon={Wallet} />
        <div className="grid grid-cols-1 gap-3 border-b border-slate-100 px-5 py-4 sm:grid-cols-2 sm:px-6 xl:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          <SearchBox value={filters.search} onChange={(value) => update('search', value)} placeholder={t('admin.transactions.search')} />
          <SelectBox
            label={t('admin.common.type')}
            value={filters.type}
            onChange={(value) => update('type', value)}
            options={[
              { value: '', label: t('admin.transactions.allTypes') },
              { value: 'income', label: t('admin.type.income') },
              { value: 'expense', label: t('admin.type.expense') },
              { value: 'transfer', label: t('admin.type.transfer') },
            ]}
          />
          <label className="block">
            <span className="sr-only">{t('admin.transactions.from')}</span>
            <input type="date" aria-label={t('admin.transactions.from')} title={t('admin.transactions.from')} className={fieldClass} value={filters.start_date} max={filters.end_date || undefined} onChange={(event) => update('start_date', event.target.value)} />
          </label>
          <label className="block">
            <span className="sr-only">{t('admin.transactions.to')}</span>
            <input type="date" aria-label={t('admin.transactions.to')} title={t('admin.transactions.to')} className={fieldClass} value={filters.end_date} min={filters.start_date || undefined} onChange={(event) => update('end_date', event.target.value)} />
          </label>
          <Button variant="ghost" icon={RotateCcw} disabled={!hasFilters} onClick={() => setFilters(EMPTY_FILTERS)}>
            {t('admin.common.clear')}
          </Button>
        </div>
        <ListState
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          isEmpty={!list.rows.length}
          emptyTitle={hasFilters ? t('admin.common.noMatch') : t('admin.transactions.empty')}
          emptyDescription={hasFilters ? t('admin.common.noMatchHint') : null}
        >
          <Table
            headers={[
              { label: t('admin.common.date') },
              { label: t('admin.transactions.user') },
              { label: t('admin.common.type') },
              { label: t('admin.common.category') },
              { label: t('admin.transactions.account') },
              { label: t('admin.common.amount'), align: 'right' },
            ]}
          >
            {list.rows.map((row) => (
              <tr key={row.id} className="hover:bg-emerald-50/40">
                <Cell className="whitespace-nowrap text-slate-600">{shortDate(row.date, language)}</Cell>
                <Cell>
                  <p className="max-w-[14rem] truncate font-semibold text-slate-900">{row.user}</p>
                  {row.notes ? <p className="max-w-[14rem] truncate text-xs text-slate-500">{row.notes}</p> : null}
                </Cell>
                <Cell>
                  <Badge tone={TYPE_TONE[row.type] || 'slate'}>{t(`admin.type.${row.type}`)}</Badge>
                </Cell>
                <Cell className="text-slate-600">{row.category || t('admin.common.none')}</Cell>
                <Cell className="text-slate-600">{row.account}</Cell>
                <Cell align="right" className={`whitespace-nowrap font-semibold ${row.type === 'income' ? 'text-emerald-700' : row.type === 'expense' ? 'text-rose-600' : 'text-slate-700'}`}>
                  {row.type === 'expense' ? '−' : row.type === 'income' ? '+' : ''}
                  {money(row.amount, row.currency)}
                </Cell>
              </tr>
            ))}
          </Table>
        </ListState>
        <Pagination page={list.page} count={list.count} pageSize={list.pageSize} onPage={list.setPage} />
      </Card>
    </div>
  )
}
