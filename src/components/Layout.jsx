import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/store.jsx'
import { useI18n } from '../lib/i18n.jsx'
import { Icon } from './ui.jsx'
import { RouteBackdrop, Photo, Aurora } from './Backdrop.jsx'

function Wordmark({ settings }) {
  return (
    <Link to="/" className="group flex items-center gap-3" aria-label={settings.platformName}>
      <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-ink-800 via-ink-900 to-ink-950 text-gold-200 shadow-[0_10px_24px_-14px_rgba(8,19,38,0.9)] ring-1 ring-gold-400/40 transition group-hover:ring-gold-300/70">
        <span className="pointer-events-none absolute inset-0 rounded-2xl bg-[radial-gradient(circle_at_30%_20%,rgba(18,177,137,0.45),transparent_60%)]" />
        <svg viewBox="0 0 24 24" className="relative h-6 w-6" fill="none" aria-hidden="true">
          <path d="M12 3l8 4.5v9L12 21 4 16.5v-9L12 3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M12 8l4 2.2v4.4L12 17l-4-2.4v-4.4L12 8z" fill="currentColor" opacity="0.92" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block font-display text-[15px] font-semibold tracking-tight text-ink-900 sm:text-[17px]">
          {settings.platformName}
        </span>
        <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-brand-700">
          {settings.platformSubtitle}
        </span>
      </span>
    </Link>
  )
}

function LanguageSelect({ compact = false }) {
  const { lang, setLang, languages } = useI18n()
  return (
    <label className="flex items-center gap-1.5 rounded-xl border border-ivory-300 bg-white/80 px-2 py-1.5 text-xs font-semibold text-ink-600 transition hover:border-brand-300">
      <Icon name="globe" className="h-3.5 w-3.5 text-brand-600" />
      <select
        value={lang}
        onChange={(event) => setLang(event.target.value)}
        aria-label="Interface language"
        className={`cursor-pointer bg-transparent text-xs font-semibold text-ink-700 focus:outline-none ${compact ? '' : 'pr-1'}`}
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

function NavItem({ to, label, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `relative rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors duration-200 ${
          isActive ? 'text-brand-800' : 'text-ink-600 hover:text-ink-900'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className="relative z-10">{label}</span>
          <span
            className={`absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-gradient-to-r from-brand-500 via-accent-500 to-gold-400 transition-opacity duration-300 ${
              isActive ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <span
            className={`absolute inset-0 -z-0 rounded-xl bg-brand-50/80 transition-opacity duration-200 ${
              isActive ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </>
      )}
    </NavLink>
  )
}

export default function Layout() {
  const { user, settings, logout } = useAuth()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const links = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/departments', label: t('nav.departments') },
    { to: '/courses', label: t('nav.courses') },
    { to: '/ai-teacher', label: t('nav.ai') },
    { to: '/labs', label: t('nav.labs') },
    { to: '/studio', label: t('nav.studio') },
    { to: '/community', label: t('nav.community') }
  ]

  const role = user?.role
  const initials = user?.fullName
    ?.split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')

  return (
    <div className="relative flex min-h-screen flex-col">
      <RouteBackdrop />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>

      <header
        className={`sticky top-0 z-40 border-b transition-all duration-300 ${
          scrolled
            ? 'border-ivory-300/90 bg-ivory-50/85 shadow-[0_10px_30px_-24px_rgba(8,19,38,0.55)] backdrop-blur-xl'
            : 'border-transparent bg-ivory-50/60 backdrop-blur-md'
        }`}
      >
        <div className="h-[2px] w-full bg-gradient-to-r from-brand-500 via-accent-500 to-gold-400" />
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Wordmark settings={settings} />
          <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main navigation">
            {links.map((link) => (
              <NavItem key={link.to} {...link} />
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
                  className="avatar-ring flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-ink-800 to-ink-950 text-[11px] font-bold text-gold-200"
                  title={user.fullName}
                >
                  {initials}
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
                  <Icon name="arrow" className="h-4 w-4" />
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
          <div className="animate-fade border-t border-ivory-300 bg-ivory-50/98 backdrop-blur-xl lg:hidden">
            <div className="container-page flex flex-col gap-1 py-3">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    `rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      isActive ? 'bg-brand-50 text-brand-800' : 'text-ink-700 hover:bg-white'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-ivory-300 pt-3">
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

      <main id="main" className="relative flex-1">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>

      <footer className="relative mt-20 overflow-hidden bg-ink-950 text-slate-300">
        <div className="relative h-28 overflow-hidden sm:h-32">
          <Photo
            name="graduation"
            alt=""
            width={1600}
            seed={5}
            className="absolute inset-0 h-full w-full"
            imgClassName="opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-ink-950/70 via-ink-950/80 to-ink-950" />
          <Aurora variant="mixed" className="opacity-50" />
        </div>

        <div className="container-page relative grid gap-10 pb-10 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-display text-lg font-semibold text-white">{settings.platformName}</p>
            <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.16em] text-gold-300">{settings.platformSubtitle}</p>
            <p className="mt-4 max-w-xs text-xs leading-relaxed text-slate-400">{t('footer.disclaimer')}</p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
              {settings.ai?.configured ? 'AI teacher connected' : 'AI teacher offline mode'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{t('nav.courses')}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li>
                <Link to="/departments" className="transition hover:text-brand-300">
                  {t('nav.departments')}
                </Link>
              </li>
              <li>
                <Link to="/courses" className="transition hover:text-brand-300">
                  {t('nav.courses')}
                </Link>
              </li>
              <li>
                <Link to="/labs" className="transition hover:text-brand-300">
                  {t('nav.labs')}
                </Link>
              </li>
              <li>
                <Link to="/studio" className="transition hover:text-brand-300">
                  {t('nav.studio')}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{t('nav.community')}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li>
                <Link to="/community" className="transition hover:text-brand-300">
                  {t('nav.community')}
                </Link>
              </li>
              <li>
                <Link to="/ai-teacher" className="transition hover:text-brand-300">
                  {t('nav.ai')}
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="transition hover:text-brand-300">
                  {t('nav.dashboard')}
                </Link>
              </li>
              <li>
                <Link to="/certificates" className="transition hover:text-brand-300">
                  {t('nav.certificates')}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{t('verify.title')}</p>
            <p className="mt-4 text-xs leading-relaxed text-slate-400">{t('home.verifyText')}</p>
            <Link to="/verify" className="btn-gold mt-4 !py-2 text-xs">
              {t('nav.verify')}
            </Link>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="container-page flex flex-wrap items-center justify-between gap-2 py-5 text-[11px] text-slate-500">
            <span>
              © {new Date().getFullYear()} {settings.platformName}. {t('footer.rights')}
            </span>
            <span className="flex items-center gap-3">
              <Link to="/verify" className="transition hover:text-brand-300">
                {t('nav.verify')}
              </Link>
              <span className="h-1 w-1 rounded-full bg-slate-600" />
              <span>{t('footer.builtWith')}</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
