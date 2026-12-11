import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/store.jsx'
import { useI18n } from '../lib/i18n.jsx'
import { Icon } from './ui.jsx'

function Wordmark({ settings }) {
  return (
    <Link to="/" className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-600 text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M12 3l8 4.5v9L12 21 4 16.5v-9L12 3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 8l4 2.2v4.4L12 17l-4-2.4v-4.4L12 8z" fill="currentColor" opacity="0.9" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-tight text-ink-900 sm:text-base">{settings.platformName}</span>
        <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-600">
          {settings.platformSubtitle}
        </span>
      </span>
    </Link>
  )
}

function LanguageSelect({ compact = false }) {
  const { lang, setLang, languages } = useI18n()
  return (
    <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
      <Icon name="globe" className="h-4 w-4" />
      <select
        value={lang}
        onChange={(event) => setLang(event.target.value)}
        aria-label="Interface language"
        className={`rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 ${
          compact ? '' : 'sm:px-2.5'
        }`}
      >
        {languages.map((language) => (
          <option key={language.code} value={language.code}>
            {language.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function Layout() {
  const { user, settings, logout } = useAuth()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  const links = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/departments', label: t('nav.departments') },
    { to: '/courses', label: t('nav.courses') },
    { to: '/ai-teacher', label: t('nav.ai') },
    { to: '/labs', label: t('nav.labs') },
    { to: '/studio', label: t('nav.studio') }
  ]

  const role = user?.role

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Wordmark settings={settings} />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-ink-900'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <LanguageSelect />
            {user ? (
              <>
                {role === 'admin' && (
                  <Link to="/admin" className="btn-ghost !px-3 text-xs">
                    {t('nav.admin')}
                  </Link>
                )}
                {role === 'instructor' && (
                  <Link to="/instructor" className="btn-ghost !px-3 text-xs">
                    {t('nav.instructor')}
                  </Link>
                )}
                <Link to="/dashboard" className="btn-outline !py-2">
                  <Icon name="book" className="h-4 w-4" />
                  {t('nav.dashboard')}
                </Link>
                <Link
                  to="/profile"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-900 text-xs font-bold text-white"
                  title={user.fullName}
                >
                  {user.fullName
                    ?.split(' ')
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join('')}
                </Link>
                <button
                  type="button"
                  className="btn-ghost !p-2"
                  onClick={async () => {
                    await logout()
                    navigate('/')
                  }}
                  aria-label={t('nav.logout')}
                  title={t('nav.logout')}
                >
                  <Icon name="logout" className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">
                  {t('nav.login')}
                </Link>
                <Link to="/register" className="btn-primary">
                  {t('nav.register')}
                </Link>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <LanguageSelect compact />
            <button
              type="button"
              className="btn-ghost !p-2"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-label={t('nav.menu')}
            >
              <Icon name={open ? 'close' : 'menu'} />
            </button>
          </div>
        </div>
        {open && (
          <div className="border-t border-slate-200 bg-white lg:hidden">
            <div className="container-page flex flex-col gap-1 py-3">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-semibold ${
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-slate-200 pt-3">
                {user ? (
                  <>
                    <Link to="/dashboard" className="btn-outline w-full">
                      {t('nav.dashboard')}
                    </Link>
                    <Link to="/profile" className="btn-outline w-full">
                      {t('nav.profile')}
                    </Link>
                    {role === 'admin' && (
                      <Link to="/admin" className="btn-outline w-full">
                        {t('nav.admin')}
                      </Link>
                    )}
                    {role === 'instructor' && (
                      <Link to="/instructor" className="btn-outline w-full">
                        {t('nav.instructor')}
                      </Link>
                    )}
                    <button
                      type="button"
                      className="btn-ghost w-full"
                      onClick={async () => {
                        await logout()
                        navigate('/')
                      }}
                    >
                      {t('nav.logout')}
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="btn-outline w-full">
                      {t('nav.login')}
                    </Link>
                    <Link to="/register" className="btn-primary w-full">
                      {t('nav.register')}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-slate-200 bg-white">
        <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-sm font-bold text-ink-900">{settings.platformName}</p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-brand-600">{settings.platformSubtitle}</p>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-500">{t('footer.disclaimer')}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('nav.courses')}</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/departments" className="hover:text-brand-700">
                  {t('nav.departments')}
                </Link>
              </li>
              <li>
                <Link to="/courses" className="hover:text-brand-700">
                  {t('nav.courses')}
                </Link>
              </li>
              <li>
                <Link to="/labs" className="hover:text-brand-700">
                  {t('nav.labs')}
                </Link>
              </li>
              <li>
                <Link to="/studio" className="hover:text-brand-700">
                  {t('nav.studio')}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('nav.ai')}</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/ai-teacher" className="hover:text-brand-700">
                  {t('nav.ai')}
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-brand-700">
                  {t('nav.dashboard')}
                </Link>
              </li>
              <li>
                <Link to="/certificates" className="hover:text-brand-700">
                  {t('nav.certificates')}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('verify.title')}</p>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">{t('home.verifyText')}</p>
            <Link to="/verify" className="btn-outline mt-3 !py-2 text-xs">
              {t('nav.verify')}
            </Link>
          </div>
        </div>
        <div className="border-t border-slate-100 py-4">
          <div className="container-page flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              © {new Date().getFullYear()} {settings.platformName}. {t('footer.rights')}
            </span>
            <span className="flex items-center gap-3">
              <Link to="/verify" className="hover:text-brand-700">
                {t('nav.verify')}
              </Link>
              <span className="hidden sm:inline">{settings.ai?.configured ? 'AI teacher connected' : 'AI teacher offline mode'}</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
