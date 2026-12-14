import { useState } from 'react'
import { Eye, EyeOff, LockKeyhole } from 'lucide-react'

import { useLanguage } from '../i18n/LanguageContext'

export const inputClass =
  'w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-400 focus:bg-emerald-50/40 focus:ring-4 focus:ring-emerald-500/10'

export function Field({ label, icon: Icon, action, children }) {
  // The action (for example "Forgot password?") sits outside the label, so clicking the label still focuses the input.
  return (
    <div className="relative">
      <label className="block space-y-2">
        <span className="block text-sm font-semibold text-slate-800">{label}</span>
        <span className="relative block">
          <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          {children}
        </span>
      </label>
      {action ? <div className="absolute right-0 top-0">{action}</div> : null}
    </div>
  )
}

export function PasswordField({ label, value, onChange, autoComplete, action }) {
  const { t } = useLanguage()
  const [isVisible, setIsVisible] = useState(false)
  const toggleLabel = isVisible ? t('auth.hidePassword') : t('auth.showPassword')

  return (
    <Field label={label} icon={LockKeyhole} action={action}>
      <input
        type={isVisible ? 'text' : 'password'}
        placeholder="........"
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        className={`${inputClass} pr-14`}
      />
      <button
        type="button"
        onClick={() => setIsVisible((current) => !current)}
        aria-label={toggleLabel}
        aria-pressed={isVisible}
        title={toggleLabel}
        className="absolute inset-y-0 right-2 my-auto inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
      >
        {isVisible ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
      </button>
    </Field>
  )
}
