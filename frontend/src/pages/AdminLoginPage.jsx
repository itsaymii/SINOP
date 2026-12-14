import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LockKeyhole, Mail, ShieldCheck } from 'lucide-react'

import logo from '../assets/logo.svg'
import { Field, PasswordField, inputClass } from '../components/FormFields'
import { useLanguage } from '../i18n/LanguageContext'
import { AdminLanguageSwitch } from './admin/AdminLayout'

const pageBackground = {
  backgroundImage:
    'radial-gradient(circle at top left, rgba(16, 185, 129, 0.14), transparent 26%), radial-gradient(circle at 85% 10%, rgba(20, 184, 166, 0.12), transparent 24%), linear-gradient(180deg, #fbfdff 0%, #f4f8fb 48%, #edf3f7 100%)',
}

export function AdminLoginPage({ onAdminLogin }) {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await onAdminLogin({ email, password })
    } catch (loginError) {
      setError(loginError.code === 'not_admin' ? t('admin.login.notAdmin') : loginError.message || t('admin.login.failed'))
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col px-5 py-6 text-slate-900 sm:px-8" style={pageBackground}>
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
        <Link to="/" aria-label={t('admin.login.backHome')}>
          <img src={logo} alt={t('shell.logoAlt')} className="h-11 w-auto object-contain sm:h-12" />
        </Link>
        <AdminLanguageSwitch />
      </div>

      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-8 py-10 lg:grid-cols-[1fr_1fr]">
        <div className="hidden lg:block">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">{t('admin.login.eyebrow')}</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-950">{t('admin.login.headline')}</h1>
          <p className="mt-4 max-w-md text-base leading-7 text-slate-600">{t('admin.login.intro')}</p>
          <div className="mt-8 flex max-w-md items-start gap-3 rounded-[1.6rem] border border-emerald-200/70 bg-white/80 p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-sm leading-6 text-slate-600">{t('admin.login.note')}</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="w-full rounded-[1.9rem] border border-slate-200/80 bg-white/90 p-7 shadow-[0_24px_70px_rgba(15,23,42,0.10)] backdrop-blur sm:p-8"
        >
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] text-white shadow-[0_14px_30px_rgba(16,185,129,0.25)]">
            <LockKeyhole className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-950">{t('admin.login.title')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('admin.login.subtitle')}</p>

          {error ? (
            <div role="alert" className="mt-5 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 ring-1 ring-rose-100">
              {error}
            </div>
          ) : null}

          <div className="mt-6 space-y-5">
            <Field label={t('admin.login.email')} icon={Mail}>
              <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} placeholder="admin@example.com" required />
            </Field>
            <PasswordField label={t('admin.login.password')} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
          </div>

          <button
            type="submit"
            disabled={loading || !email || !password}
            className="mt-7 inline-flex w-full items-center justify-center rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-6 py-3 text-sm font-semibold text-white shadow-[0_16px_35px_rgba(16,185,129,0.25)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
          >
            {loading ? t('admin.login.signingIn') : t('admin.login.signIn')}
          </button>
          <p className="mt-5 text-center text-xs leading-5 text-slate-500">{t('admin.login.forgot')}</p>
        </form>
      </main>
    </div>
  )
}
