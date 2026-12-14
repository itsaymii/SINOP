import { ArrowRight, ChartPie, CircleCheck, Eye, Flag, Gauge, Lightbulb, Sparkles, Target, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'

import { useScrollReveal } from '../hooks/useScrollReveal'
import { useLanguage } from '../i18n/LanguageContext'

const coreValues = [
  { key: 'about.values.transparency', icon: Eye },
  { key: 'about.values.efficiency', icon: Gauge },
  { key: 'about.values.design', icon: Sparkles },
]

const panelPoints = [
  { key: 'about.panel.point1', icon: Wallet },
  { key: 'about.panel.point2', icon: ChartPie },
  { key: 'about.panel.point3', icon: Target },
]

const missionCards = [
  { label: 'about.mission.label', body: 'about.mission.body', icon: Flag },
  { label: 'about.why.label', body: 'about.why.body', icon: Lightbulb },
]

function openAuth(mode) {
  window.dispatchEvent(new CustomEvent('sinop:open-auth', { detail: mode }))
}

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-6 py-3 text-sm font-bold tracking-[0.01em] text-white shadow-[0_18px_40px_rgba(15,118,110,0.28)] transition hover:-translate-y-0.5 hover:shadow-[0_22px_46px_rgba(15,118,110,0.34)]'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white/85 px-6 py-3 text-sm font-bold tracking-[0.01em] text-slate-700 shadow-[0_12px_30px_rgba(15,23,42,0.05)] transition hover:-translate-y-0.5 hover:bg-white'

export function AboutPage() {
  const containerRef = useScrollReveal()
  const { t } = useLanguage()

  return (
    <div ref={containerRef} className="space-y-16 px-1 py-6 lg:space-y-24 lg:px-2 lg:py-10">
      {/* Hero */}
      <section className="relative">
        <div className="about-glow-drift absolute -right-8 top-0 h-40 w-40 rounded-full bg-emerald-200/40 blur-3xl" />
        <div className="about-glow-drift about-delay-2 absolute left-1/3 top-20 h-32 w-32 rounded-full bg-teal-200/30 blur-3xl" />

        <div className="relative grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <article className="space-y-7">
            <p className="scroll-reveal inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/80 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {t('about.eyebrow')}
            </p>
            <h1 className="scroll-reveal about-delay-1 max-w-3xl text-5xl font-black leading-[0.98] tracking-[-0.05em] text-slate-950 sm:text-6xl lg:text-7xl">
              {t('about.title')}
            </h1>
            <p className="scroll-reveal about-delay-2 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">
              {t('about.lead')}
            </p>

            <div className="scroll-reveal reveal-soft about-delay-3 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => openAuth('register')} className={primaryButton}>
                {t('about.hero.cta')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <Link to={{ pathname: '/', hash: '#features' }} className={secondaryButton}>
                {t('about.hero.secondaryCta')}
              </Link>
            </div>
          </article>

          <div className="scroll-reveal reveal-right about-delay-2">
            <article className="about-panel-float relative overflow-hidden rounded-[2.2rem] bg-[linear-gradient(135deg,#064e3b_0%,#0f766e_60%,#115e59_100%)] p-7 text-white shadow-[0_30px_80px_rgba(6,78,59,0.3)] sm:p-9">
              <div className="about-glow-drift absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-300/25 blur-3xl" />
              <div className="relative">
                <p className="text-xs font-black uppercase tracking-[0.28em] text-emerald-200">{t('about.panel.eyebrow')}</p>
                <h2 className="mt-4 max-w-sm text-3xl font-black tracking-tight sm:text-4xl">{t('about.panel.title')}</h2>

                <div className="mt-7 space-y-4 border-t border-white/15 pt-6">
                  <p className="text-sm leading-7 text-emerald-50/85">{t('about.panel.body1')}</p>
                  <p className="text-sm leading-7 text-emerald-50/85">{t('about.panel.body2')}</p>
                </div>

                <ul className="mt-7 grid gap-2.5">
                  {panelPoints.map(({ key, icon: Icon }) => (
                    <li
                      key={key}
                      className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur"
                    >
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/15 text-emerald-100">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      {t(key)}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Mission and why */}
      <section className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        {missionCards.map(({ label, body, icon: Icon }, index) => (
          <div key={label} className={`scroll-reveal reveal-soft about-delay-${index + 1}`}>
            <article className="about-value-card flex h-full gap-5 rounded-[1.75rem] border border-slate-200/80 bg-white/90 p-7 shadow-[0_12px_30px_rgba(15,23,42,0.04)] sm:p-8">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(135deg,#dcfce7_0%,#ccfbf1_100%)] text-emerald-700">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-black uppercase tracking-[0.24em] text-emerald-700">{t(label)}</p>
                <p className="mt-3 text-lg leading-8 text-slate-700 sm:text-xl sm:leading-9">{t(body)}</p>
              </div>
            </article>
          </div>
        ))}
      </section>

      {/* Core values */}
      <section className="relative">
        <div className="max-w-2xl">
          <p className="scroll-reveal text-xs font-black uppercase tracking-[0.3em] text-emerald-700">{t('about.values.eyebrow')}</p>
          <h2 className="scroll-reveal about-delay-1 mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
            {t('about.values.title')}
          </h2>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-3 lg:gap-6">
          {coreValues.map(({ key, icon: Icon }, index) => (
            <div key={key} className={`scroll-reveal reveal-soft h-full about-delay-${index + 1}`}>
              <article className="about-value-card flex h-full flex-col rounded-[1.75rem] border border-slate-200/80 bg-white/90 p-7 shadow-[0_12px_30px_rgba(15,23,42,0.04)]">
                <div className="flex items-center justify-between gap-4">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[linear-gradient(135deg,#dcfce7_0%,#ccfbf1_100%)] text-emerald-700">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-black tracking-[0.28em] text-slate-300 tabular-nums">0{index + 1}</span>
                </div>
                <h3 className="mt-6 text-xl font-black tracking-tight text-slate-950">{t(`${key}.title`)}</h3>
                <p className="mt-3 text-base leading-7 text-slate-600">{t(`${key}.description`)}</p>
              </article>
            </div>
          ))}
        </div>
      </section>

      {/* Call to action */}
      <section className="scroll-reveal reveal-soft relative overflow-hidden rounded-[2.2rem] border border-emerald-100 bg-[linear-gradient(135deg,#ecfdf5_0%,#f0fdfa_100%)] p-8 shadow-[0_24px_60px_rgba(15,118,110,0.1)] sm:p-12">
        <div className="about-glow-drift absolute -right-10 -top-10 h-48 w-48 rounded-full bg-emerald-200/50 blur-3xl" />
        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700">
              <CircleCheck className="h-4 w-4" aria-hidden="true" />
              {t('footer.tagline')}
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">{t('about.cta.title')}</h2>
            <p className="mt-3 text-base leading-8 text-slate-600 sm:text-lg">{t('about.cta.lead')}</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
            <button type="button" onClick={() => openAuth('register')} className={primaryButton}>
              {t('about.cta.primary')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => openAuth('login')} className={secondaryButton}>
              {t('about.cta.secondary')}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
