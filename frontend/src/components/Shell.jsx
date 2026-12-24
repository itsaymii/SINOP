import { useEffect, useState } from 'react'
import { ArrowUp, Languages } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'

import logo from '../assets/logo.webp'
import { AuthModal } from './AuthModal'
import { NotificationBell } from './NotificationBell'
import { authenticatedNavItems, navItems } from '../data/siteContent'
import { QuickAdd } from './QuickAdd'
import { LANGUAGES, useLanguage } from '../i18n/LanguageContext'

const shellBackground = {
  backgroundImage:
    'radial-gradient(circle at top left, rgba(16, 185, 129, 0.12), transparent 20%), radial-gradient(circle at 80% 5%, rgba(148, 163, 184, 0.12), transparent 22%), linear-gradient(180deg, #fbfdff 0%, #f4f8fb 48%, #edf3f7 100%)',
}

export function Shell({ children, authToken, isAuthenticated, currentUser, onLogout, authModalMode, onOpenAuthModal, onCloseAuthModal, onAuthenticate, onSwitchAuthMode, onChangeAuthMode, authModalSuccessMessage, authModalInitialEmail }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false)
  const location = useLocation()
  const { language, setLanguage, t } = useLanguage()
  const activeNavItems = isAuthenticated ? authenticatedNavItems : navItems

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the menus after moving to another page
    setIsMenuOpen(false)
    setIsProfileMenuOpen(false)
  }, [location.pathname])

  // Footer links can point to a section (for example /#features), so scroll there, or to the top on a new page.
  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1))
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }

    window.scrollTo({ top: 0 })
  }, [location.pathname, location.hash])

  function toggleMenu() {
    setIsMenuOpen((previous) => !previous)
  }

  function openAuth(mode) {
    setIsMenuOpen(false)
    onOpenAuthModal(mode)
  }

  function toggleProfileMenu() {
    setIsProfileMenuOpen((previous) => !previous)
  }

  function handleLogout() {
    setIsProfileMenuOpen(false)
    setIsMenuOpen(false)
    onLogout()
  }

  const profileLabel = currentUser?.full_name || currentUser?.email || t('shell.profile')
  const profileInitial = profileLabel.trim().charAt(0).toUpperCase() || 'P'

  return (
    <div className="min-h-screen overflow-x-clip text-slate-900" style={shellBackground}>
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-5 py-5 sm:px-8 lg:px-10">
        <header className="sticky top-5 z-20 rounded-[1.9rem] border border-emerald-500/15 bg-white/72 px-5 py-4 shadow-[0_20px_70px_rgba(15,23,42,0.12)] backdrop-blur-xl">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center justify-between gap-4">
              <Link to="/" className="text-slate-900 no-underline">
                <img src={logo} alt={t('shell.logoAlt')} className="h-11 w-auto object-contain sm:h-14" />
              </Link>

              <div className="flex items-center gap-2 xl:hidden">
                {isAuthenticated ? <NotificationBell authToken={authToken} /> : null}
              <button
                type="button"
                onClick={toggleMenu}
                aria-expanded={isMenuOpen}
                aria-controls="mobile-navigation"
                aria-label={isMenuOpen ? t('shell.closeMenu') : t('shell.openMenu')}
                className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 xl:hidden"
              >
                <span className="sr-only">{t('shell.menu')}</span>
                <span className="flex w-5 flex-col gap-1.5">
                  <span
                    className={`block h-0.5 w-full rounded-full bg-current transition ${isMenuOpen ? 'translate-y-2 rotate-45' : ''}`}
                  />
                  <span
                    className={`block h-0.5 w-full rounded-full bg-current transition ${isMenuOpen ? 'opacity-0' : ''}`}
                  />
                  <span
                    className={`block h-0.5 w-full rounded-full bg-current transition ${isMenuOpen ? '-translate-y-2 -rotate-45' : ''}`}
                  />
                </span>
              </button>
              </div>
            </div>

            <nav className="hidden flex-wrap items-center gap-2 xl:flex xl:flex-1 xl:justify-center">
              {activeNavItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `rounded-full px-4 py-2 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-emerald-500/10 text-emerald-900 shadow-[0_14px_30px_rgba(16,185,129,0.08)] ring-1 ring-emerald-300/30'
                        : 'text-slate-600 hover:bg-emerald-50 hover:text-slate-950'
                    }`
                  }
                >
                  {t(item.labelKey)}
                </NavLink>
              ))}
            </nav>

            <div className="hidden flex-wrap items-center gap-2 xl:flex xl:justify-end">
              {isAuthenticated ? <NotificationBell authToken={authToken} /> : null}
              {isAuthenticated ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={toggleProfileMenu}
                    aria-label={t('shell.openProfileMenu')}
                    className="inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-emerald-200/70 bg-[linear-gradient(135deg,#ecfdf5_0%,#d1fae5_100%)] text-sm font-black text-emerald-900 shadow-[0_14px_30px_rgba(16,185,129,0.14)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_36px_rgba(16,185,129,0.18)]"
                  >
                    <span className="sr-only">{t('shell.profile')}</span>
                    <span className="relative flex h-full w-full items-center justify-center">
                      <span className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.95),transparent_48%)]" />
                      <span className="absolute bottom-0 h-6 w-6 rounded-full bg-emerald-900/10 blur-md" />
                      <span className="relative grid h-8 w-8 place-items-center rounded-full border border-white/70 bg-white/70 text-xs font-black text-emerald-900">
                        {profileInitial}
                      </span>
                    </span>
                  </button>

                  {isProfileMenuOpen ? (
                    <div className="absolute right-0 top-[calc(100%+0.75rem)] w-56 rounded-[1.6rem] border border-slate-200 bg-white p-2 shadow-[0_24px_60px_rgba(15,23,42,0.14)]">
                      <div className="rounded-2xl bg-slate-50 px-4 py-3">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{t('shell.profile')}</p>
                        <p className="mt-2 truncate text-sm font-bold text-slate-900">{profileLabel}</p>
                      </div>
                      <Link
                        to="/settings"
                        className="mt-1 block rounded-2xl px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-900"
                      >
                        {t('shell.profileSettings')}
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 block w-full rounded-2xl px-4 py-3 text-left text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                      >
                        {t('shell.logout')}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => openAuth('login')}
                    className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold tracking-[0.01em] text-slate-700 transition hover:bg-slate-50"
                  >
                    {t('shell.login')}
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuth('register')}
                    className="rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-4 py-2 text-sm font-bold tracking-[0.01em] text-white shadow-[0_14px_30px_rgba(16,185,129,0.16)] transition hover:-translate-y-0.5"
                  >
                    {t('shell.signup')}
                  </button>
                </>
              )}
            </div>

            <div
              id="mobile-navigation"
              className={`${isMenuOpen ? 'grid' : 'hidden'} gap-5 border-t border-slate-200 pt-4 xl:hidden`}
            >
              <nav className="grid gap-2">
                {activeNavItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-emerald-500/10 text-emerald-900 shadow-[0_14px_30px_rgba(16,185,129,0.08)] ring-1 ring-emerald-300/30'
                          : 'bg-white/75 text-slate-600 hover:bg-emerald-50 hover:text-slate-950'
                      }`
                    }
                  >
                    {t(item.labelKey)}
                  </NavLink>
                ))}
              </nav>

              <div className="grid gap-2 sm:grid-cols-2">
                {isAuthenticated ? (
                  <div className="sm:col-span-2 rounded-[1.6rem] border border-slate-200 bg-white/90 p-3 shadow-[0_14px_30px_rgba(15,23,42,0.06)]">
                    <button
                      type="button"
                      onClick={toggleProfileMenu}
                      className="flex w-full items-center justify-between rounded-2xl px-2 py-2 text-left transition hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-emerald-200/70 bg-[linear-gradient(135deg,#ecfdf5_0%,#d1fae5_100%)] text-emerald-900 shadow-[0_12px_25px_rgba(16,185,129,0.12)]">
                          <span className="grid h-7 w-7 place-items-center rounded-full border border-white/70 bg-white/80 text-xs font-black text-emerald-900">
                            {profileInitial}
                          </span>
                        </span>
                        <div>
                          <p className="text-sm font-bold text-slate-900">{t('shell.profile')}</p>
                          <p className="max-w-32 truncate text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{profileLabel}</p>
                        </div>
                      </div>
                      <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{t('shell.menu')}</span>
                    </button>

                    {isProfileMenuOpen ? (
                      <div className="mt-2 grid gap-2">
                        <Link
                          to="/settings"
                          className="rounded-2xl px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-900"
                        >
                          {t('shell.profileSettings')}
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="rounded-2xl px-4 py-3 text-left text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                        >
                          {t('shell.logout')}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuth('login')}
                      className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-3 text-sm font-bold tracking-[0.01em] text-slate-700 transition hover:bg-slate-50"
                    >
                      {t('shell.login')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuth('register')}
                      className="inline-flex items-center justify-center rounded-full bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] px-4 py-3 text-sm font-bold tracking-[0.01em] text-white shadow-[0_14px_30px_rgba(16,185,129,0.16)] transition hover:-translate-y-0.5"
                    >
                      {t('shell.signup')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 px-1 py-8 sm:px-2 lg:px-3">{children}</div>

        {authModalMode ? (
          <AuthModal
            mode={authModalMode}
            onAuthenticate={onAuthenticate}
            onClose={onCloseAuthModal}
            onSwitchMode={onSwitchAuthMode}
            onChangeMode={onChangeAuthMode}
            successMessage={authModalSuccessMessage}
            initialEmail={authModalInitialEmail}
          />
        ) : null}

        {isAuthenticated && currentUser ? <QuickAdd authToken={authToken} userId={currentUser.id} /> : null}

        <footer className="mt-auto pt-10">
          <div className="relative overflow-hidden rounded-[2rem] border border-emerald-500/15 bg-white/80 px-6 py-10 shadow-[0_20px_70px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:px-10">
            <div className="about-glow-drift absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-200/40 blur-3xl" />

            <div className="relative grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.8fr_1.2fr]">
              <div className="space-y-4">
                <Link to="/" className="inline-block">
                  <img src={logo} alt={t('shell.logoAlt')} className="h-12 w-auto object-contain" />
                </Link>
                <p className="text-base font-bold text-emerald-800">{t('footer.tagline')}</p>
                <p className="max-w-sm text-sm leading-7 text-slate-600">{t('footer.description')}</p>
              </div>

              <nav aria-label={t('footer.explore')}>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">{t('footer.explore')}</p>
                <ul className="mt-4 space-y-3 text-sm font-semibold text-slate-600">
                  <li>
                    <Link to="/" className="transition hover:text-emerald-700">
                      {t('nav.home')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/about" className="transition hover:text-emerald-700">
                      {t('nav.about')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="transition hover:text-emerald-700">
                      {t('nav.contact')}
                    </Link>
                  </li>
                  <li>
                    <Link to={{ pathname: '/', hash: '#features' }} className="transition hover:text-emerald-700">
                      {t('footer.features')}
                    </Link>
                  </li>
                  <li>
                    <Link to={{ pathname: '/', hash: '#how-it-works' }} className="transition hover:text-emerald-700">
                      {t('footer.howItWorks')}
                    </Link>
                  </li>
                </ul>
              </nav>

              <nav aria-label={t('footer.account')}>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">{t('footer.account')}</p>
                <ul className="mt-4 space-y-3 text-sm font-semibold text-slate-600">
                  {isAuthenticated ? (
                    <>
                      {authenticatedNavItems.map((item) => (
                        <li key={item.to}>
                          <Link to={item.to} className="transition hover:text-emerald-700">
                            {t(item.labelKey)}
                          </Link>
                        </li>
                      ))}
                      <li>
                        <Link to="/settings" className="transition hover:text-emerald-700">
                          {t('nav.settings')}
                        </Link>
                      </li>
                    </>
                  ) : (
                    <>
                      <li>
                        <button type="button" onClick={() => openAuth('login')} className="font-semibold transition hover:text-emerald-700">
                          {t('shell.login')}
                        </button>
                      </li>
                      <li>
                        <button type="button" onClick={() => openAuth('register')} className="font-semibold transition hover:text-emerald-700">
                          {t('shell.signup')}
                        </button>
                      </li>
                    </>
                  )}
                </ul>
              </nav>

              <div>
                <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.22em] text-slate-400">
                  <Languages className="h-4 w-4" aria-hidden="true" />
                  {t('footer.language')}
                </p>
                <p className="mt-4 text-sm leading-6 text-slate-600">{t('footer.languageHint')}</p>
                <div
                  role="group"
                  aria-label={t('footer.languageGroup')}
                  className="mt-4 inline-flex rounded-full border border-slate-200 bg-slate-50 p-1"
                >
                  {LANGUAGES.map((option) => {
                    const isActive = option.code === language
                    return (
                      <button
                        key={option.code}
                        type="button"
                        lang={option.htmlLang}
                        aria-pressed={isActive}
                        onClick={() => setLanguage(option.code)}
                        className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                          isActive
                            ? 'bg-[linear-gradient(135deg,#16a34a_0%,#0f766e_100%)] text-white shadow-[0_10px_24px_rgba(15,118,110,0.25)]'
                            : 'text-slate-600 hover:text-slate-950'
                        }`}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="relative mt-10 flex flex-col gap-3 border-t border-slate-200/80 pt-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
              <p>{t('footer.rights', { year: new Date().getFullYear() })}</p>
              <nav aria-label={t('footer.legal')} className="flex flex-wrap gap-x-5 gap-y-2 font-semibold text-slate-600">
                <Link to="/privacy" className="transition hover:text-emerald-700">
                  {t('footer.privacy')}
                </Link>
                <Link to="/terms" className="transition hover:text-emerald-700">
                  {t('footer.terms')}
                </Link>
              </nav>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-2 self-start font-semibold text-slate-600 transition hover:text-emerald-700 sm:self-auto"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
                {t('footer.backToTop')}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
