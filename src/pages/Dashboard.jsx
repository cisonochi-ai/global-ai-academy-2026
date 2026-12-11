import { Link } from 'react-router-dom'
import { useAuth } from '../lib/store.jsx'
import { useI18n } from '../lib/i18n.jsx'
import { Badge, ErrorNote, Icon, Loading, Progress, SectionHeading, Stat, formatDate, levelTone, tierTone, useApi, useDocumentTitle } from '../components/ui.jsx'
import { Aurora, SmartImage } from '../components/Backdrop.jsx'
import { img } from '../lib/visuals.js'

export default function Dashboard() {
  const { t } = useI18n()
  const { user } = useAuth()
  const { data, loading, error, reload } = useApi('/dashboard')
  useDocumentTitle(t('nav.dashboard'))

  if (loading) return <div className="container-page py-16"><Loading /></div>
  if (error) {
    return (
      <div className="container-page py-16">
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
      </div>
    )
  }

  const stats = data?.stats ?? {}
  const learning = data?.learning ?? []
  const attempts = data?.attempts ?? []
  const certificates = data?.certificates ?? []
  const recommended = data?.recommended ?? []
  const firstName = (user?.fullName || '').split(' ')[0]

  return (
    <div className="container-page py-10">
      <section className="relative overflow-hidden rounded-3xl border border-white/50 bg-ink-950 px-6 py-8 text-white shadow-xl shadow-ink-900/15 sm:px-9 sm:py-10">
        <SmartImage
          src={img('library', 1600)}
          alt=""
          className="absolute inset-0 h-full w-full"
          imgClassName="h-full w-full object-cover opacity-35"
          loading="eager"
          seed={12}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/88 to-accent-900/55" />
        <Aurora variant="mixed" className="opacity-60" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-200">{t('dashboard.eyebrow')}</p>
            <h1 className="mt-1.5 font-display text-3xl font-semibold text-white sm:text-4xl">
              {t('dashboard.hello', { name: firstName || t('dashboard.student') })}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/70">{t('dashboard.lead')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/ai-teacher" className="btn-primary">
              <Icon name="brain" className="h-4 w-4" />
              {t('dashboard.askTeacher')}
            </Link>
            <Link to="/courses" className="btn-outline border-white/25 bg-white/10 text-white hover:bg-white/20">
              {t('home.browseCourses')}
            </Link>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t('dashboard.statCourses')} value={stats.enrolledCourses ?? 0} icon="book" />
        <Stat label={t('dashboard.statLessons')} value={stats.completedLessons ?? 0} icon="check" />
        <Stat label={t('dashboard.statCertificates')} value={stats.certificates ?? 0} icon="cert" />
        <Stat label={t('dashboard.statBestScore')} value={`${stats.bestScore ?? 0}%`} icon="star" />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <SectionHeading title={t('dashboard.continueTitle')}>{t('dashboard.continueLead')}</SectionHeading>

          {learning.length === 0 ? (
            <div className="card px-6 py-12 text-center">
              <Icon name="book" className="mx-auto h-8 w-8 text-slate-300" />
              <h3 className="mt-3 text-base font-bold">{t('dashboard.noCourses')}</h3>
              <p className="mt-1 text-sm text-slate-600">{t('dashboard.noCoursesLead')}</p>
              <Link to="/courses" className="btn-primary mt-4">
                {t('home.browseCourses')}
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {learning.map((item) => {
                const next = item.nextLesson
                const href = next ? `/courses/${item.slug}/lessons/${next.id}` : `/courses/${item.slug}`
                return (
                  <article key={item.slug} className="card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold" style={{ color: item.department?.color }}>
                          {item.department?.title}
                        </p>
                        <h3 className="mt-0.5 truncate text-base font-bold">{item.title}</h3>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Badge tone={tierTone(item.tier)}>{t(`tier.${item.tier}`)}</Badge>
                          <Badge tone={levelTone(item.level)}>{t(`level.${item.level}`)}</Badge>
                          {item.certificate && <Badge tone="green">{t('dashboard.certified')}</Badge>}
                        </div>
                      </div>
                      <Link to={href} className="btn-primary shrink-0">
                        <Icon name="play" className="h-4 w-4" />
                        {next ? t('dashboard.continue') : t('dashboard.openCourse')}
                      </Link>
                    </div>
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>
                          {t('dashboard.lessonsDone', {
                            done: item.progress?.done ?? 0,
                            total: item.progress?.total ?? 0
                          })}
                        </span>
                        <span>{item.progress?.percent ?? 0}%</span>
                      </div>
                      <Progress value={item.progress?.percent ?? 0} className="mt-1.5" />
                      {next && <p className="mt-2 text-xs text-slate-500">{t('dashboard.nextUp', { title: next.title })}</p>}
                      {item.lastAttempt && (
                        <p className="mt-1 text-xs text-slate-500">
                          {t('dashboard.lastExam', {
                            score: item.lastAttempt.score,
                            total: item.lastAttempt.maxScore,
                            passed: item.lastAttempt.passed ? t('exam.passed') : t('exam.notPassed')
                          })}
                        </p>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>

        <div className="space-y-8">
          <section>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{t('dashboard.examHistory')}</h2>
            {attempts.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">{t('dashboard.noExams')}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {attempts.map((attempt) => (
                  <li key={attempt.id} className="card flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <Link to={`/courses/${attempt.courseSlug}`} className="block truncate text-sm font-semibold hover:text-brand-700">
                        {attempt.courseTitle}
                      </Link>
                      <p className="text-[11px] text-slate-500">{formatDate(attempt.submittedAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold">{attempt.percentage}%</p>
                      <Badge tone={attempt.passed ? 'green' : 'amber'}>
                        {attempt.passed ? t('exam.passed') : t('exam.notPassed')}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{t('dashboard.certificatesTitle')}</h2>
            {certificates.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">{t('dashboard.noCertificates')}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {certificates.slice(0, 4).map((certificate) => (
                  <li key={certificate.code} className="card p-3">
                    <p className="text-sm font-semibold">{certificate.courseTitle}</p>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-mono">{certificate.code}</span>
                      <Link to={`/certificates/${certificate.code}`} className="font-semibold text-brand-700 hover:underline">
                        {t('dashboard.viewCertificate')}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/certificates" className="btn-outline mt-3 w-full">
              {t('nav.certificates')}
            </Link>
          </section>
        </div>
      </div>

      {recommended.length > 0 && (
        <section className="mt-12">
          <SectionHeading title={t('dashboard.recommendedTitle')}>{t('dashboard.recommendedLead')}</SectionHeading>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {recommended.map((course) => (
              <Link key={course.slug} to={`/courses/${course.slug}`} className="card flex flex-col p-5 transition hover:border-brand-300 hover:shadow-md">
                <div className="flex flex-wrap gap-2">
                  <Badge tone={tierTone(course.tier)}>{t(`tier.${course.tier}`)}</Badge>
                  <Badge tone={levelTone(course.level)}>{t(`level.${course.level}`)}</Badge>
                </div>
                <h3 className="mt-3 text-sm font-bold leading-snug">{course.title}</h3>
                <p className="mt-1 text-xs font-semibold" style={{ color: course.department?.color }}>
                  {course.department?.title}
                </p>
                <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-600">{course.summary}</p>
                <p className="mt-3 text-xs text-slate-500">
                  {t('course.lessons', { count: course.lessonCount })} · {t('course.hours', { count: course.durationHours })}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export function NotFound() {
  const { t } = useI18n()
  useDocumentTitle(t('notFound.title'))
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-5xl font-extrabold text-brand-600">404</p>
      <h1 className="mt-3 text-2xl font-bold">{t('notFound.title')}</h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">{t('notFound.lead')}</p>
      <Link to="/" className="btn-primary mt-6">
        {t('notFound.home')}
      </Link>
    </div>
  )
}
