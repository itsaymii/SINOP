import { Link } from 'react-router-dom'

import { useLanguage } from '../i18n/LanguageContext'
import { LEGAL_UPDATED, legalPages } from '../i18n/legalPages'

// Shows the Privacy Policy or the Terms, depending on `page` ('privacy' or 'terms').
export function LegalPage({ page }) {
  const { language, t } = useLanguage()
  const content = legalPages[page][language] || legalPages[page].en
  const updated = new Date(`${LEGAL_UPDATED}T00:00:00`).toLocaleDateString(language === 'tl' ? 'fil-PH' : 'en-PH', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  return (
    <article className="mx-auto w-full max-w-3xl rounded-[2.2rem] border border-slate-200/80 bg-white/90 px-6 py-8 shadow-[0_20px_60px_rgba(15,23,42,0.06)] sm:px-10 sm:py-12">
      <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-5xl">{content.title}</h1>
      <p className="mt-3 text-sm font-semibold text-slate-500">{t('legal.updated', { date: updated })}</p>
      <p className="mt-6 text-base leading-8 text-slate-700">{content.intro}</p>

      {content.sections.map((section) => (
        <section key={section.heading} className="mt-8">
          <h2 className="text-xl font-black tracking-tight text-slate-950">{section.heading}</h2>
          {section.items ? (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-7 text-slate-700 marker:text-emerald-600">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
          {(section.text || []).map((paragraph) => (
            <p key={paragraph} className="mt-3 text-base leading-7 text-slate-700">
              {paragraph}
            </p>
          ))}
        </section>
      ))}

      <p className="mt-10 border-t border-slate-200 pt-6 text-base leading-7 text-slate-700">
        {t('legal.questions')}{' '}
        <Link to="/contact" className="font-bold text-emerald-700 underline underline-offset-4 hover:text-emerald-900">
          {t('nav.contact')}
        </Link>
      </p>
    </article>
  )
}
