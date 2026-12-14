import { useState } from 'react'
import { ArrowRight, CircleAlert, CircleCheck, KeyRound } from 'lucide-react'
import { useLocation } from 'react-router-dom'

import { PasswordField } from '../components/FormFields'
import { useLanguage } from '../i18n/LanguageContext'
import { confirmPasswordReset } from '../lib/auth'

function openAuth(mode) {
  window.dispatchEvent(new CustomEvent('sinop:open-auth', { detail: mode }))
}

const primaryButton =
  'inline-flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-6 py-3.5 text-sm font-bold tracking-[0.01em] text-white shadow-[0_18px_40px_rgba(15,118,110,0.28)] transition hover:-translate-y-0.5 hover:shadow-[0_22px_46px_rgba(15,118,110,0.34)] disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0'

function StatusCard({ icon: Icon, tone, title, lead, actionLabel, onAction }) {
  return (
    <div className="text-center">
      <span className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${tone}`}>
        <Icon className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-3xl font-black tracking-tight text-slate-950">{title}</h1>
      <p className="mt-3 text-sm leading-7 text-slate-600">{lead}</p>
      <button type="button" onClick={onAction} className={`${primaryButton} mt-7`}>
        {actionLabel}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}

export function ResetPasswordPage() {
  const { t } = useLanguage()
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const uid = params.get('uid') || ''
  const token = params.get('token') || ''

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [state, setState] = useState(uid && token ? 'form' : 'invalid')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (newPassword !== confirmPassword) {
      setError(t('reset.mismatch'))
      return
    }

    setIsSubmitting(true)

    try {
      await confirmPasswordReset({ uid, token, newPassword })
      setState('done')
    } catch (requestError) {
      if (requestError.payload?.non_field_errors) {
        setState('invalid')
      } else if (requestError.status === 429) {
        setError(t('auth.tooManyRequests'))
      } else {
        setError(requestError.message)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex justify-center px-1 py-8 lg:py-14">
      <div className="relative w-full max-w-md">
        <div className="money-glow absolute -inset-6 rounded-[3rem]" />

        <div className="relative rounded-[2rem] border border-white/70 bg-white/95 p-7 shadow-[0_40px_90px_rgba(15,23,42,0.14)] backdrop-blur-xl sm:p-8">
          {state === 'done' ? (
            <StatusCard
              icon={CircleCheck}
              tone="bg-emerald-50 text-emerald-700"
              title={t('reset.successTitle')}
              lead={t('reset.successLead')}
              actionLabel={t('reset.login')}
              onAction={() => openAuth('login')}
            />
          ) : state === 'invalid' ? (
            <StatusCard
              icon={CircleAlert}
              tone="bg-amber-50 text-amber-600"
              title={t('reset.invalidTitle')}
              lead={t('reset.invalidLead')}
              actionLabel={t('reset.requestNew')}
              onAction={() => openAuth('forgot')}
            />
          ) : (
            <form onSubmit={handleSubmit}>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[linear-gradient(135deg,#dcfce7_0%,#ccfbf1_100%)] text-emerald-700">
                <KeyRound className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-5 text-xs font-black uppercase tracking-[0.24em] text-emerald-700">{t('reset.eyebrow')}</p>
              <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">{t('reset.title')}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">{t('reset.lead')}</p>

              <div className="mt-6 space-y-4">
                <PasswordField
                  label={t('reset.newPassword')}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                />
                <PasswordField
                  label={t('reset.confirmPassword')}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                />
              </div>

              {error ? <p className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-600">{error}</p> : null}

              <button type="submit" disabled={isSubmitting} className={`${primaryButton} mt-6`}>
                {isSubmitting ? t('auth.submitting') : t('reset.submit')}
                {isSubmitting ? null : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
