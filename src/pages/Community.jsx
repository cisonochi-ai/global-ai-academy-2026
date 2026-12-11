import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { del, post } from '../lib/api.js'
import { useAuth } from '../lib/store.jsx'
import { useI18n } from '../lib/i18n.jsx'
import { Badge, EmptyState, ErrorNote, Icon, Loading, SectionHeading, useDocumentTitle } from '../components/ui.jsx'
import { PageHero, PhotoTile, Reveal } from '../components/Backdrop.jsx'

const LOCALES = { en: 'en-GB', it: 'it-IT', fr: 'fr-FR', es: 'es-ES', pt: 'pt-PT' }

const KIND_ICONS = {
  conference: 'globe',
  workshop: 'flask',
  seminar: 'book',
  meetup: 'users',
  ceremony: 'award',
  competition: 'trophy',
  cultural: 'globe',
  cooking: 'flask'
}

const KIND_IMAGES = {
  conference: 'conference',
  workshop: 'collaboration',
  seminar: 'teaching',
  meetup: 'students',
  ceremony: 'graduation',
  competition: 'coding',
  cultural: 'celebration',
  cooking: 'celebration'
}

const TONES = {
  conference: 'violet',
  workshop: 'teal',
  seminar: 'sky',
  meetup: 'emerald',
  ceremony: 'amber',
  competition: 'rose',
  cultural: 'indigo',
  cooking: 'amber'
}

function formatWhen(value, lang) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(LOCALES[lang] || LOCALES.en, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

function formatDay(value, lang) {
  if (!value) return { day: '', month: '', weekday: '' }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return { day: '', month: '', weekday: '' }
  const locale = LOCALES[lang] || LOCALES.en
  return {
    day: new Intl.DateTimeFormat(locale, { day: '2-digit' }).format(date),
    month: new Intl.DateTimeFormat(locale, { month: 'short' }).format(date),
    weekday: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date)
  }
}

function EventCard({ event, lang, t, index }) {
  const when = formatDay(event.startsAt, lang)
  return (
    <Reveal delay={Math.min(index, 6) * 45}>
      <Link
        to={`/community/${event.slug}`}
        className="card group flex h-full flex-col overflow-hidden p-0 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
      >
        <PhotoTile
          name={KIND_IMAGES[event.kind] || 'collaboration'}
          alt={event.title}
          seed={index + 1}
          className="h-40 w-full"
        >
          <div className="flex h-full flex-col justify-between p-4">
            <div className="flex items-center gap-2">
              <Badge tone={TONES[event.kind] || 'violet'}>{t(`community.kind.${event.kind}`)}</Badge>
              <span className="badge border-white/25 bg-white/15 text-white">{t(`community.mode.${event.mode}`)}</span>
            </div>
            <div className="flex items-end justify-between">
              <div className="rounded-xl bg-white/95 px-3 py-1.5 text-center shadow-sm backdrop-blur">
                <p className="font-display text-lg font-semibold leading-none text-ink-900">{when.day}</p>
                <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-700">{when.month}</p>
              </div>
              {event.registered ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-500 px-2.5 py-1 text-[11px] font-bold text-white">
                  <Icon name="check" className="h-3.5 w-3.5" />
                  {t('community.registered')}
                </span>
              ) : null}
            </div>
          </div>
        </PhotoTile>

        <div className="flex flex-1 flex-col p-5">
          <h3 className="font-display text-lg font-semibold leading-snug text-ink-900 transition group-hover:text-accent-700">
            {event.title}
          </h3>
          <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">{event.summary}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Icon name="clock" className="h-3.5 w-3.5" />
              {formatWhen(event.startsAt, lang)}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Icon name="users" className="h-3.5 w-3.5" />
            {t('community.attendees', { count: event.attendees })}
            {event.seatsLeft !== null && event.seatsLeft <= 20 ? (
              <span className="ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {event.seatsLeft > 0 ? t('community.seatsLeft', { count: event.seatsLeft }) : t('community.full')}
              </span>
            ) : null}
          </div>
        </div>
      </Link>
    </Reveal>
  )
}

