import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { Badge, ErrorNote, Icon, Loading, Progress, levelTone, tierTone, useApi, useDocumentTitle } from '../components/ui.jsx'

const LEVELS = ['beginner', 'intermediate', 'advanced']
const TIERS = ['free', 'professional', 'premium']

export default function Courses() {
  const { t } = useI18n()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') || '')
  const departments = useApi('/public/departments')
  useDocumentTitle(t('nav.courses'))

  const department = params.get('department') || ''
  const level = params.get('level') || ''
  const tier = params.get('tier') || ''
  const query = params.get('search') || ''

  const path = useMemo(() => {
    const qs = new URLSearchParams()
    if (query) qs.set('search', query)
    if (department) qs.set('department', department)
    if (level) qs.set('level', level)
    if (tier) qs.set('tier', tier)
    return `/public/courses?${qs.toString()}`
  }, [query, department, level, tier])

  const courses = useApi(path)
  const list = courses.data?.courses ?? []

  useEffect(() => {
    setSearch(query)
  }, [query])

  const update = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const hasFilters = Boolean(query || department || level || tier)

  return (
    <div className="container-page py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{t('courses.eyebrow')}</p>
          <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{t('courses.title')}</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">{t('courses.lead')}</p>
        </div>
        <p className="text-sm font-semibold text-slate-500">
          {t('courses.results', { count: courses.data?.total ?? list.length })}
        </p>
      </div>

      <form
        className="card mt-6 grid gap-3 p-4 md:grid-cols-[1.6fr_1fr_1fr_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault()
          update('search', search.trim())
        }}
      >
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input !pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('courses.searchPlaceholder')}
            aria-label={t('courses.searchPlaceholder')}
          />
        </div>
        <select className="input" value={department} onChange={(event) => update('department', event.target.value)} aria-label={t('courses.department')}>
          <option value="">{t('courses.allDepartments')}</option>
          {(departments.data?.departments ?? []).map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.title}
            </option>
          ))}
        </select>
        <select className="input" value={level} onChange={(event) => update('level', event.target.value)} aria-label={t('courses.level')}>
          <option value="">{t('courses.allLevels')}</option>
          {LEVELS.map((item) => (
            <option key={item} value={item}>
              {t(`level.${item}`)}
            </option>
          ))}
        </select>
        <select className="input" value={tier} onChange={(event) => update('tier', event.target.value)} aria-label={t('courses.tier')}>
          <option value="">{t('courses.allTiers')}</option>
          {TIERS.map((item) => (
            <option key={item} value={item}>
              {t(`tier.${item}`)}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary flex-1">
            {t('courses.search')}
          </button>
          {hasFilters && (
            <button type="button" className="btn-ghost" onClick={() => setParams(new URLSearchParams(), { replace: true })} title={t('courses.clear')}>
              <Icon name="close" className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      <div className="mt-6">
        {courses.loading && <Loading />}
        <ErrorNote onRetry={() => courses.reload()}>{courses.error}</ErrorNote>

        {!courses.loading && list.length === 0 && (
          <div className="card px-6 py-14 text-center">
            <Icon name="search" className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-3 text-base font-bold">{t('courses.emptyTitle')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('courses.emptyLead')}</p>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {list.map((course) => (
            <Link key={course.slug} to={`/courses/${course.slug}`} className="card flex flex-col p-5 transition hover:border-brand-300 hover:shadow-md">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={tierTone(course.tier)}>{t(`tier.${course.tier}`)}</Badge>
                <Badge tone={levelTone(course.level)}>{t(`level.${course.level}`)}</Badge>
              </div>
              <h2 className="mt-3 text-base font-bold leading-snug">{course.title}</h2>
              <p className="mt-1 text-xs font-semibold" style={{ color: course.department?.color }}>
                {course.department?.title}
              </p>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-slate-600">{course.summary}</p>
              <div className="mt-4 flex items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Icon name="book" className="h-3.5 w-3.5" />
                  {t('course.lessons', { count: course.lessonCount })}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  {t('course.hours', { count: course.durationHours })}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="users" className="h-3.5 w-3.5" />
                  {course.studentCount}
                </span>
              </div>
              {user && course.progress?.total > 0 && (
                <div className="mt-3">
                  <Progress value={course.progress.percent} />
                  <p className="mt-1 text-[11px] font-semibold text-slate-500">
                    {t('course.progressPercent', { percent: course.progress.percent })}
                  </p>
                </div>
              )}
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
