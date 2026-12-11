import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { Badge, ErrorNote, Field, Icon, Loading, Modal, Progress, Spinner, formatDate, useApi, useDocumentTitle } from '../components/ui.jsx'
import { Aurora, SmartImage } from '../components/Backdrop.jsx'
import { img } from '../lib/visuals.js'

function LessonEditor({ lesson, onClose, onSaved, t }) {
  const [form, setForm] = useState({
    title: lesson.title,
    durationMin: lesson.durationMin,
    position: lesson.position,
    content: lesson.content || '',
    exercise: lesson.exercise || '',
    objectives: (lesson.objectives || []).join('\n'),
    isPublished: lesson.isPublished !== false
  })
  const [state, setState] = useState({ busy: false, error: '' })

  const save = async () => {
    setState({ busy: true, error: '' })
    try {
      await api(`/instructor/lessons/${lesson.id}`, {
        method: 'PATCH',
        body: {
          title: form.title,
          durationMin: Number(form.durationMin) || lesson.durationMin,
          position: Number(form.position) || lesson.position,
          content: form.content,
          exercise: form.exercise,
          objectives: form.objectives.split('\n').map((line) => line.trim()).filter(Boolean),
          isPublished: form.isPublished
        }
      })
      setState({ busy: false, error: '' })
      onSaved()
      onClose()
    } catch (err) {
      setState({ busy: false, error: t(`error.${err.message}`) || err.message })
    }
  }

  return (
    <div className="space-y-3">
      <Field label={t('admin.lessonTitle')}>
        <input className="input" value={form.title} onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('admin.duration')}>
          <input
            type="number"
            min="5"
            max="240"
            className="input"
            value={form.durationMin}
            onChange={(event) => setForm((prev) => ({ ...prev, durationMin: event.target.value }))}
          />
        </Field>
        <Field label={t('admin.position')}>
          <input
            type="number"
            min="1"
            className="input"
            value={form.position}
            onChange={(event) => setForm((prev) => ({ ...prev, position: event.target.value }))}
          />
        </Field>
      </div>
      <Field label={t('admin.objectives')} hint={t('admin.onePerLine')}>
        <textarea
          className="input min-h-[80px]"
          value={form.objectives}
          onChange={(event) => setForm((prev) => ({ ...prev, objectives: event.target.value }))}
        />
      </Field>
      <Field label={t('admin.content')} hint={t('admin.markdownHint')}>
        <textarea
          className="input min-h-[200px] font-mono text-xs"
          value={form.content}
          onChange={(event) => setForm((prev) => ({ ...prev, content: event.target.value }))}
        />
      </Field>
      <Field label={t('admin.exercise')}>
        <textarea
          className="input min-h-[80px]"
          value={form.exercise}
          onChange={(event) => setForm((prev) => ({ ...prev, exercise: event.target.value }))}
        />
      </Field>
      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
        <input
          type="checkbox"
          checked={form.isPublished}
          onChange={(event) => setForm((prev) => ({ ...prev, isPublished: event.target.checked }))}
        />
        {t('admin.published')}
      </label>
      <ErrorNote>{state.error}</ErrorNote>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>{t('action.cancel')}</button>
        <button type="button" className="btn-primary" onClick={save} disabled={state.busy}>
          {state.busy && <Spinner className="h-4 w-4" />}
          {t('action.save')}
        </button>
      </div>
    </div>
  )
}

