import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, MailCheck, Mail, ShieldCheck, Target, UserRound, X } from 'lucide-react'

import logo from '../assets/logo.webp'
import { useLanguage } from '../i18n/LanguageContext'
import { requestPasswordReset } from '../lib/auth'
import { Field, PasswordField, inputClass } from './FormFields'

const headings = {
  login: { eyebrow: 'auth.eyebrowLogin', title: 'auth.titleLogin', lead: 'auth.leadLogin' },
  register: { eyebrow: 'auth.eyebrowRegister', title: 'auth.titleRegister', lead: 'auth.leadRegister' },
  forgot: { eyebrow: 'auth.eyebrowForgot', title: 'auth.titleForgot', lead: 'auth.leadForgot' },
}

export function AuthModal({ mode, onAuthenticate, onClose, onSwitchMode, onChangeMode, successMessage, initialEmail }) {
  const { language, t } = useLanguage()
  const isLogin = mode === 'login'
  const isForgot = mode === 'forgot'
  const heading = headings[mode] || headings.login
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [resetSentTo, setResetSentTo] = useState('')
  const [monthlyBudgetGoal, setMonthlyBudgetGoal] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  useEffect(() => {
    setFullName('')
    setEmail(initialEmail || '')
    setPassword('')
    setResetSentTo('')
    setMonthlyBudgetGoal('')
    setError('')
    setIsSubmitting(false)
  }, [initialEmail, mode])

  async function handleSubmit(event) {
    event.preventDefault()

    setError('')
    setIsSubmitting(true)

    if (isForgot) {
      try {
        await requestPasswordReset({ email, language })
        setResetSentTo(email)
      } catch (requestError) {
        if (requestError.code === 'email_not_configured') {
          setError(t('auth.forgotNotConfigured'))
        } else if (requestError.status === 429) {
          setError(t('auth.tooManyRequests'))
        } else {
          setError(requestError.message)
        }
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    try {
      await onAuthenticate({
        mode,
        email,
        fullName: fullName || 'Sinop User',
        password,
        monthlyBudgetGoal,
      })
    } catch (requestError) {
      if (requestError.code === 'too_many_attempts') {
        setError(t('auth.tooManyLoginAttempts'))
      } else if (requestError.status === 429) {
        setError(t('auth.tooManyRequests'))
      } else {
        setError(requestError.message)
      }
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6">
      <button
        type="button"
        aria-label={t('auth.closeModal')}
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/30 backdrop-blur-md"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-[2rem] border border-white/70 bg-white shadow-[0_40px_110px_rgba(15,23,42,0.24)]"
      >
        <div className="relative overflow-hidden rounded-t-[2rem] bg-[linear-gradient(135deg,#ecfdf5_0%,#f0fdfa_100%)] px-6 pb-6 pt-6 sm:px-7">
          <div className="about-glow-drift absolute -right-10 -top-12 h-36 w-36 rounded-full bg-emerald-200/60 blur-3xl" />

          <div className="relative flex items-start justify-between gap-4">
            <img src={logo} alt={t('shell.logoAlt')} className="h-10 w-auto object-contain" />
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-white/80 text-slate-600 transition hover:bg-white"
            >
              <span className="sr-only">{t('auth.close')}</span>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="relative mt-5">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-emerald-700">{t(heading.eyebrow)}</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">{t(heading.title)}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{t(heading.lead)}</p>
          </div>
        </div>

        <div className="px-6 pb-6 pt-6 sm:px-7 sm:pb-7">
          {isForgot && resetSentTo ? (
            <div className="rounded-[1.5rem] border border-emerald-100 bg-emerald-50/70 p-5 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-emerald-700 shadow-sm">
                <MailCheck className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm leading-6 text-slate-700">{t('auth.forgotSent', { email: resetSentTo })}</p>
            </div>
          ) : (
            <>
            <div className="space-y-4">
              {mode === 'register' && (
                <Field label={t('auth.fullName')} icon={UserRound}>
                  <input
                    type="text"
                    placeholder="Juan Dela Cruz"
                    autoComplete="name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    className={inputClass}
                  />
                </Field>
              )}

              <Field label={t('auth.email')} icon={Mail}>
                <input
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={inputClass}
                />
              </Field>

              {isForgot ? null : (
                <PasswordField
                  label={t('auth.password')}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  action={
                    isLogin ? (
                      <button
                        type="button"
                        onClick={() => onChangeMode('forgot', email)}
                        className="text-sm font-semibold text-emerald-700 transition hover:text-emerald-800 hover:underline"
                      >
                        {t('auth.forgotLink')}
                      </button>
                    ) : null
                  }
                />
              )}

              {mode === 'register' && (
                <Field label={t('auth.monthlyBudget')} icon={Target}>
                  <input
                    type="text"
                    placeholder="PHP 25,000"
                    inputMode="decimal"
                    value={monthlyBudgetGoal}
                    onChange={(event) => setMonthlyBudgetGoal(event.target.value)}
                    className={inputClass}
                  />
                </Field>
              )}
            </div>

            {successMessage ? (
              <p className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{successMessage}</p>
            ) : null}
            {error ? <p className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-600">{error}</p> : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-6 py-3.5 text-sm font-bold tracking-[0.01em] text-white shadow-[0_18px_40px_rgba(15,118,110,0.28)] transition hover:-translate-y-0.5 hover:shadow-[0_22px_46px_rgba(15,118,110,0.34)] disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0"
            >
              {isSubmitting
                ? t('auth.submitting')
                : isForgot
                  ? t('auth.submitForgot')
                  : isLogin
                    ? t('auth.submitLogin')
                    : t('auth.submitRegister')}
              {isSubmitting ? null : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>

            <p className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              {t('auth.note')}
            </p>
            </>
          )}

          {isForgot ? (
            <p className="mt-5 border-t border-slate-100 pt-5 text-center text-sm">
              <button
                type="button"
                onClick={() => onChangeMode('login', email)}
                className="inline-flex items-center gap-2 font-bold text-emerald-700 hover:text-emerald-800"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t('auth.backToLogin')}
              </button>
            </p>
          ) : (
            <p className="mt-5 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
              {isLogin ? t('auth.needAccount') : t('auth.alreadyRegistered')}{' '}
              <button type="button" onClick={onSwitchMode} className="font-bold text-emerald-700 hover:text-emerald-800">
                {isLogin ? t('auth.registerHere') : t('auth.loginHere')}
              </button>
            </p>
          )}
        </div>
      </form>
    </div>
  )
}
