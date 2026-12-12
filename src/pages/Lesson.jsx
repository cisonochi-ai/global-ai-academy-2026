import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { Badge, ErrorNote, Icon, Loading, Progress, RichText, Spinner, useApi, useDocumentTitle } from '../components/ui.jsx'
import { Aurora, SmartImage } from '../components/Backdrop.jsx'
import { img } from '../lib/visuals.js'
import RobotTeacher from '../components/RobotTeacher.jsx'

export default function Lesson() {
  // Both routes declare the lesson as :id (courses/:slug/lessons/:id and
  // lessons/:id); read whichever param name is present so the page never
  // requests /api/lessons/undefined.
  const params = useParams()
  const slug = params.slug
  const lessonId = params.lessonId ?? params.id
  const { t } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, loading, error, reload, setData } = useApi(`/lessons/${lessonId}`)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  useDocumentTitle(data?.lesson?.title || t('lesson.title'))

  if (!user) {
    return (
      <div className="container-page py-16">
        <div className="card mx-auto max-w-md p-6 text-center">
          <Icon name="lock" className="mx-auto h-8 w-8 text-brand-600" />
          <h1 className="mt-3 text-xl font-bold">{t('lesson.loginRequired')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('lesson.loginRequiredLead')}</p>
          <Link to="/login" state={{ from: `/courses/${slug}/lessons/${lessonId}` }} className="btn-primary mt-5">
            {t('nav.login')}
          </Link>
        </div>
      </div>
    )
  }

  if (loading) return <div className="container-page py-16"><Loading /></div>
  if (error) {
    return (
      <div className="container-page py-16">
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
        <Link to={`/courses/${slug}`} className="btn-outline mt-4">{t('lesson.backToCourse')}</Link>
      </div>
    )
  }

  const lesson = data.lesson
  const course = data.course
  const lessons = data.lessons ?? []
  const progress = data.progress ?? { done: 0, total: lessons.length, percent: 0 }
  const isComplete = !!data.completed

  const toggleComplete = async () => {
    setBusy(true)
    setActionError('')
    try {
      const result = await api(`/lessons/${lesson.id}/complete`, {
        method: 'POST',
        body: { completed: !isComplete }
      })
      setData({ ...data, completed: result.completed, progress: result.progress })
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const finishAndContinue = async () => {
    if (!isComplete) {
      setBusy(true)
      try {
        const result = await api(`/lessons/${lesson.id}/complete`, { method: 'POST', body: { completed: true } })
        setData({ ...data, completed: true, progress: result.progress })
      } catch (err) {
        setActionError(err.message)
        setBusy(false)
        return
      }
      setBusy(false)
    }
    if (data.nextLesson) navigate(`/courses/${slug}/lessons/${data.nextLesson.id}`)
    else navigate(`/courses/${slug}/exam`)
  }

  return (
    <div className="container-page py-8">
      <section className="relative mb-6 overflow-hidden rounded-3xl border border-white/50 bg-ink-950 px-5 py-6 text-white shadow-lg shadow-ink-900/10 sm:px-8">
        <SmartImage
          src={img('classroom', 1400)}
          alt=""
          className="absolute inset-0 h-full w-full"
          imgClassName="h-full w-full object-cover opacity-30"
          seed={16}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/88 to-ink-900/55" />
        <Aurora variant="violet" className="opacity-50" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-200">
              {t('lesson.lessonNumber', { position: lesson.position })}
            </p>
            <h1 className="mt-1 font-display text-xl font-semibold text-white sm:text-2xl">{course.title}</h1>
          </div>
          <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85 backdrop-blur">
            {progress.done} / {progress.total}
          </span>
        </div>
      </section>
      <nav className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
        <Link to="/courses" className="hover:text-brand-700">{t('nav.courses')}</Link>
        <span>/</span>
        <Link to={`/courses/${slug}`} className="hover:text-brand-700">{course.title}</Link>
        <span>/</span>
        <span className="text-slate-700">{t('lesson.lessonNumber', { position: lesson.position })}</span>
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_18rem]">
        <article className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">{t('lesson.lessonNumber', { position: lesson.position })}</Badge>
            <Badge tone="slate">{t('course.minutes', { count: lesson.durationMin })}</Badge>
            {isComplete && <Badge tone="green">{t('lesson.completed')}</Badge>}
          </div>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight">{lesson.title}</h1>

          {lesson.objectives?.length > 0 && (
            <section className="mt-5 rounded-2xl border border-brand-100 bg-brand-50/60 p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-brand-800">{t('lesson.objectives')}</h2>
              <ul className="mt-2 space-y-1.5">
                {lesson.objectives.map((objective) => (
                  <li key={objective} className="flex items-start gap-2 text-sm text-brand-900">
                    <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    <span>{objective}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="prose-lesson mt-6">
            <RichText text={lesson.content} />
          </section>

          {lesson.exercise && (
            <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-900">
                <Icon name="flask" className="h-4 w-4" />
                {t('lesson.practice')}
              </h2>
              <RichText text={lesson.exercise} className="!text-amber-900" />
              <Link to="/labs" className="btn-outline mt-3 !border-amber-300 !text-amber-900 hover:!bg-amber-100">
                {t('lesson.openLabs')}
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
            </section>
          )}

          <ErrorNote>{actionError}</ErrorNote>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-6">
            <button type="button" onClick={toggleComplete} className={isComplete ? 'btn-outline' : 'btn-dark'} disabled={busy}>
              {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
              {isComplete ? t('lesson.markIncomplete') : t('lesson.markComplete')}
            </button>
            <button type="button" onClick={finishAndContinue} className="btn-primary" disabled={busy}>
              {data.nextLesson ? t('lesson.completeAndNext') : t('lesson.completeAndExam')}
              <Icon name="arrow" className="h-4 w-4" />
            </button>
            <Link to={`/ai-teacher?course=${slug}&lesson=${lesson.id}`} className="btn-ghost">
              <Icon name="brain" className="h-4 w-4" />
              {t('lesson.askTeacher')}
            </Link>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            {data.prevLesson ? (
              <Link to={`/courses/${slug}/lessons/${data.prevLesson.id}`} className="btn-outline">
                ← {t('lesson.previous')}
              </Link>
            ) : (
              <span />
            )}
            {data.nextLesson ? (
              <Link to={`/courses/${slug}/lessons/${data.nextLesson.id}`} className="btn-outline">
                {t('lesson.next')} →
              </Link>
            ) : (
              <Link to={`/courses/${slug}/exam`} className="btn-outline">
                {t('lesson.goExam')} →
              </Link>
            )}
          </div>
        </article>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t('course.yourProgress')}</span>
              <span>{progress.percent}%</span>
            </div>
            <Progress value={progress.percent} className="mt-1.5" />
            <p className="mt-2 text-xs text-slate-500">
              {t('dashboard.lessonsDone', { done: progress.done ?? 0, total: progress.total ?? 0 })}
            </p>
          </div>
          <div className="card overflow-hidden">
            <h2 className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500">
              {t('lesson.allLessons')}
            </h2>
            <ol className="max-h-[26rem] overflow-y-auto">
              {lessons.map((item) => {
                const active = item.id === lesson.id
                return (
                  <li key={item.id}>
                    <Link
                      to={`/courses/${slug}/lessons/${item.id}`}
                      className={`flex items-start gap-2 px-4 py-2.5 text-sm transition ${
                        active ? 'bg-brand-50 font-semibold text-brand-900' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="mt-0.5 w-4 shrink-0 text-[11px] font-bold text-slate-400">{item.position}</span>
                      <span className="min-w-0 flex-1">{item.title}</span>
                      {item.completed && <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />}
                    </Link>
                  </li>
                )
              })}
            </ol>
          </div>
          <Link to={`/courses/${slug}/exam`} className="btn-outline w-full">
            <Icon name="cert" className="h-4 w-4" />
            {t('lesson.goExam')}
          </Link>
        </aside>
      </div>

      {/* The student's own robot teacher for this lesson's course. */}
      <RobotTeacher
        courseSlug={slug || course.slug}
        lessonId={lesson.id}
        courseTitle={course.title}
        lessonTitle={lesson.title}
        departmentTitle={course.departmentTitle || course.department_title}
        departmentSlug={course.departmentSlug || course.department_slug}
        summary={course.summary}
      />
    </div>
  )
}