export default function Instructor() {
  const { t } = useI18n()
  const { user } = useAuth()
  const { data: courseData, loading, error, reload } = useApi('/instructor/courses')
  const [activeId, setActiveId] = useState(null)
  const { data: detail, reload: reloadDetail } = useApi(activeId ? `/instructor/courses/${activeId}` : null)
  const { data: studentData } = useApi(activeId ? `/instructor/courses/${activeId}/students` : null)
  const { data: attemptData } = useApi('/instructor/attempts')
  const [editing, setEditing] = useState(null)
  useDocumentTitle(t('nav.instructor'))

  const courses = courseData?.courses || []
  useEffect(() => {
    if (!activeId && courses.length > 0) setActiveId(courses[0].id)
  }, [courses, activeId])

  const detailLessons = detail?.lessons || []
  const detailCourse = detail?.course || null
  const fullLessons = useMemo(
    () => (studentData?.students || []).map((student) => ({ ...student })),
    [studentData]
  )

  return (
    <div className="container-page py-10">
      <section className="relative overflow-hidden rounded-3xl border border-white/50 bg-ink-950 px-6 py-8 text-white shadow-xl shadow-ink-900/15 sm:px-9">
        <SmartImage
          src={img('teacher', 1600)}
          alt=""
          className="absolute inset-0 h-full w-full"
          imgClassName="h-full w-full object-cover opacity-35"
          loading="eager"
          seed={14}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/88 to-brand-900/55" />
        <Aurora variant="teal" className="opacity-60" />
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-200">{t('instructor.eyebrow')}</p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold text-white sm:text-4xl">{t('instructor.title')}</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-white/70">{t('instructor.lead')}</p>
        </div>
      </section>

      {loading ? (
        <div className="py-16"><Loading /></div>
      ) : error ? (
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
      ) : courses.length === 0 ? (
        <div className="card mt-6 p-8 text-center text-sm text-slate-600">{t('instructor.noCourses')}</div>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-[300px_1fr]">
          <div className="card p-3">
            <p className="px-2 py-1 text-xs font-bold uppercase tracking-wide text-slate-500">{t('instructor.myCourses')}</p>
            <ul className="mt-1 space-y-1">
              {courses.map((course) => (
                <li key={course.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(course.id)}
                    className={`w-full rounded-lg px-2 py-2 text-left text-xs ${
                      activeId === course.id ? 'bg-brand-50 font-semibold text-brand-800' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="block truncate">{course.title}</span>
                    <span className="text-[10px] text-slate-400">
                      {t('course.lessons', { count: course.lessons })} · {course.enrolled} {t('admin.students')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            {detailCourse && (
              <div className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-extrabold">{detailCourse.title}</h2>
                    <p className="mt-1 text-xs text-slate-600">{detailCourse.departmentTitle}</p>
                  </div>
                  <div className="flex gap-2">
                    <Badge tone={detailCourse.isPublished ? 'brand' : 'slate'}>
                      {detailCourse.isPublished ? t('admin.published') : t('admin.draft')}
                    </Badge>
                    <Link to={`/courses/${detailCourse.slug}`} className="btn-ghost text-xs">{t('action.preview')}</Link>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('course.curriculum')}</p>
                  {detailLessons.length === 0 ? (
                    <p className="text-xs text-slate-500">{t('course.noLessons')}</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {detailLessons.map((lesson) => (
                        <li key={lesson.id} className="flex items-center justify-between gap-2 py-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{lesson.position}. {lesson.title}</p>
                            <p className="text-[11px] text-slate-500">{lesson.durationMin} {t('common.minutes')}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {!lesson.isPublished && <Badge tone="amber">{t('admin.draft')}</Badge>}
                            <button
                              type="button"
                              onClick={() => setEditing({ ...lesson, content: lesson.content || '', exercise: lesson.exercise || '', objectives: lesson.objectives || [] })}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:border-brand-300"
                            >
                              {t('action.edit')}
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('instructor.students')}</p>
              {fullLessons.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">{t('admin.noStudents')}</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-[11px] uppercase tracking-wide text-slate-400">
                      <tr>
                        <th className="py-1.5">{t('admin.name')}</th>
                        <th className="py-1.5">{t('admin.country')}</th>
                        <th className="py-1.5">{t('admin.progress')}</th>
                        <th className="py-1.5">{t('admin.enrolled')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fullLessons.map((student) => (
                        <tr key={student.id}>
                          <td className="py-2">
                            <span className="block font-semibold text-slate-800">{student.fullName}</span>
                            <span className="text-[11px] text-slate-500">{student.email}</span>
                          </td>
                          <td className="py-2 text-slate-600">{student.country || '—'}</td>
                          <td className="w-32 py-2">
                            <Progress value={student.progress} />
                            <span className="text-[10px] text-slate-500">
                              {student.lessonsCompleted}/{student.totalLessons}
                            </span>
                          </td>
                          <td className="py-2 text-slate-500">{formatDate(student.enrolledAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('instructor.results')}</p>
              {(attemptData?.attempts || []).length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">{t('admin.noAttempts')}</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 text-xs">
                  {(attemptData?.attempts || []).map((attempt) => (
                    <li key={attempt.id} className="flex items-center justify-between py-2">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-slate-800">{attempt.student}</span>
                        <span className="truncate text-[11px] text-slate-500">{attempt.course}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-bold">{attempt.percent}%</span>
                        <Badge tone={attempt.passed ? 'brand' : 'rose'}>{attempt.passed ? t('exam.passed') : t('exam.notPassed')}</Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={t('instructor.editLesson')} wide>
        {editing && (
          <LessonEditor
            lesson={editing}
            t={t}
            onClose={() => setEditing(null)}
            onSaved={() => {
              reloadDetail()
              reload()
            }}
          />
        )}
      </Modal>
    </div>
  )
}
