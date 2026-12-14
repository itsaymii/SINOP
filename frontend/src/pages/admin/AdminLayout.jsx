import { Languages, LogOut, Menu, X } from 'lucide-react'

import logo from '../../assets/logo.svg'
import { LANGUAGES, useLanguage } from '../../i18n/LanguageContext'
import { Avatar } from '../../components/ui'

const pageBackground = {
  backgroundImage:
    'radial-gradient(circle at top left, rgba(16, 185, 129, 0.12), transparent 22%), radial-gradient(circle at 85% 0%, rgba(148, 163, 184, 0.12), transparent 24%), linear-gradient(180deg, #fbfdff 0%, #f4f8fb 48%, #edf3f7 100%)',
}

function LanguageSwitch() {
  const { language, setLanguage, t } = useLanguage()
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1" role="group" aria-label={t('admin.layout.language')}>
      <Languages className="ml-2 h-4 w-4 text-slate-400" aria-hidden="true" />
      {LANGUAGES.map((item) => (
        <button
          key={item.code}
          type="button"
          onClick={() => setLanguage(item.code)}
          aria-pressed={language === item.code}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            language === item.code ? 'bg-emerald-500/10 text-emerald-900 ring-1 ring-emerald-300/40' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          {item.code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

function NavList({ items, active, onSelect }) {
  const { t } = useLanguage()
  return (
    <nav className="space-y-1" aria-label={t('admin.layout.menu')}>
      {items.map((item, index) => {
        const Icon = item.icon
        const isActive = item.key === active
        const heading = item.groupKey && item.groupKey !== items[index - 1]?.groupKey ? item.groupKey : null
        return (
          <div key={item.key}>
            {heading ? <p className="px-3.5 pb-1.5 pt-4 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-slate-400">{t(heading)}</p> : null}
            <button
              type="button"
              onClick={() => onSelect(item.key)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                isActive
                  ? 'bg-emerald-500/10 text-emerald-900 shadow-[0_14px_30px_rgba(16,185,129,0.08)] ring-1 ring-emerald-300/30'
                  : 'text-slate-600 hover:bg-emerald-50 hover:text-slate-950'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-emerald-700' : 'text-slate-400'}`} aria-hidden="true" />
              <span className="flex-1 truncate">{t(item.labelKey)}</span>
              {item.count ? (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{item.count}</span>
              ) : null}
            </button>
          </div>
        )
      })}
    </nav>
  )
}

function SidebarContent({ items, active, onSelect, currentUser, onLogout }) {
  const { t } = useLanguage()
  const name = currentUser?.full_name || currentUser?.email || ''
  return (
    <div className="flex h-full flex-col">
      <div className="px-2">
        <img src={logo} alt={t('shell.logoAlt')} className="h-11 w-auto object-contain" />
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">{t('admin.layout.console')}</p>
      </div>
      <div className="mt-6 flex-1 overflow-y-auto pr-1">
        <NavList items={items} active={active} onSelect={onSelect} />
      </div>
      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white/80 p-3">
        <div className="flex items-center gap-3">
          <Avatar name={name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
            <p className="text-xs text-slate-500">{currentUser?.is_superuser ? t('admin.layout.superuser') : t('admin.layout.admin')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {t('admin.layout.signOut')}
        </button>
      </div>
    </div>
  )
}

export function AdminLayout({ items, active, onSelect, currentUser, onLogout, mobileOpen, setMobileOpen, children }) {
  const { t } = useLanguage()
  const current = items.find((item) => item.key === active)

  function select(key) {
    onSelect(key)
    setMobileOpen(false)
  }

  return (
    <div className="min-h-screen text-slate-900" style={pageBackground}>
      <aside className="fixed inset-y-0 left-0 hidden w-72 border-r border-emerald-500/10 bg-white/75 px-4 py-6 backdrop-blur-xl lg:block">
        <SidebarContent items={items} active={active} onSelect={select} currentUser={currentUser} onLogout={onLogout} />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" aria-label={t('admin.layout.closeMenu')} onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-80 max-w-[85vw] bg-white px-4 py-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t('admin.layout.closeMenu')}
              className="absolute right-3 top-3 rounded-full p-2 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <SidebarContent items={items} active={active} onSelect={select} currentUser={currentUser} onLogout={onLogout} />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-emerald-500/10 bg-white/75 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={t('admin.layout.openMenu')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">{t('admin.layout.console')}</p>
                <p className="truncate text-sm font-semibold text-slate-900">{current ? t(current.labelKey) : ''}</p>
              </div>
            </div>
            <LanguageSwitch />
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  )
}

export function AdminLanguageSwitch() {
  return <LanguageSwitch />
}
