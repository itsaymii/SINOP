import { useState } from 'react'
import { ExternalLink, Lock, UserRound } from 'lucide-react'

import { useLanguage } from '../../i18n/LanguageContext'
import { changeOwnAdminPassword } from '../../lib/finance'
import { OwnPasswordForm } from './AdminAccountsSection'
import { Button, Card, CardHeader, FormField, Notice, PageHeader, fieldClass } from '../../components/ui'

// The built-in Django admin lives on the backend. Its address is known only when the API has a full address.
function djangoAdminUrl() {
  const base = import.meta.env.VITE_API_BASE || ''
  try {
    return base.startsWith('http') ? new URL('/admin/', base).toString() : ''
  } catch {
    return ''
  }
}

export function SettingsSection({ authToken, currentUser, onLogout, onProfileUpdate }) {
  const { t } = useLanguage()
  const [fullName, setFullName] = useState(currentUser?.full_name || '')
  const [notice, setNotice] = useState(null)
  const [saving, setSaving] = useState(false)
  const backendAdmin = djangoAdminUrl()

  async function saveProfile(event) {
    event.preventDefault()
    if (!fullName.trim()) {
      setNotice({ type: 'error', text: t('admin.settings.nameRequired') })
      return
    }
    setSaving(true)
    setNotice(null)
    try {
      await onProfileUpdate({ fullName: fullName.trim() })
      setNotice({ type: 'success', text: t('admin.settings.saved') })
    } catch (error) {
      setNotice({ type: 'error', text: error.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('admin.menu.settings')} title={t('admin.settings.title')} description={t('admin.settings.description')} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={t('admin.settings.profile')} icon={UserRound} />
          <form onSubmit={saveProfile} className="space-y-4 p-5 sm:p-6">
            <FormField label={t('admin.common.fullName')}>
              <input className={fieldClass} value={fullName} maxLength={255} onChange={(event) => setFullName(event.target.value)} />
            </FormField>
            <FormField label={t('admin.common.email')} hint={t('admin.settings.emailHint')}>
              <input className={fieldClass} value={currentUser?.email || ''} disabled />
            </FormField>
            <Notice status={notice} onClose={() => setNotice(null)} />
            <div className="flex justify-end">
              <Button type="submit" busy={saving} disabled={fullName.trim() === (currentUser?.full_name || '')}>
                {t('admin.common.save')}
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title={t('admin.settings.security')} icon={Lock} />
          <div className="space-y-4 p-5 sm:p-6">
            <OwnPasswordForm onChange={(current, next) => changeOwnAdminPassword(authToken, current, next)} onDone={onLogout} />
            <p className="text-xs leading-5 text-slate-500">{currentUser?.is_superuser ? t('admin.settings.ownHintSuper') : t('admin.settings.ownHint')}</p>
          </div>
        </Card>
      </div>

      {backendAdmin && currentUser?.is_superuser ? (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-slate-900">{t('admin.settings.djangoTitle')}</p>
              <p className="text-sm text-slate-500">{t('admin.settings.djangoHint')}</p>
            </div>
            <a
              href={backendAdmin}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"
            >
              {t('admin.settings.djangoOpen')}
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </Card>
      ) : null}
    </div>
  )
}
