import { useLanguage } from '../i18n/LanguageContext'
import { daysUntil } from '../lib/format'
import { Badge } from './ui'

// Shows how far off a bill's due date is: overdue in red, due within a week in amber.
export function BillDueBadge({ dueDate, paid = false }) {
  const { t } = useLanguage()
  if (paid) {
    return <Badge tone="emerald">{t('app.dash.paid')}</Badge>
  }
  const days = daysUntil(dueDate)
  if (days === null) {
    return null
  }
  if (days < 0) {
    return <Badge tone="rose">{t('app.dash.overdueDays', { count: Math.abs(days) })}</Badge>
  }
  if (days === 0) {
    return <Badge tone="amber">{t('app.dash.dueToday')}</Badge>
  }
  return <Badge tone={days <= 7 ? 'amber' : 'slate'}>{t('app.dash.dueInDays', { count: days })}</Badge>
}
