import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../lib/store.jsx'
import { useI18n } from '../lib/i18n.jsx'
import { Badge, ErrorNote, Icon, Loading, Progress, Spinner, levelTone, tierTone, useApi, useDocumentTitle } from '../components/ui.jsx'
import RobotTeacher from '../components/RobotTeacher.jsx'

export default function Course() {
  const { slug } = useParams()
  const { t } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, loading, error, reload, setData } = useApi(`/courses/${slug}`)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  useDocumentTitle(data?.course?.title || t('nav.courses'))

  if (loading) return <div className="container-page py-16"><Loading /></div>
  if (error) {
    return (
      <div className="container-page py-16">
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
        <Link to="/courses" className="btn-outline mt-4">{t('courses.back')}</Link>
      </div>
    )
  }

  const course = data.course
  const lessons = data.lessons ?? []
  const completed = new Set(data.completedLessonIds ?? [])
  const progress = data.progress ?? { completed: completed.size, total: lessons.length, percent: 0 }
  const exam = data.exam
  const nextLesson = data.nextLesson

  const enroll = async () => {
    if (!user) return navigate('/login', { state: { from: `/courses/${slug}` } })
    setBusy(true)
    setActionError('')
    try {
      const result = await api(`/courses/${slug}/enroll`, { method: 'POST' })
      setData({ ...data, enrolled: true, progress: result.progress })
      if (result.firstLessonId) navigate(`/courses/${slug}/lessons/${result.firstLessonId}`)
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const startLesson = nextLesson ? `/courses/${slug}/lessons/${nextLesson.id}` : lessons[0] ? `/courses/${slug}/lessons/${lessons[0].id}` : null

  return (
    <div className="pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="container-page py-10">
          <Link to="/courses" className="text-xs font-semibold text-brand-700 hover:underline">← {t('courses.back')}</Link>
          <div className="mt-4 grid gap-8 lg:grid-cols-[1.6fr_1fr] lg:items-start">
            <div>
              <Link
                to={`/departments/${course.department?.slug}`}
                className="text-xs font-bold uppercase tracking-[0.16em]"
                style={{ color: course.department?.color }}
              >
                {course.department?.title}
              </Link>
              <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{course.title}</h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">{course.summary}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge tone={tierTone(course.tier)}>{t(`tier.${course.tier}`)}</Badge>
                <Badge tone={levelTone(course.level)}>{t(`level.${course.level}`)}</Badge>
                <Badge tone="slate">{t('course.lessons', { count: lessons.length })}</Badge>
                <Badge tone="slate">{t('course.hours', { count: course.durationHours })}</Badge>
                <Badge tone="green">{t('course.certified')}</Badge>
              </div>
              {data.enrolled && (
                <div className="mt-5 max-w-md">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>{t('course.yourProgress')}</span>
                    <span>{progress.percent}%</span>
                  </div>
                  <Progress value={progress.percent} className="mt-1.5" />
                </div>
              )}
            </div>

            <div className="card space-y-3 p-5">
              <ErrorNote>{actionError}</ErrorNote>
              {data.enrolled && startLesson ? (
                <Link to={startLesson} className="btn-primary w-full !py-3">
                  <Icon name="play" className="h-4 w-4" />
                  {progress.completed > 0 ? t('course.continueLearning') : t('course.startCourse')}
                </Link>
              ) : (
                <button type="button" onClick={enroll} className="btn-primary w-full !py-3" disabled={busy}>
                  {busy ? <Spinner className="h-4 w-4" /> : <Icon name="play" className="h-4 w-4" />}
                  {t('course.enroll')}
                </button>
              )}
              <Link to={`/ai-teacher?course=${slug}`} className="btn-outline w-full">
                <Icon name="brain" className="h-4 w-4" />
                {t('course.askTeacher')}
              </Link>
              {exam && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-sm font-bold">{exam.title}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {t('course.examMeta', { count: exam.questionCount, pass: exam.passScore, minutes: exam.durationMin })}
                  </p>
                  {data.lastAttempt ? (
                    <p className="mt-2 text-xs font-semibold text-slate-700">
                      {t('course.lastAttempt', {
                        score: data.lastAttempt.score,
                        total: data.lastAttempt.maxScore,
                        passed: data.lastAttempt.passed ? t('exam.passed') : t('exam.notPassed')
                      })}
                    </p>
                  ) : null}
                  <Link to={`/courses/${slug}/exam`} className="btn-dark mt-3 w-full">
                    <Icon name="check" className="h-4 w-4" />
                    {data.lastAttempt ? t('course.retakeExam') : t('course.takeExam')}
                  </Link>
                </div>
              )}
              {data.certificate && (
                <Link to={`/certificates/${data.certificate.code}`} className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2.5 text-sm font-semibold text-brand-800">
                  <Icon name="cert" className="h-4 w-4" />
                  {t('course.viewCertificate')}
                </Link>
              )}
              <p className="text-[11px] leading-relaxed text-slate-500">{t('course.enrollNote')}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="container-page mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <h2 className="text-lg font-bold">{t('course.curriculum')}</h2>
          <ol className="mt-3 space-y-2">
            {lessons.map((lesson) => {
              const done = completed.has(lesson.id)
              return (
                <li key={lesson.id}>
                  <Link
                    to={`/courses/${slug}/lessons/${lesson.id}`}
                    className="card flex items-start gap-3 p-4 transition hover:border-brand-300"
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        done ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {done ? <Icon name="check" className="h-4 w-4" /> : lesson.position}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{lesson.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Icon name="clock" className="h-3 w-3" />
                          {t('course.minutes', { count: lesson.durationMin })}
                        </span>
                        {lesson.exercise && <Badge tone="amber">{t('course.hasExercise')}</Badge>}
                      </span>
                    </span>
                    <Icon name="arrow" className="mt-1 h-4 w-4 shrink-0 text-slate-300" />
                  </Link>
                </li>
              )
            })}
          </ol>
        </div>

        <aside className="space-y-6">
          {course.outcomes?.length > 0 && (
            <section className="card p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{t('course.outcomes')}</h2>
              <ul className="mt-3 space-y-2">
                {course.outcomes.map((outcome) => (
                  <li key={outcome} className="flex items-start gap-2 text-sm text-slate-700">
                    <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    <span>{outcome}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {course.topics?.length > 0 && (
            <section className="card p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{t('course.topics')}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {course.topics.map((topic) => (
                  <Badge key={topic} tone="slate">{topic}</Badge>
                ))}
              </div>
            </section>
          )}
          {course.instructorName && (
            <section className="card p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{t('course.instructor')}</h2>
              <p className="mt-2 text-sm font-semibold">{course.instructorName}</p>
            </section>
          )}
        </aside>
      </div>

      {/* Every course has its own robot teacher. */}
      <RobotTeacher
        courseSlug={slug}
        courseTitle={course.title}
        departmentTitle={course.departmentTitle || course.department_title}
        departmentSlug={course.departmentSlug || course.department_slug}
        summary={course.summary}
      />
    </div>
  )
}
