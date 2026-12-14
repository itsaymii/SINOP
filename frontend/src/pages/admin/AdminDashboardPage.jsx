import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bell, FileBarChart, KeyRound, LayoutDashboard, MessageSquare, PiggyBank, Settings, ShieldAlert, Tags, Users, Wallet } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { fetchAdminDashboardSummary } from '../../lib/finance'
import { AdminAccountsSection } from './AdminAccountsSection'
import { AdminLayout } from './AdminLayout'
import { BudgetsSection } from './BudgetsSection'
import { CategoriesSection } from './CategoriesSection'
import { FeedbackSection } from './FeedbackSection'
import { LogsSection } from './LogsSection'
import { NotificationsSection } from './NotificationsSection'
import { OverviewSection } from './OverviewSection'
import { ReportsSection } from './ReportsSection'
import { SettingsSection } from './SettingsSection'
import { TransactionsSection } from './TransactionsSection'
import { UsersSection } from './UsersSection'

const MENU = [
  { key: 'overview', labelKey: 'admin.menu.overview', icon: LayoutDashboard },
  { key: 'users', labelKey: 'admin.menu.users', icon: Users },
  { key: 'transactions', labelKey: 'admin.menu.transactions', icon: Wallet },
  { key: 'categories', labelKey: 'admin.menu.categories', icon: Tags },
  { key: 'budgets', labelKey: 'admin.menu.budgets', icon: PiggyBank },
  { key: 'reports', labelKey: 'admin.menu.reports', icon: FileBarChart },
  { key: 'feedback', labelKey: 'admin.menu.feedback', icon: MessageSquare },
  { key: 'logs', labelKey: 'admin.menu.logs', icon: ShieldAlert },
  { key: 'notifications', labelKey: 'admin.menu.notifications', icon: Bell },
  { key: 'adminAccounts', labelKey: 'admin.menu.adminAccounts', icon: KeyRound, superuserOnly: true },
  { key: 'settings', labelKey: 'admin.menu.settings', icon: Settings },
]

export function AdminDashboardPage({ authToken, currentUser, onLogout, onProfileUpdate }) {
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [summary, setSummary] = useState(null)
  const [summaryError, setSummaryError] = useState('')
  const [summaryKey, setSummaryKey] = useState(0)

  const loadSummary = useCallback(() => setSummaryKey((value) => value + 1), [])

  useEffect(() => {
    let cancelled = false
    fetchAdminDashboardSummary(authToken)
      .then((data) => {
        if (!cancelled) {
          setSummary(data)
          setSummaryError('')
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setSummaryError(error.message)
        }
      })
    return () => {
      cancelled = true
    }
  }, [authToken, summaryKey])

  const items = useMemo(() => {
    const openFeedback = summary?.summary?.open_feedback || 0
    return MENU.filter((item) => !item.superuserOnly || currentUser?.is_superuser).map((item) =>
      item.key === 'feedback' ? { ...item, count: openFeedback } : item
    )
  }, [currentUser?.is_superuser, summary])

  const requested = searchParams.get('section')
  const active = items.some((item) => item.key === requested) ? requested : 'overview'

  const select = useCallback(
    (key) => {
      setSearchParams(key === 'overview' ? {} : { section: key })
      window.scrollTo({ top: 0 })
    },
    [setSearchParams]
  )

  useEffect(() => {
    const label = items.find((item) => item.key === active)
    document.title = `${label ? t(label.labelKey) : ''} · ${t('admin.layout.console')} · Sinop`
  }, [active, items, t])

  const shared = { authToken, currentUser, onSummaryChange: loadSummary }

  return (
    <AdminLayout items={items} active={active} onSelect={select} currentUser={currentUser} onLogout={onLogout} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen}>
      {active === 'overview' && <OverviewSection summary={summary} error={summaryError} onRetry={loadSummary} onOpen={select} currentUser={currentUser} />}
      {active === 'users' && <UsersSection {...shared} />}
      {active === 'transactions' && <TransactionsSection {...shared} />}
      {active === 'categories' && <CategoriesSection {...shared} />}
      {active === 'budgets' && <BudgetsSection {...shared} />}
      {active === 'reports' && <ReportsSection summary={summary} error={summaryError} onRetry={loadSummary} />}
      {active === 'feedback' && <FeedbackSection {...shared} />}
      {active === 'logs' && <LogsSection {...shared} />}
      {active === 'notifications' && <NotificationsSection {...shared} />}
      {active === 'adminAccounts' && currentUser?.is_superuser && <AdminAccountsSection {...shared} />}
      {active === 'settings' && <SettingsSection {...shared} onLogout={onLogout} onProfileUpdate={onProfileUpdate} />}
    </AdminLayout>
  )
}