export function Community() {
  const { t, lang } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [scope, setScope] = useState('upcoming')
  const [kind, setKind] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)
  const [events, setEvents] = useState([])
  const [kinds, setKinds] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useDocumentTitle(t('community.title'))

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const query = onlyMine
        ? '/community/my-registrations'
        : `/community/events?scope=${scope}${kind ? `&kind=${kind}` : ''}`
      const response = await fetch(`/api${query}`, { credentials: 'same-origin' })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error || `request_failed_${response.status}`)
      setEvents(data?.events ?? [])
      if (data?.kinds) setKinds(data.kinds)
    } catch (caught) {
      setError(caught.message)
      setEvents([])
    } finally {
      setLoading(false)
    }
  }, [onlyMine, scope, kind])

  useEffect(() => {
    load()
  }, [load])

  const filters = useMemo(
    () => [
      { id: 'upcoming', label: t('community.upcoming'), active: !onlyMine && scope === 'upcoming' },
      { id: 'past', label: t('community.past'), active: !onlyMine && scope === 'past' },
      { id: 'mine', label: t('community.mine'), active: onlyMine }
    ],
    [onlyMine, scope, t]
  )

  return (
    <div className="pb-24">
      <PageHero
        eyebrow={t('community.eyebrow')}
        title={t('community.title')}
        lead={t('community.lead')}
        image="conference"
        seed={5}
      >
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => {
                if (filter.id === 'mine') {
                  if (!user) return navigate('/login')
                  setOnlyMine(true)
                } else {
                  setOnlyMine(false)
                  setScope(filter.id)
                }
              }}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                filter.active
                  ? 'bg-white text-ink-900 shadow-lg'
                  : 'border border-white/25 bg-white/10 text-white/85 hover:bg-white/20'
              }`}
            >
              {filter.label}
            </button>
          ))}
          <select
            value={kind}
            onChange={(change) => setKind(change.target.value)}
            disabled={onlyMine}
            aria-label={t('community.all')}
            className="rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white outline-none backdrop-blur disabled:opacity-50"
          >
            <option value="" className="text-ink-900">
              {t('community.all')}
            </option>
            {(kinds.length ? kinds : Object.keys(KIND_IMAGES)).map((option) => (
              <option key={option} value={option} className="text-ink-900">
                {t(`community.kind.${option}`)}
              </option>
            ))}
          </select>
        </div>
      </PageHero>

      <section className="container-page mt-12">
        {loading ? <Loading /> : null}
        <ErrorNote onRetry={load}>{error}</ErrorNote>

        {!loading && !error && events.length === 0 ? (
          <EmptyState icon="users" title={onlyMine ? t('community.emptyMine') : t('community.empty')}>
            {!onlyMine ? (
              <Link to="/courses" className="btn-outline mt-4">
                {t('home.browseCourses')}
              </Link>
            ) : (
              <button type="button" className="btn-outline mt-4" onClick={() => setOnlyMine(false)}>
                {t('community.all')}
              </button>
            )}
          </EmptyState>
        ) : null}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event, index) => (
            <EventCard key={event.id} event={event} lang={lang} t={t} index={index} />
          ))}
        </div>
      </section>
    </div>
  )
}

export function CommunityEvent() {
  const { slug } = useParams()
  const { t, lang } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  useDocumentTitle(event?.title || t('community.title'))

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`/api/community/events/${encodeURIComponent(slug)}`, {
        credentials: 'same-origin'
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error || `request_failed_${response.status}`)
      setEvent(data?.event ?? null)
    } catch (caught) {
      setError(caught.message)
    } finally {
      setLoading(false)
    }
  }, [slug])

  useEffect(() => {
    load()
  }, [load])

  const toggle = async () => {
    if (!user) return navigate('/login', { state: { from: `/community/${slug}` } })
    if (!event) return
    setBusy(true)
    setNote('')
    try {
      const response = event.registered
        ? await del(`/community/events/${event.id}/register`)
        : await post(`/community/events/${event.id}/register`)
      if (response?.event) setEvent(response.event)
      if (!event.registered) setNote(t('community.registerSuccess'))
    } catch (caught) {
      setNote(caught.message === 'event_full' ? t('community.full') : caught.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="container-page py-20">
        <Loading />
      </div>
    )
  }

  if (error || !event) {
    return (
      <div className="container-page py-20">
        <ErrorNote onRetry={load}>{error || 'event_not_found'}</ErrorNote>
        <Link to="/community" className="btn-outline mt-6">
          {t('community.back')}
        </Link>
      </div>
    )
  }

  const when = formatDay(event.startsAt, lang)

  return (
    <div className="pb-24">
      <PageHero
        eyebrow={t(`community.kind.${event.kind}`)}
        title={event.title}
        lead={event.summary}
        image={KIND_IMAGES[event.kind] || 'collaboration'}
        seed={event.id}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={TONES[event.kind] || 'violet'}>{t(`community.kind.${event.kind}`)}</Badge>
          <span className="badge border-white/25 bg-white/15 text-white">{t(`community.mode.${event.mode}`)}</span>
          <span className="inline-flex items-center gap-1.5 text-sm text-white/80">
            <Icon name="calendar" className="h-4 w-4" />
            {formatWhen(event.startsAt, lang)}
          </span>
        </div>
      </PageHero>

      <div className="container-page mt-10 grid gap-8 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <div className="space-y-8">
          <Reveal className="card p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold text-ink-900">{t('community.about')}</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{event.description}</p>
          </Reveal>

          {event.agenda?.length ? (
            <Reveal className="card p-6 sm:p-8">
              <h2 className="font-display text-xl font-semibold text-ink-900">{t('community.agenda')}</h2>
              <ol className="mt-5 space-y-4">
                {event.agenda.map((item, index) => (
                  <li key={`${item.time}-${index}`} className="flex gap-4">
                    <span className="w-20 shrink-0 font-mono text-xs font-semibold text-accent-700">{item.time}</span>
                    <div className="border-l border-slate-200 pl-4">
                      <p className="text-sm font-semibold text-ink-900">{item.title}</p>
                      {item.detail ? <p className="mt-0.5 text-sm text-slate-500">{item.detail}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            </Reveal>
          ) : null}

          <Link to="/community" className="inline-flex items-center gap-2 text-sm font-semibold text-accent-700 hover:underline">
            <Icon name="arrow" className="h-4 w-4 rotate-180" />
            {t('community.back')}
          </Link>
        </div>

        <aside className="card space-y-5 p-6 lg:sticky lg:top-24">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-gradient-to-br from-accent-600 to-brand-600 px-4 py-3 text-center text-white shadow-lg">
              <p className="font-display text-2xl font-semibold leading-none">{when.day}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest">{when.month}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('community.when')}</p>
              <p className="mt-1 text-sm font-semibold text-ink-900">{formatWhen(event.startsAt, lang)}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('community.where')}</p>
            <p className="mt-1 text-sm text-slate-700">{event.location}</p>
          </div>

          {event.hostName ? (
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('community.host')}</p>
              <p className="mt-1 text-sm text-slate-700">{event.hostName}</p>
            </div>
          ) : null}

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
            <Icon name="users" className="h-4 w-4" />
            {t('community.attendees', { count: event.attendees })}
            {event.seatsLeft !== null ? (
              <span className="ml-auto text-accent-700">
                {event.seatsLeft > 0 ? t('community.seatsLeft', { count: event.seatsLeft }) : t('community.full')}
              </span>
            ) : null}
          </div>

          {event.isPast ? (
            <p className="rounded-xl bg-slate-100 px-3 py-2 text-center text-xs font-semibold text-slate-500">
              {t('community.past')}
            </p>
          ) : (
            <button
              type="button"
              onClick={toggle}
              disabled={busy || (!event.registered && event.seatsLeft === 0)}
              className={`w-full ${event.registered ? 'btn-outline' : 'btn-primary'}`}
            >
              {busy ? (
                <Icon name="spinner" className="h-4 w-4 animate-spin" />
              ) : (
                <Icon name={event.registered ? 'check' : 'calendar'} className="h-4 w-4" />
              )}
              {event.registered ? t('community.cancel') : user ? t('community.register') : t('community.signIn')}
            </button>
          )}

          {note ? (
            <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold leading-relaxed text-brand-800">{note}</p>
          ) : null}

          {event.mode !== 'in_person' ? (
            <p className="text-[11px] leading-relaxed text-slate-500">{t('community.liveNote')}</p>
          ) : null}
        </aside>
      </div>
    </div>
  )
}

export default Community
