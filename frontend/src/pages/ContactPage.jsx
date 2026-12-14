import { useState } from 'react'

import { useLanguage } from '../i18n/LanguageContext'
import { submitFeedback } from '../lib/finance'

export function ContactPage({ authToken, currentUser }) {
  const { t } = useLanguage()
  const [email, setEmail] = useState(currentUser?.email || '')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState(null)
  const [isSending, setIsSending] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setStatus(null)

    if (!email.trim() || !message.trim()) {
      setStatus({ type: 'error', text: t('contact.required') })
      return
    }

    setIsSending(true)
    try {
      await submitFeedback({ email: email.trim(), message: message.trim() }, authToken)
      setMessage('')
      setStatus({ type: 'success', text: t('contact.sent') })
    } catch (err) {
      setStatus({
        type: 'error',
        text: err.status === 429 ? t('contact.tooMany') : err.payload?.message?.[0] || t('contact.error'),
      })
    } finally {
      setIsSending(false)
    }
  }

  return (
    <section className="relative mx-auto max-w-3xl px-1 py-4 sm:px-2 lg:px-0">
      <div className="about-glow-drift absolute -left-8 top-4 h-32 w-32 rounded-full bg-cyan-200/30 blur-3xl" />
      <div className="about-glow-drift about-delay-2 absolute -right-6 bottom-6 h-28 w-28 rounded-full bg-slate-200/35 blur-3xl" />

      <article className="relative overflow-hidden rounded-[2.2rem] border border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.96)_0%,rgba(247,250,252,0.92)_100%)] px-6 py-8 shadow-[0_20px_60px_rgba(15,23,42,0.06)] sm:px-8 sm:py-10 lg:px-12">
        <div className="text-center">
          <p className="text-xs font-black uppercase tracking-[0.3em] text-cyan-700">{t('contact.eyebrow')}</p>
          <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">{t('contact.title')}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">{t('contact.lead')}</p>
        </div>

        <form onSubmit={handleSubmit} className="mx-auto mt-10 max-w-xl space-y-5 text-left">
          <label className="block space-y-2">
            <span className="text-sm font-semibold text-slate-800">{t('contact.email')}</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t('contact.emailPlaceholder')}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-semibold text-slate-800">{t('contact.message')}</span>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={2000}
              placeholder={t('contact.messagePlaceholder')}
              className="h-40 w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600"
            />
          </label>

          {status ? (
            <div
              role="status"
              className={`rounded-2xl px-4 py-3 text-sm font-medium ${
                status.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
              }`}
            >
              {status.text}
            </div>
          ) : null}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSending}
              className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSending ? t('contact.sending') : t('contact.send')}
            </button>
          </div>
        </form>
      </article>
    </section>
  )
}
