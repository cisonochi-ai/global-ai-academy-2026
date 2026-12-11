import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, patch, post } from '../lib/api.js'
import { useAuth } from '../lib/store.jsx'
import { UI_LANGUAGES, useI18n } from '../lib/i18n.jsx'
import { Badge, ErrorNote, Field, Icon, Spinner, formatDate, useDocumentTitle } from '../components/ui.jsx'
import { Aurora, SmartImage } from '../components/Backdrop.jsx'
import { img } from '../lib/visuals.js'

const COUNTRIES = [
  'Italy', 'United Kingdom', 'United States', 'France', 'Spain', 'Portugal', 'Germany', 'Netherlands',
  'Nigeria', 'Ghana', 'Kenya', 'South Africa', 'Egypt', 'Morocco', 'United Arab Emirates', 'Saudi Arabia',
  'India', 'Pakistan', 'Bangladesh', 'Philippines', 'Indonesia', 'Malaysia', 'China', 'Japan', 'Brazil',
  'Mexico', 'Argentina', 'Canada', 'Australia', 'Other'
]

const COLORS = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet']

export default function Profile() {
  const { t } = useI18n()
  const { user, setUser, refresh } = useAuth()
  const [form, setForm] = useState({ fullName: '', country: '', language: 'en', bio: '', avatarColor: 'indigo' })
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [status, setStatus] = useState({ saving: false, saved: false, error: '' })
  const [pwStatus, setPwStatus] = useState({ saving: false, saved: false, error: '' })
  useDocumentTitle(t('profile.title'))

  useEffect(() => {
    if (!user) return
    setForm({
      fullName: user.fullName || '',
      country: user.country || '',
      language: user.language || 'en',
      bio: user.bio || '',
      avatarColor: user.avatarColor || 'indigo'
    })
  }, [user])

  const update = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }))
    setStatus((prev) => ({ ...prev, saved: false, error: '' }))
  }

  const save = async (event) => {
    event.preventDefault()
    setStatus({ saving: true, saved: false, error: '' })
    try {
      const data = await patch('/me', form)
      setUser(data.user)
      setStatus({ saving: false, saved: true, error: '' })
    } catch (error) {
      setStatus({ saving: false, saved: false, error: t(`error.${error.message}`) || error.message })
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    if (password.newPassword !== password.confirm) {
      setPwStatus({ saving: false, saved: false, error: t('profile.passwordMismatch') })
      return
    }
    setPwStatus({ saving: true, saved: false, error: '' })
    try {
      await post('/me/password', {
        currentPassword: password.currentPassword,
        newPassword: password.newPassword
      })
      setPassword({ currentPassword: '', newPassword: '', confirm: '' })
      setPwStatus({ saving: false, saved: true, error: '' })
      await refresh()
    } catch (error) {
      setPwStatus({ saving: false, saved: false, error: t(`error.${error.message}`) || error.message })
    }
  }

  if (!user) return null

  return (
    <div className="container-page max-w-4xl py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">{t('profile.eyebrow')}</p>
          <h1 className="mt-1 text-3xl font-extrabold">{t('profile.title')}</h1>
        </div>
        <Badge tone={user.role === 'admin' ? 'rose' : user.role === 'instructor' ? 'amber' : 'brand'}>
          {t(`role.${user.role}`)}
        </Badge>
      </div>

      <section className="relative mt-5 overflow-hidden rounded-3xl border border-white/50 bg-ink-950 px-6 py-7 text-white shadow-lg shadow-ink-900/10 sm:px-8">
        <SmartImage
          src={img('womenInTech', 1400)}
          alt=""
          className="absolute inset-0 h-full w-full"
          imgClassName="h-full w-full object-cover opacity-30"
          seed={18}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/88 to-accent-900/55" />
        <Aurora variant="mixed" className="opacity-50" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/25 bg-white/15 font-display text-xl font-semibold backdrop-blur">
            {(user.fullName || 'G').trim().charAt(0).toUpperCase()}
          </span>
          <div>
            <p className="font-display text-lg font-semibold text-white">{user.fullName}</p>
            <p className="mt-0.5 text-xs text-white/70">
              {[user.country, t(`role.${user.role}`)].filter(Boolean).join(' · ')}
            </p>
          </div>
          <p className="ml-auto max-w-xs text-xs leading-relaxed text-white/60">{t('profile.lead')}</p>
        </div>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_320px]">
        <form onSubmit={save} className="card space-y-4 p-6">
          <Field label={t('auth.fullName')}>
            <input className="input" value={form.fullName} onChange={update('fullName')} required minLength={3} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('auth.country')}>
              <select className="input" value={form.country} onChange={update('country')}>
                <option value="">{t('auth.countryPlaceholder')}</option>
                {COUNTRIES.map((country) => (
                  <option key={country} value={country}>{country}</option>
                ))}
              </select>
            </Field>
            <Field label={t('auth.language')}>
              <select className="input" value={form.language} onChange={update('language')}>
                {UI_LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>{language.label}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={t('profile.bio')} hint={t('profile.bioHint')}>
            <textarea className="input min-h-[110px]" value={form.bio} onChange={update('bio')} maxLength={400} />
          </Field>
          <Field label={t('profile.avatarColor')}>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, avatarColor: color }))}
                  aria-pressed={form.avatarColor === color}
                  className={`h-9 w-9 rounded-full border-2 ${form.avatarColor === color ? 'border-ink-900' : 'border-transparent'} avatar-${color}`}
                />
              ))}
            </div>
          </Field>
          <ErrorNote>{status.error}</ErrorNote>
          {status.saved && (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{t('profile.saved')}</p>
          )}
          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={status.saving}>
              {status.saving && <Spinner className="h-4 w-4" />}
              {t('action.save')}
            </button>
            <Link to="/dashboard" className="btn-ghost">{t('nav.dashboard')}</Link>
          </div>
        </form>

        <div className="space-y-5">
          <div className="card p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('profile.account')}</p>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t('auth.email')}</dt>
                <dd className="truncate font-semibold">{user.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t('profile.memberSince')}</dt>
                <dd className="font-semibold">{formatDate(user.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t('label.status')}</dt>
                <dd className="font-semibold">{t(`user.status.${user.status}`)}</dd>
              </div>
            </dl>
            <Link to="/certificates" className="btn-outline mt-4 w-full">
              <Icon name="cert" className="h-4 w-4" />
              {t('nav.certificates')}
            </Link>
          </div>

          <form onSubmit={changePassword} className="card space-y-3 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('profile.security')}</p>
            <Field label={t('profile.currentPassword')}>
              <input
                className="input"
                type="password"
                value={password.currentPassword}
                onChange={(event) => setPassword((prev) => ({ ...prev, currentPassword: event.target.value }))}
                required
              />
            </Field>
            <Field label={t('profile.newPassword')}>
              <input
                className="input"
                type="password"
                value={password.newPassword}
                onChange={(event) => setPassword((prev) => ({ ...prev, newPassword: event.target.value }))}
                required
                minLength={8}
              />
            </Field>
            <Field label={t('profile.confirmPassword')}>
              <input
                className="input"
                type="password"
                value={password.confirm}
                onChange={(event) => setPassword((prev) => ({ ...prev, confirm: event.target.value }))}
                required
                minLength={8}
              />
            </Field>
            <ErrorNote>{pwStatus.error}</ErrorNote>
            {pwStatus.saved && (
              <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{t('profile.passwordChanged')}</p>
            )}
            <button type="submit" className="btn-outline w-full" disabled={pwStatus.saving}>
              {pwStatus.saving && <Spinner className="h-4 w-4" />}
              {t('profile.updatePassword')}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
