import { Link, useParams } from 'react-router-dom'
import { useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { Badge, ErrorNote, Icon, Loading, Progress, SectionHeading, levelTone, tierTone, useApi, useDocumentTitle } from '../components/ui.jsx'

export function Departments() {
  const { t } = useI18n()
  const { data, loading, error, reload } = useApi('/public/departments')
  useDocumentTitle(t('nav.departments'))
  const departments = data?.departments ?? []

  return (
    <div className="container-page py-12">
      <SectionHeading eyebrow={t('departments.eyebrow')} title={t('departments.title')}>
        {t('departments.lead')}
      </SectionHeading>
      {loading && <Loading />}
      <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {departments.map((department) => (
          <Link
            key={department.slug}
            to={`/departments/${department.slug}`}
            className="card group flex flex-col gap-3 p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <span
                className="flex h-12 w-12 items-center justify-center rounded-2xl text-white"
                style={{ backgroundColor: department.color || '#0d9673' }}
              >
                <Icon name={department.icon} className="h-6 w-6" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{department.code}</span>
            </div>
            <div>
              <h2 className="text-base font-bold leading-snug group-hover:text-brand-700">{department.title}</h2>
              <p className="mt-1.5 text-sm font-medium text-slate-600">{department.tagline}</p>
              <p className="mt-2 line-clamp-3 text-sm text-slate-500">{department.description}</p>
            </div>
            <div className="mt-auto flex items-center gap-2 pt-2 text-xs font-semibold">
              <Badge tone="brand">{t('home.courseCount', { count: department.courseCount })}</Badge>
              <Badge tone="green">{t('home.freeCount', { count: department.freeCourseCount })}</Badge>
              <Icon name="arrow" className="ml-auto h-4 w-4 text-slate-300 group-hover:text-brand-600" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function DepartmentDetail() {
  const { slug } = useParams()
  const { t } = useI18n()
  const { user } = useAuth()
  const { data, loading, error, reload } = useApi(`/public/departments/${slug}`)
  useDocumentTitle(data?.department?.title || t('nav.departments'))

  if (loading) return <div className="container-page py-16"><Loading /></div>
  if (error) {
    return (
      <div className="container-page py-16">
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
        <Link to="/departments" className="btn-outline mt-4">
          {t('departments.back')}
        </Link>
      </div>
    )
  }

  const department = data?.department
  const courses = data?.courses ?? []

  return (
    <div className="pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="container-page py-10">
          <Link to="/departments" className="text-xs font-semibold text-brand-700 hover:underline">
            ← {t('departments.back')}
          </Link>
          <div className="mt-4 flex flex-wrap items-start gap-4">
            <span
              className="flex h-14 w-14 items-center justify-center rounded-2xl text-white"
              style={{ backgroundColor: department?.color || '#0d9673' }}
            >
              <Icon name={department?.icon} className="h-7 w-7" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: department?.color }}>
                {department?.code}
              </p>
              <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{department?.title}</h1>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">{department?.description}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="container-page mt-8">
        <SectionHeading title={t('departments.coursesTitle', { count: courses.length })}>{t('departments.coursesLead')}</SectionHeading>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <Link key={course.slug} to={`/courses/${course.slug}`} className="card flex flex-col p-5 transition hover:border-brand-300 hover:shadow-md">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={tierTone(course.tier)}>{t(`tier.${course.tier}`)}</Badge>
                <Badge tone={levelTone(course.level)}>{t(`level.${course.level}`)}</Badge>
                {course.certificate && <Badge tone="green">{t('course.certified')}</Badge>}
              </div>
              <h3 className="mt-3 text-base font-bold leading-snug">{course.title}</h3>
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
        {courses.length === 0 && <p className="text-sm text-slate-500">{t('departments.empty')}</p>}
      </div>
    </div>
  )
}
