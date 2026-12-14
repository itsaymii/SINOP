import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { useLocation } from 'react-router-dom'

import { useLanguage } from '../i18n/LanguageContext'
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../lib/finance'

export function NotificationBell({ authToken }) {
  const { t, language } = useLanguage()
  const location = useLocation()
  const [items, setItems] = useState([])
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef(null)

  const load = useCallback(async () => {
    if (!authToken) {
      return
    }
    try {
      const data = await fetchNotifications(authToken)
      setItems(Array.isArray(data) ? data : data?.results || [])
    } catch {
      // The bell stays as it was if notifications cannot be read right now.
    }
  }, [authToken])

  // Check again on every page change, which is also when due bills and budgets are looked at.
  useEffect(() => {
    let cancelled = false
    async function refresh() {
      if (!authToken) {
        return
      }
      try {
        const data = await fetchNotifications(authToken)
        if (!cancelled) {
          setItems(Array.isArray(data) ? data : data?.results || [])
        }
      } catch {
        // The bell stays as it was if notifications cannot be read right now.
      }
    }
    refresh()
    return () => {
      cancelled = true
    }
  }, [authToken, location.pathname])

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }
    function handleClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    function handleKey(event) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isOpen])

  const unread = items.filter((item) => !item.is_read).length

  async function handleRead(item) {
    if (item.is_read) {
      return
    }
    setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, is_read: true } : entry)))
    try {
      await markNotificationRead(authToken, item.id)
    } catch {
      load()
    }
  }

  async function handleReadAll() {
    setItems((current) => current.map((entry) => ({ ...entry, is_read: true })))
    try {
      await markAllNotificationsRead(authToken)
    } catch {
      load()
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-label={t('app.notifications.open')}
        aria-expanded={isOpen}
        className="relative inline-flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-emerald-50"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[0.65rem] font-black text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {isOpen ? (
        <div className="absolute right-0 z-30 mt-3 w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.15)]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <p className="text-sm font-black text-slate-950">{t('app.notifications.title')}</p>
              {unread > 0 ? <p className="text-xs text-slate-500">{t('app.notifications.unread', { count: unread })}</p> : null}
            </div>
            {unread > 0 ? (
              <button type="button" onClick={handleReadAll} className="text-xs font-bold text-emerald-700 hover:text-emerald-900">
                {t('app.notifications.markAllRead')}
              </button>
            ) : null}
          </div>
          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {items.length === 0 ? <p className="px-5 py-8 text-center text-sm text-slate-500">{t('app.notifications.empty')}</p> : null}
            {items.slice(0, 30).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleRead(item)}
                className={`block w-full px-5 py-4 text-left transition hover:bg-slate-50 ${item.is_read ? '' : 'bg-emerald-50/50'}`}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="text-sm font-bold text-slate-900">{item.title}</span>
                  {item.is_read ? null : <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />}
                </span>
                <span className="mt-1 block text-sm text-slate-600">{item.message}</span>
                <span className="mt-1 block text-xs text-slate-400">
                  {new Date(item.created_at).toLocaleDateString(language === 'tl' ? 'fil-PH' : 'en-PH', { month: 'short', day: 'numeric' })}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
