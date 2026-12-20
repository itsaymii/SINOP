import { Link } from 'react-router-dom'

import { useLanguage } from '../i18n/LanguageContext'

export function NotFoundPage() {
  const { t } = useLanguage()

  return (
    <section className="mx-auto max-w-xl rounded-4xl border border-slate-200/80 bg-white/88 p-8 text-center shadow-[0_15px_45px_rgba(15,23,42,0.05)] sm:p-12">
      <p className="text-xs font-black uppercase tracking-[0.28em] text-cyan-700">404</p>
      <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">{t('app.notFound.title')}</h1>
      <p className="mt-4 text-base leading-8 text-slate-600">{t('app.notFound.hint')}</p>
      <Link
        to="/"
        className="mt-8 inline-flex rounded-full bg-[linear-gradient(135deg,#22d3ee_0%,#67e8f9_100%)] px-6 py-3 text-sm font-bold text-slate-950 transition hover:-translate-y-0.5"
      >
        {t('app.notFound.home')}
      </Link>
    </section>
  )
}
