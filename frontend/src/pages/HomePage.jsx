import {
  ArrowLeftRight,
  ArrowRight,
  ChartLine,
  ChartPie,
  CircleCheck,
  CreditCard,
  HandCoins,
  Landmark,
  Lock,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Smartphone,
  Tags,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'

import { useScrollReveal } from '../hooks/useScrollReveal'
import { useLanguage } from '../i18n/LanguageContext'

// Everything shown in the preview cards below is sample data for illustration only.
const previewAccounts = [
  { nameKey: 'home.preview.cashWallet', typeKey: 'home.preview.typeWallet', amount: 3200, icon: Wallet, tone: 'bg-emerald-50 text-emerald-700' },
  { nameKey: 'home.preview.savings', typeKey: 'home.preview.typeSavings', amount: 52000, icon: PiggyBank, tone: 'bg-teal-50 text-teal-700' },
  { nameKey: 'home.preview.creditCard', typeKey: 'home.preview.typeCredit', amount: -6950, icon: CreditCard, tone: 'bg-rose-50 text-rose-600' },
]

const previewTrend = [38, 52, 44, 66, 48, 72, 58]

const previewCategories = [
  { labelKey: 'home.donut.food', share: 32, color: '#10b981' },
  { labelKey: 'home.donut.bills', share: 22, color: '#0f766e' },
  { labelKey: 'home.donut.transport', share: 18, color: '#84cc16' },
  { labelKey: 'home.donut.shopping', share: 12, color: '#f59e0b' },
  { labelKey: 'home.donut.others', share: 16, color: '#cbd5e1' },
]

const accountTypes = [
  { labelKey: 'home.accounts.cash', icon: Wallet },
  { labelKey: 'home.accounts.savings', icon: PiggyBank },
  { labelKey: 'home.accounts.credit', icon: CreditCard },
  { labelKey: 'home.accounts.loans', icon: Landmark },
  { labelKey: 'home.accounts.transfers', icon: ArrowLeftRight },
]

const features = [
  { icon: HandCoins, key: 'home.features.netBalance' },
  { icon: Receipt, key: 'home.features.logging' },
  { icon: ChartPie, key: 'home.features.breakdown' },
  { icon: ChartLine, key: 'home.features.trends' },
  { icon: Target, key: 'home.features.budget' },
  { icon: Tags, key: 'home.features.categories' },
]

const steps = [
  { key: 'home.steps.accounts' },
  { key: 'home.steps.record' },
  { key: 'home.steps.review' },
]

const trustPoints = [
  { icon: ShieldCheck, key: 'home.trust.signIn' },
  { icon: Lock, key: 'home.trust.noBank' },
  { icon: Smartphone, key: 'home.trust.devices' },
]

function formatPeso(value) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value)
}

function openAuth(mode) {
  window.dispatchEvent(new CustomEvent('sinop:open-auth', { detail: mode }))
}

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-6 py-3 text-sm font-bold tracking-[0.01em] text-white shadow-[0_18px_40px_rgba(15,118,110,0.28)] transition hover:-translate-y-0.5 hover:shadow-[0_22px_46px_rgba(15,118,110,0.34)]'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white/85 px-6 py-3 text-sm font-bold tracking-[0.01em] text-slate-700 shadow-[0_12px_30px_rgba(15,23,42,0.05)] transition hover:-translate-y-0.5 hover:bg-white'

