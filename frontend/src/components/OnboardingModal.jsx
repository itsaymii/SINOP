import { useState } from 'react'

import { useLanguage } from '../i18n/LanguageContext'
import { completeOnboarding } from '../lib/finance'
import { cleanAmount, errorText } from '../lib/forms'
import { INSTITUTIONS } from '../lib/institutions'
import { InstitutionPicker } from './InstitutionPicker'

const fieldClass =
  'w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-400'

// First-run setup: where the money is kept, how much the pay is and how often it comes.
export function OnboardingModal({ authToken, onDone }) {
  const { t } = useLanguage()
  const [step, setStep] = useState(1)
  const [picked, setPicked] = useState(['cash'])
  const [balances, setBalances] = useState({})
  const [income, setIncome] = useState('')
  const [schedule, setSchedule] = useState('semi_monthly')
  const [goal, setGoal] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function toggle(item) {
    setPicked((current) => (current.includes(item.key) ? current.filter((key) => key !== item.key) : [...current, item.key]))
  }

  async function submit(payload) {
    setSaving(true)
    setError('')
    try {
      const response = await completeOnboarding(authToken, payload)
      onDone(response.user)
    } catch (requestError) {
      setError(errorText(requestError, t))
      setSaving(false)
    }
  }

  function finish() {
    const accounts = INSTITUTIONS.filter((item) => picked.includes(item.key)).map((item) => ({
      name: item.name,
      account_type: item.type,
      institution: item.key,
      balance: cleanAmount(balances[item.key]) || '0',
    }))
    submit({
      accounts,
      monthly_income: cleanAmount(income) || null,
      pay_schedule: schedule,
      monthly_budget_goal: cleanAmount(goal) || null,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-6">
      <div role="dialog" aria-modal="true" aria-labelledby="onboarding-title" className="max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] bg-white p-6 shadow-2xl sm:rounded-[2rem] sm:p-8">
        <p className="text-xs font-black uppercase tracking-[0.24em] text-emerald-700">{t('fx.onboarding.step', { step, total: 2 })}</p>

        {step === 1 ? (
          <>
            <h2 id="onboarding-title" className="mt-3 text-2xl font-black tracking-tight text-slate-950">{t('fx.onboarding.whereTitle')}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{t('fx.onboarding.whereHint')}</p>
            <div className="mt-5">
              <InstitutionPicker multiple selected={picked} onPick={toggle} />
            </div>
            {picked.length ? (
              <div className="mt-6 space-y-3">
                <p className="text-sm font-semibold text-slate-800">{t('fx.onboarding.balances')}</p>
                {INSTITUTIONS.filter((item) => picked.includes(item.key)).map((item) => (
                  <label key={item.key} className="flex items-center gap-3">
                    <span className="w-28 shrink-0 text-sm font-semibold text-slate-700">{item.name}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0"
                      value={balances[item.key] || ''}
                      onChange={(event) => setBalances((current) => ({ ...current, [item.key]: event.target.value }))}
                      className={fieldClass}
                      aria-label={t('fx.onboarding.balanceOf', { name: item.name })}
                    />
                  </label>
                ))}
              </div>
            ) : null}
          </>
        ) : (
          <>
            <h2 id="onboarding-title" className="mt-3 text-2xl font-black tracking-tight text-slate-950">{t('fx.onboarding.payTitle')}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{t('fx.onboarding.payHint')}</p>
            <label className="mt-5 block">
              <span className="text-sm font-semibold text-slate-800">{t('fx.onboarding.income')}</span>
              <input type="text" inputMode="decimal" placeholder="25,000" value={income} onChange={(event) => setIncome(event.target.value)} className={`${fieldClass} mt-2`} />
            </label>
            <fieldset className="mt-5">
              <legend className="text-sm font-semibold text-slate-800">{t('fx.onboarding.schedule')}</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {['semi_monthly', 'monthly'].map((value) => (
                  <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${schedule === value ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200'}`}>
                    <input type="radio" name="schedule" value={value} checked={schedule === value} onChange={() => setSchedule(value)} className="mt-1" />
                    <span>
                      <span className="block text-sm font-bold text-slate-900">{t(`fx.schedule.${value}`)}</span>
                      <span className="block text-xs text-slate-500">{t(`fx.schedule.${value}Hint`)}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="mt-5 block">
              <span className="text-sm font-semibold text-slate-800">{t('fx.onboarding.goal')}</span>
              <input type="text" inputMode="decimal" placeholder="18,000" value={goal} onChange={(event) => setGoal(event.target.value)} className={`${fieldClass} mt-2`} />
              <span className="mt-1 block text-xs text-slate-500">{t('fx.onboarding.goalHint')}</span>
            </label>
          </>
        )}

        {error ? <p className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <button type="button" disabled={saving} onClick={() => submit({ skip: true })} className="text-sm font-semibold text-slate-500 underline underline-offset-4 hover:text-slate-800">
            {t('fx.onboarding.skip')}
          </button>
          <div className="flex gap-3">
            {step === 2 ? (
              <button type="button" onClick={() => setStep(1)} className="rounded-full border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700">
                {t('fx.common.back')}
              </button>
            ) : null}
            <button
              type="button"
              disabled={saving}
              onClick={() => (step === 1 ? setStep(2) : finish())}
              className="rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-6 py-3 text-sm font-black text-white disabled:opacity-60"
            >
              {step === 1 ? t('fx.common.next') : saving ? t('fx.common.saving') : t('fx.onboarding.finish')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
