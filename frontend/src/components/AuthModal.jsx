import { useEffect, useState } from 'react'
import { ArrowRight, LockKeyhole, Mail, ShieldCheck, Target, UserRound, X } from 'lucide-react'

import logo from '../assets/logo.svg'
import { useLanguage } from '../i18n/LanguageContext'

const inputClass =
  'w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-400 focus:bg-emerald-50/40 focus:ring-4 focus:ring-emerald-500/10'

function Field({ label, icon: Icon, children }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-slate-800">{label}</span>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        {children}
      </div>
    </label>
  )
}

export function AuthModal({ mode, onAuthenticate, onClose, onSwitchMode, successMessage, initialEmail }) {
  const { t } = useLanguage()
  const isLogin = mode === 'login'
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
    setShowPassword(false)
    setMonthlyBudgetGoal('')
    setError('')
    setIsSubmitting(false)
  }, [initialEmail, mode])

  async function handleSubmit(event) {
    event.preventDefault()

    setError('')
    setIsSubmitting(true)

    try {
      await onAuthenticate({
        mode,
        email,
        fullName: fullName || 'Sinop User',
        password,
        monthlyBudgetGoal,
      })
    } catch (requestError) {
      setError(requestError.message)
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
            <p className="text-xs font-black uppercase tracking-[0.24em] text-emerald-700">
              {isLogin ? t('auth.eyebrowLogin') : t('auth.eyebrowRegister')}
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
              {isLogin ? t('auth.titleLogin') : t('auth.titleRegister')}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{isLogin ? t('auth.leadLogin') : t('auth.leadRegister')}</p>
          </div>
        </div>

        <div className="px-6 pb-6 pt-6 sm:px-7 sm:pb-7">
          <div className="space-y-4">
            {!isLogin && (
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

            <Field label={t('auth.password')} icon={LockKeyhole}>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="........"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={`${inputClass} pr-24`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((currentValue) => !currentValue)}
                className="absolute inset-y-0 right-3 my-auto inline-flex h-9 items-center justify-center rounded-full px-3 text-xs font-bold uppercase tracking-[0.16em] text-emerald-700 transition hover:bg-emerald-50"
              >
                {showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              </button>
            </Field>

            {!isLogin && (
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
            {isSubmitting ? t('auth.submitting') : isLogin ? t('auth.submitLogin') : t('auth.submitRegister')}
            {isSubmitting ? null : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>

          <p className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            {t('auth.note')}
          </p>

          <p className="mt-5 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
            {isLogin ? t('auth.needAccount') : t('auth.alreadyRegistered')}{' '}
            <button type="button" onClick={onSwitchMode} className="font-bold text-emerald-700 hover:text-emerald-800">
              {isLogin ? t('auth.registerHere') : t('auth.loginHere')}
            </button>
          </p>
        </div>
      </form>
    </div>
  )
}