function AppPreview() {
  const { t } = useLanguage()
  const netBalance = previewAccounts.reduce((total, account) => total + account.amount, 0)
  const budget = 20000
  const spent = 14400
  const budgetUsed = Math.round((spent / budget) * 100)

  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="money-glow absolute -inset-6 rounded-[3rem]" />

      <div className="relative rounded-[2rem] border border-white/70 bg-white/90 p-5 shadow-[0_40px_90px_rgba(15,23,42,0.16)] backdrop-blur-xl sm:p-6">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">{t('home.preview.netBalance')}</p>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-slate-500">
            {t('home.preview.sampleData')}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-end gap-3">
          <p className="text-4xl font-black tracking-tight text-slate-950 tabular-nums">{formatPeso(netBalance)}</p>
          <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            {t('home.preview.thisMonth', { amount: formatPeso(6420) })}
          </span>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t('home.preview.spendingTrend')}</span>
            <span>{t('home.preview.last7Days')}</span>
          </div>
          <div className="mt-3 flex h-20 items-end gap-2" aria-hidden="true">
            {previewTrend.map((height, index) => (
              <div
                key={index}
                className={`money-bar flex-1 rounded-t-lg ${index === previewTrend.length - 2 ? 'bg-[linear-gradient(180deg,#34d399_0%,#0f766e_100%)]' : 'bg-emerald-200/80'}`}
                style={{ height: `${height}%`, animationDelay: `${index * 70}ms` }}
              />
            ))}
          </div>
        </div>

        <ul className="mt-5 space-y-2.5">
          {previewAccounts.map((account) => {
            const Icon = account.icon
            return (
              <li key={account.nameKey} className="flex items-center justify-between rounded-2xl px-1 py-1">
                <div className="flex items-center gap-3">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${account.tone}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{t(account.nameKey)}</p>
                    <p className="text-xs font-medium text-slate-500">{t(account.typeKey)}</p>
                  </div>
                </div>
                <p className={`text-sm font-bold tabular-nums ${account.amount < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                  {account.amount < 0 ? '−' : ''}
                  {formatPeso(Math.abs(account.amount))}
                </p>
              </li>
            )
          })}
        </ul>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-bold text-slate-900">{t('home.preview.monthlyBudget')}</span>
            <span className="font-semibold text-slate-500 tabular-nums">
              {formatPeso(spent)} / {formatPeso(budget)}
            </span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="money-progress h-full rounded-full bg-[linear-gradient(90deg,#34d399_0%,#0f766e_100%)]"
              style={{ width: `${budgetUsed}%` }}
            />
          </div>
          <p className="mt-2 text-xs font-medium text-slate-500">
            {t('home.preview.budgetUsed', { percent: budgetUsed, amount: formatPeso(budget - spent) })}
          </p>
        </div>
      </div>

      <div className="money-float absolute -left-4 top-24 hidden rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-[0_20px_45px_rgba(15,23,42,0.14)] sm:block lg:-left-14">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-slate-500">{t('home.preview.salary')}</p>
            <p className="text-sm font-black text-emerald-700 tabular-nums">+{formatPeso(25000)}</p>
          </div>
        </div>
      </div>

      <div className="money-float money-float-delay absolute -right-4 bottom-28 hidden rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-[0_20px_45px_rgba(15,23,42,0.14)] sm:block lg:-right-12">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-50 text-rose-600">
            <TrendingDown className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-slate-500">{t('home.preview.groceries')}</p>
            <p className="text-sm font-black text-rose-600 tabular-nums">−{formatPeso(1250)}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function CategoryDonut() {
  const { t } = useLanguage()
  const stops = previewCategories
    .map((category, index) => {
      const start = previewCategories.slice(0, index).reduce((total, item) => total + item.share, 0)
      return `${category.color} ${start}% ${start + category.share}%`
    })
    .join(', ')

  return (
    <div className="rounded-[2rem] border border-slate-200/80 bg-white/90 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:p-8">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-slate-900">{t('home.donut.title')}</p>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-slate-500">
          {t('home.preview.sampleData')}
        </span>
      </div>

      <div className="mt-6 grid items-center gap-8 sm:grid-cols-[auto_1fr]">
        <div
          className="relative mx-auto h-44 w-44 rounded-full"
          style={{ background: `conic-gradient(${stops})` }}
          role="img"
          aria-label={t('home.donut.aria')}
        >
          <div className="absolute inset-6 grid place-items-center rounded-full bg-white text-center">
            <div>
              <p className="text-xs font-semibold text-slate-500">{t('home.donut.spent')}</p>
              <p className="text-xl font-black text-slate-950 tabular-nums">{formatPeso(14400)}</p>
            </div>
          </div>
        </div>

        <ul className="space-y-3">
          {previewCategories.map((category) => (
            <li key={category.labelKey} className="flex items-center justify-between gap-4 text-sm">
              <span className="flex items-center gap-2.5 font-semibold text-slate-700">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: category.color }} />
                {t(category.labelKey)}
              </span>
              <span className="font-bold text-slate-900 tabular-nums">{category.share}%</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function HomePage() {
  const containerRef = useScrollReveal()
  const { t } = useLanguage()

  return (
    <div ref={containerRef} className="space-y-20 px-1 py-8 lg:space-y-28 lg:px-2 lg:py-12">
      {/* Hero */}
      <section className="relative">
        <div className="about-glow-drift absolute -left-10 top-6 h-40 w-40 rounded-full bg-emerald-200/40 blur-3xl" />
        <div className="about-glow-drift about-delay-2 absolute right-10 top-0 h-48 w-48 rounded-full bg-teal-200/30 blur-3xl" />

        <div className="relative grid gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="space-y-7">
            <p className="scroll-reveal inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/80 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {t('home.badge')}
            </p>

            <h1 className="scroll-reveal about-delay-1 max-w-2xl text-5xl font-black leading-[0.95] tracking-[-0.05em] text-slate-950 sm:text-6xl lg:text-7xl">
              {t('home.hero.titleStart')}{' '}
              <span className="bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] bg-clip-text text-transparent">
                {t('home.hero.titleHighlight')}
              </span>
              {t('home.hero.titleEnd')}
            </h1>

            <p className="scroll-reveal about-delay-2 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
              {t('home.hero.lead')}
            </p>

            <div className="scroll-reveal reveal-soft about-delay-3 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => openAuth('register')} className={primaryButton}>
                {t('home.hero.primaryCta')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => openAuth('login')} className={secondaryButton}>
                {t('home.hero.secondaryCta')}
              </button>
            </div>

            <ul className="scroll-reveal about-delay-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-slate-600">
              {[t('home.hero.check1'), t('home.hero.check2'), t('home.hero.check3')].map((point) => (
                <li key={point} className="inline-flex items-center gap-2">
                  <CircleCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div className="scroll-reveal reveal-right about-delay-2 py-4 lg:py-0">
            <AppPreview />
          </div>
        </div>
      </section>

      {/* Account types */}
      <section className="scroll-reveal reveal-soft rounded-[1.75rem] border border-slate-200/80 bg-white/70 px-5 py-5 shadow-[0_12px_30px_rgba(15,23,42,0.04)] sm:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-sm font-bold text-slate-900">{t('home.accounts.title')}</p>
          <ul className="flex flex-wrap gap-2.5">
            {accountTypes.map(({ labelKey, icon: Icon }) => (
              <li
                key={labelKey}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50/60 px-3.5 py-2 text-sm font-semibold text-emerald-900"
              >
                <Icon className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                {t(labelKey)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative">
        <div className="max-w-2xl">
          <p className="scroll-reveal text-xs font-black uppercase tracking-[0.3em] text-emerald-700">{t('home.features.eyebrow')}</p>
          <h2 className="scroll-reveal about-delay-1 mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
            {t('home.features.title')}
          </h2>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {features.map(({ icon: Icon, key }, index) => (
            <div key={key} className={`scroll-reveal reveal-soft h-full about-delay-${(index % 3) + 1}`}>
              <article className="about-value-card flex h-full flex-col rounded-[1.75rem] border border-slate-200/80 bg-white/90 p-7 shadow-[0_12px_30px_rgba(15,23,42,0.04)]">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[linear-gradient(135deg,#dcfce7_0%,#ccfbf1_100%)] text-emerald-700">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-6 text-xl font-black tracking-tight text-slate-950">{t(`${key}.title`)}</h3>
                <p className="mt-3 text-base leading-7 text-slate-600">{t(`${key}.description`)}</p>
              </article>
            </div>
          ))}
        </div>
      </section>

      {/* Insights spotlight */}
      <section className="grid gap-10 lg:grid-cols-2 lg:items-center">
        <div className="scroll-reveal reveal-left order-2 lg:order-1">
          <CategoryDonut />
        </div>

        <div className="order-1 space-y-5 lg:order-2">
          <p className="scroll-reveal text-xs font-black uppercase tracking-[0.3em] text-emerald-700">{t('home.insights.eyebrow')}</p>
          <h2 className="scroll-reveal about-delay-1 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
            {t('home.insights.title')}
          </h2>
          <p className="scroll-reveal about-delay-2 text-base leading-8 text-slate-600 sm:text-lg">
            {t('home.insights.lead')}
          </p>
          <ul className="scroll-reveal about-delay-3 space-y-3">
            {[t('home.insights.point1'), t('home.insights.point2'), t('home.insights.point3')].map((item) => (
              <li key={item} className="flex items-start gap-3 text-base font-semibold text-slate-700">
                <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works">
        <div className="max-w-2xl">
          <p className="scroll-reveal text-xs font-black uppercase tracking-[0.3em] text-emerald-700">{t('home.steps.eyebrow')}</p>
          <h2 className="scroll-reveal about-delay-1 mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
            {t('home.steps.title')}
          </h2>
        </div>

        <ol className="mt-10 grid gap-5 lg:grid-cols-3 lg:gap-6">
          {steps.map((step, index) => (
            <li key={step.key} className={`scroll-reveal reveal-soft about-delay-${index + 1}`}>
              <div className="relative h-full rounded-[1.75rem] border border-slate-200/80 bg-white/80 p-7">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-slate-950 text-base font-black text-white tabular-nums">
                  {index + 1}
                </span>
                <h3 className="mt-5 text-xl font-black tracking-tight text-slate-950">{t(`${step.key}.title`)}</h3>
                <p className="mt-2 text-base leading-7 text-slate-600">{t(`${step.key}.description`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Trust */}
      <section className="grid gap-6 md:grid-cols-3">
        {trustPoints.map(({ icon: Icon, key }, index) => (
          <div key={key} className={`scroll-reveal reveal-soft about-delay-${index + 1} flex gap-4`}>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-emerald-100 bg-white text-emerald-700 shadow-sm">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-black text-slate-950">{t(`${key}.title`)}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">{t(`${key}.description`)}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Final call to action */}
      <section className="scroll-reveal reveal-soft relative overflow-hidden rounded-[2.2rem] bg-[linear-gradient(135deg,#064e3b_0%,#0f766e_60%,#115e59_100%)] p-8 text-white shadow-[0_30px_80px_rgba(6,78,59,0.3)] sm:p-12">
        <div className="about-glow-drift absolute -right-10 -top-10 h-48 w-48 rounded-full bg-emerald-300/25 blur-3xl" />
        <div className="about-glow-drift about-delay-2 absolute -bottom-12 left-10 h-40 w-40 rounded-full bg-lime-200/15 blur-3xl" />

        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-bold text-emerald-200">{t('footer.tagline')}</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">{t('home.cta.title')}</h2>
            <p className="mt-4 text-base leading-8 text-emerald-50/85 sm:text-lg">
              {t('home.cta.lead')}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
            <button
              type="button"
              onClick={() => openAuth('register')}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-emerald-900 shadow-[0_18px_40px_rgba(0,0,0,0.18)] transition hover:-translate-y-0.5"
            >
              {t('home.cta.primary')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="inline-flex items-center justify-center rounded-full border border-white/30 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
            >
              {t('home.cta.secondary')}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
