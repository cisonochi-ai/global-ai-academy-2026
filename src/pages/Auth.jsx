import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/store.jsx'
import { UI_LANGUAGES, useI18n } from '../lib/i18n.jsx'
import { ErrorNote, Icon, Spinner, useDocumentTitle } from '../components/ui.jsx'
import { Aurora, SmartImage } from '../components/Backdrop.jsx'
import { img } from '../lib/visuals.js'

function AuthShell({ title, subtitle, children, footer }) {
  const { t } = useI18n()
  const { settings } = useAuth()
  return (
    <div className="container-page py-10 lg:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-white/70 bg-white/85 shadow-2xl shadow-ink-900/10 backdrop-blur-xl lg:grid-cols-[0.95fr_1.05fr]">
        <div className="relative hidden min-h-[34rem] lg:block">
          <SmartImage
            src={img('mentor', 1200)}
            alt=""
            className="absolute inset-0 h-full w-full"
            imgClassName="h-full w-full object-cover"
            loading="eager"
            seed={9}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-ink-950/92 via-ink-950/78 to-accent-900/65" />
          <Aurora variant="mixed" className="opacity-70" />
          <div className="relative flex h-full flex-col justify-between p-9 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
                <Icon name="brain" className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-lg font-semibold leading-tight">{settings.platformName}</p>
                <p className="text-[11px] uppercase tracking-[0.2em] text-white/65">{settings.platformSubtitle}</p>
              </div>
            </div>
            <div>
              <p className="font-display text-2xl leading-snug text-white/95">{t('home.humanTitle')}</p>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70">{t('home.humanLead')}</p>
              <div className="mt-6 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">
                <Icon name="globe" className="h-3.5 w-3.5" />
                {t('footer.builtWith')}
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Icon name="lock" className="h-5 w-5" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold text-ink-900">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
      <div className="mt-5 text-center text-sm text-slate-600">{footer}</div>
    </div>
  )
}

function useDestination() {
  const location = useLocation()
  const navigate = useNavigate()
  return (user) => {
    const from = location.state?.from
    if (from) return navigate(from, { replace: true })
    if (user.role === 'admin') return navigate('/admin', { replace: true })
    if (user.role === 'instructor') return navigate('/instructor', { replace: true })
    return navigate('/dashboard', { replace: true })
  }
}

export function Login() {
  const { t, setLang } = useI18n()
  const { login } = useAuth()
  const go = useDestination()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useDocumentTitle(t('auth.loginTitle'))

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const user = await login({ email: form.email.trim(), password: form.password })
      if (user.language) setLang(user.language)
      go(user)
    } catch (err) {
      setError(err.status === 401 ? t('auth.invalidCredentials') : err.message || t('auth.failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginSubtitle')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-semibold text-brand-700 hover:underline">
            {t('auth.createOne')}
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={submit}>
        <ErrorNote>{error}</ErrorNote>
        <label className="block">
          <span className="label">{t('auth.email')}</span>
          <input
            type="email"
            required
            autoComplete="email"
            className="input"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
        </label>
        <label className="block">
          <span className="label">{t('auth.password')}</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            className="input"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
        </label>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : null}
          {t('auth.loginButton')}
        </button>
      </form>
    </AuthShell>
  )
}

export function Register() {
  const { t, setLang } = useI18n()
  const { register, settings } = useAuth()
  const go = useDestination()
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    country: '',
    language: 'en'
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useDocumentTitle(t('auth.registerTitle'))

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const user = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        country: form.country.trim(),
        language: form.language
      })
      setLang(user.language || form.language)
      go(user)
    } catch (err) {
      const messages = {
        email_taken: t('auth.emailTaken'),
        invalid_email: t('auth.invalidEmail'),
        weak_password: t('auth.weakPassword'),
        registration_closed: t('auth.registrationClosed'),
        name_required: t('auth.nameRequired')
      }
      setError(messages[err.data?.error] || err.message || t('auth.failed'))
    } finally {
      setBusy(false)
    }
  }

  if (settings.registrationOpen === false) {
    return (
      <AuthShell title={t('auth.registerTitle')} subtitle={t('auth.registrationClosed')}>
        <p className="text-sm text-slate-600">{t('auth.registrationClosedLead')}</p>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      footer={
        <>
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:underline">
            {t('auth.loginButton')}
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={submit}>
        <ErrorNote>{error}</ErrorNote>
        <label className="block">
          <span className="label">{t('auth.fullName')}</span>
          <input
            required
            minLength={2}
            autoComplete="name"
            className="input"
            value={form.fullName}
            onChange={(event) => setForm({ ...form, fullName: event.target.value })}
          />
        </label>
        <label className="block">
          <span className="label">{t('auth.email')}</span>
          <input
            type="email"
            required
            autoComplete="email"
            className="input"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
        </label>
        <label className="block">
          <span className="label">{t('auth.password')}</span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="input"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
          <span className="mt-1 block text-xs text-slate-500">{t('auth.passwordHint')}</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">{t('auth.country')}</span>
            <input
              className="input"
              autoComplete="country-name"
              value={form.country}
              onChange={(event) => setForm({ ...form, country: event.target.value })}
              placeholder={t('auth.countryPlaceholder')}
            />
          </label>
          <label className="block">
            <span className="label">{t('auth.language')}</span>
            <select className="input" value={form.language} onChange={(event) => setForm({ ...form, language: event.target.value })}>
              {UI_LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.native}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : null}
          {t('auth.registerButton')}
        </button>
        <p className="text-center text-[11px] leading-relaxed text-slate-500">{t('auth.termsNote')}</p>
      </form>
    </AuthShell>
  )
}
