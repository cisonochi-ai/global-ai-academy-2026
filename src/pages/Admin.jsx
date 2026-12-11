import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { Badge, ErrorNote, Field, Icon, Loading, Modal, Progress, Spinner, Stat, formatDate, useApi, useDocumentTitle } from '../components/ui.jsx'

const TABS = ['overview', 'students', 'courses', 'results', 'certificates', 'announcements', 'settings']

const SETTING_LABELS = {
  platform_name: 'Platform name',
  support_email: 'Support email',
  default_language: 'Default language',
  enabled_languages: 'Enabled languages (comma separated)',
  allow_registration: 'Allow self-registration (true/false)',
  ai_provider: 'AI provider',
  ai_base_url: 'AI base URL',
  ai_model: 'AI model',
  ai_api_key: 'AI API key',
  ai_system_prompt: 'AI teacher system prompt',
  ai_voice_enabled: 'Voice teaching (true/false)'
}

function LessonForm({ course, t, onCreated }) {
  const [form, setForm] = useState({ title: '', durationMin: 25, content: '', exercise: '', objectives: '' })
  const [state, setState] = useState({ busy: false, error: '' })
  return (
    <div className="space-y-3">
      <Field label={t('admin.lessonTitle')}>
        <input className="input" value={form.title} onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))} />
      </Field>
      <Field label={t('admin.duration')}>
        <input
          type="number"
          min="5"
          className="input"
          value={form.durationMin}
          onChange={(event) => setForm((prev) => ({ ...prev, durationMin: event.target.value }))}
        />
      </Field>
      <Field label={t('admin.objectives')} hint={t('admin.onePerLine')}>
        <textarea className="input min-h-[70px]" value={form.objectives} onChange={(event) => setForm((prev) => ({ ...prev, objectives: event.target.value }))} />
      </Field>
      <Field label={t('admin.content')} hint={t('admin.markdownHint')}>
        <textarea className="input min-h-[160px] font-mono text-xs" value={form.content} onChange={(event) => setForm((prev) => ({ ...prev, content: event.target.value }))} />
      </Field>
      <Field label={t('admin.exercise')}>
        <textarea className="input min-h-[70px]" value={form.exercise} onChange={(event) => setForm((prev) => ({ ...prev, exercise: event.target.value }))} />
      </Field>
      <ErrorNote>{state.error}</ErrorNote>
      <button
        type="button"
        className="btn-primary w-full"
        disabled={state.busy || form.title.trim().length < 2}
        onClick={async () => {
          setState({ busy: true, error: '' })
          try {
            await api(`/admin/courses/${course.id}/lessons`, {
              method: 'POST',
              body: {
                title: form.title,
                durationMin: Number(form.durationMin) || 25,
                content: form.content,
                exercise: form.exercise,
                objectives: form.objectives.split('\n').map((line) => line.trim()).filter(Boolean)
              }
            })
            setForm({ title: '', durationMin: 25, content: '', exercise: '', objectives: '' })
            setState({ busy: false, error: '' })
            onCreated()
          } catch (err) {
            setState({ busy: false, error: t(`error.${err.message}`) || err.message })
          }
        }}
      >
        {state.busy && <Spinner className="h-4 w-4" />}
        {t('admin.addLesson')}
      </button>
    </div>
  )
}

function QuestionForm({ exam, t, onCreated }) {
  const [form, setForm] = useState({ type: 'mcq', prompt: '', options: '', correct: '0', keywords: '', explanation: '', points: 1 })
  const [state, setState] = useState({ busy: false, error: '' })
  const options = form.options.split('\n').map((line) => line.trim()).filter(Boolean)
  return (
    <div className="space-y-3">
      <Field label={t('admin.questionType')}>
        <select className="input" value={form.type} onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))}>
          <option value="mcq">{t('exam.mcq')}</option>
          <option value="truefalse">{t('exam.truefalse')}</option>
          <option value="written">{t('exam.written')}</option>
        </select>
      </Field>
      <Field label={t('admin.prompt')}>
        <textarea className="input min-h-[70px]" value={form.prompt} onChange={(event) => setForm((prev) => ({ ...prev, prompt: event.target.value }))} />
      </Field>
      {form.type === 'mcq' && (
        <>
          <Field label={t('admin.options')} hint={t('admin.onePerLine')}>
            <textarea className="input min-h-[90px]" value={form.options} onChange={(event) => setForm((prev) => ({ ...prev, options: event.target.value }))} />
          </Field>
          <Field label={t('admin.correctOption')}>
            <select className="input" value={form.correct} onChange={(event) => setForm((prev) => ({ ...prev, correct: event.target.value }))}>
              {options.map((option, index) => (
                <option key={option + index} value={index}>{index + 1}. {option}</option>
              ))}
            </select>
          </Field>
        </>
      )}
      {form.type === 'truefalse' && (
        <Field label={t('admin.correctAnswer')}>
          <select className="input" value={form.correct} onChange={(event) => setForm((prev) => ({ ...prev, correct: event.target.value }))}>
            <option value="true">{t('exam.true')}</option>
            <option value="false">{t('exam.false')}</option>
          </select>
        </Field>
      )}
      {form.type === 'written' && (
        <Field label={t('admin.keywords')} hint={t('admin.onePerLine')}>
          <textarea className="input min-h-[70px]" value={form.keywords} onChange={(event) => setForm((prev) => ({ ...prev, keywords: event.target.value }))} />
        </Field>
      )}
      <Field label={t('admin.explanation')}>
        <textarea className="input min-h-[60px]" value={form.explanation} onChange={(event) => setForm((prev) => ({ ...prev, explanation: event.target.value }))} />
      </Field>
      <ErrorNote>{state.error}</ErrorNote>
      <button
        type="button"
        className="btn-primary w-full"
        disabled={state.busy || form.prompt.trim().length < 5}
        onClick={async () => {
          setState({ busy: true, error: '' })
          try {
            await api(`/admin/exams/${exam.id}/questions`, {
              method: 'POST',
              body: {
                type: form.type,
                prompt: form.prompt,
                options: form.type === 'mcq' ? options : undefined,
                correct: form.type === 'written' ? undefined : form.correct,
                keywords: form.type === 'written' ? form.keywords.split('\n').map((line) => line.trim()).filter(Boolean) : undefined,
                explanation: form.explanation,
                points: Number(form.points) || 1
              }
            })
            setForm({ type: form.type, prompt: '', options: '', correct: '0', keywords: '', explanation: '', points: 1 })
            setState({ busy: false, error: '' })
            onCreated()
          } catch (err) {
            setState({ busy: false, error: t(`error.${err.message}`) || err.message })
          }
        }}
      >
        {state.busy && <Spinner className="h-4 w-4" />}
        {t('admin.addQuestion')}
      </button>
    </div>
  )
}

export default function Admin() {
  const { t } = useI18n()
  const { user } = useAuth()
  const [tab, setTab] = useState('overview')
  const [notice, setNotice] = useState('')
  useDocumentTitle(t('nav.admin'))

  const { data: overview, reload: reloadOverview } = useApi('/admin/overview')
  const { data: userData, reload: reloadUsers } = useApi('/admin/users')
  const { data: deptData } = useApi('/admin/departments')
  const { data: courseData, reload: reloadCourses } = useApi('/admin/courses')
  const { data: certData, reload: reloadCerts } = useApi('/admin/certificates')
  const { data: announceData, reload: reloadAnnounce } = useApi('/admin/announcements')
  const { data: settingsData, reload: reloadSettings } = useApi('/admin/settings')
  const { data: usageData } = useApi('/admin/usage')
  const [courseId, setCourseId] = useState(null)
  const { data: courseDetail, reload: reloadCourseDetail } = useApi(courseId ? `/admin/courses/${courseId}` : null)
  const { data: attemptData } = useApi('/admin/attempts')

  const [newCourse, setNewCourse] = useState({ title: '', departmentId: '', level: 'beginner', tier: 'free', summary: '' })
  const [newUser, setNewUser] = useState({ fullName: '', email: '', password: '', role: 'student' })
  const [newCert, setNewCert] = useState({ userId: '', courseId: '', grade: 'Pass' })
  const [newAnnounce, setNewAnnounce] = useState({ title: '', body: '', audience: 'all' })
  const [settingsDraft, setSettingsDraft] = useState({})
  const [state, setState] = useState({ busy: false, error: '' })

  const users = userData?.users || []
  const departments = deptData?.departments || []
  const courses = courseData?.courses || []
  const settings = settingsData?.settings || {}
  const ai = settingsData?.ai || null

  useEffect(() => {
    if (settingsData?.settings) setSettingsDraft((prev) => (Object.keys(prev).length ? prev : { ...settingsData.settings }))
  }, [settingsData])

  useEffect(() => {
    if (!courseId && courses.length > 0) setCourseId(courses[0].id)
  }, [courses, courseId])

  const studentOptions = useMemo(() => users.filter((item) => item.role === 'student'), [users])

  const run = async (fn, reloads = []) => {
    setState({ busy: true, error: '' })
    setNotice('')
    try {
      await fn()
      reloads.forEach((reload) => reload && reload())
      setState({ busy: false, error: '' })
      setNotice(t('admin.saved'))
    } catch (err) {
      setState({ busy: false, error: t(`error.${err.message}`) || err.message })
    }
  }

  if (user?.role !== 'admin') {
    return (
      <div className="container-page py-16">
        <div className="card mx-auto max-w-md p-8 text-center">
          <Icon name="shield" className="mx-auto h-9 w-9 text-slate-300" />
          <h1 className="mt-3 text-lg font-bold">{t('admin.restrictedTitle')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('admin.restrictedLead')}</p>
          <Link to="/dashboard" className="btn-primary mt-4">{t('nav.dashboard')}</Link>
        </div>
      </div>
    )
  }

  const counts = overview?.counts || {}

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">{t('admin.eyebrow')}</p>
          <h1 className="mt-1 text-3xl font-extrabold">{t('admin.title')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('admin.lead')}</p>
        </div>
        <div className="flex items-center gap-2">
          {ai && (
            <Badge tone={ai.configured ? 'brand' : 'amber'}>
              {ai.configured ? `${t('ai.connected')} · ${ai.model}` : t('ai.notConnected')}
            </Badge>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-1.5">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              tab === item ? 'bg-ink-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {t(`admin.tab.${item}`)}
          </button>
        ))}
      </div>

      <ErrorNote>{state.error}</ErrorNote>
      {notice && <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{notice}</p>}

      {tab === 'overview' && (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t('admin.students')} value={counts.students ?? '—'} icon="users" />
            <Stat label={t('admin.courses')} value={counts.courses ?? '—'} icon="book" />
            <Stat label={t('admin.enrolments')} value={counts.enrollments ?? '—'} icon="check" />
            <Stat label={t('admin.certificatesCount')} value={counts.certificates ?? '—'} icon="award" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('admin.recentAttempts')}</p>
              {(overview?.recentAttempts || []).length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">{t('admin.noAttempts')}</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 text-xs">
                  {(overview?.recentAttempts || []).map((attempt, index) => (
                    <li key={attempt.id ?? index} className="flex items-center justify-between py-2">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{attempt.student || attempt.fullName || '—'}</span>
                        <span className="truncate text-[11px] text-slate-500">{attempt.course}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-bold">{attempt.percent ?? attempt.percentage}%</span>
                        <Badge tone={attempt.passed ? 'brand' : 'rose'}>{attempt.passed ? t('exam.passed') : t('exam.notPassed')}</Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('admin.topCourses')}</p>
              {(overview?.topCourses || []).length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">—</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {(overview?.topCourses || []).map((course) => (
                    <li key={course.id ?? course.slug}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-semibold">{course.title}</span>
                        <span className="text-slate-500">{course.enrolled ?? course.enrollments}</span>
                      </div>
                      <Progress value={course.percent ?? Math.min(100, (course.enrolled ?? 0) * 4)} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="card p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('admin.activity')}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-600">
              {(usageData?.days || []).slice(-14).map((day) => (
                <span key={day.day || day.date} className="rounded-lg bg-slate-50 px-2 py-1">
                  {day.day || day.date}: <strong>{day.count ?? day.events ?? 0}</strong>
                </span>
              ))}
              {!usageData?.days?.length && <span className="text-slate-500">—</span>}
            </div>
          </div>
        </div>
      )}

      {tab === 'students' && (
        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="card overflow-x-auto p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('admin.allUsers')}</p>
            <table className="mt-3 w-full text-left text-xs">
              <thead className="text-[11px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="py-1.5">{t('admin.name')}</th>
                  <th className="py-1.5">{t('admin.role')}</th>
                  <th className="py-1.5">{t('admin.country')}</th>
                  <th className="py-1.5">{t('admin.certificatesCount')}</th>
                  <th className="py-1.5">{t('admin.status')}</th>
                  <th className="py-1.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2">
                      <span className="block font-semibold text-slate-800">{item.fullName}</span>
                      <span className="text-[11px] text-slate-500">{item.email}</span>
                    </td>
                    <td className="py-2"><Badge tone={item.role === 'admin' ? 'ink' : item.role === 'instructor' ? 'accent' : 'slate'}>{item.role}</Badge></td>
                    <td className="py-2 text-slate-600">{item.country || '—'}</td>
                    <td className="py-2 text-slate-600">{item.certificates ?? 0}</td>
                    <td className="py-2">
                      <Badge tone={item.status === 'active' ? 'brand' : 'rose'}>{item.status}</Badge>
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:border-brand-300"
                        onClick={() =>
                          run(
                            () => api(`/admin/users/${item.id}`, { method: 'PATCH', body: { status: item.status === 'active' ? 'suspended' : 'active' } }),
                            [reloadUsers, reloadOverview]
                          )
                        }
                      >
                        {item.status === 'active' ? t('admin.suspend') : t('admin.activate')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            className="card space-y-3 p-5"
            onSubmit={(event) => {
              event.preventDefault()
              run(async () => {
                await api('/admin/users', { method: 'POST', body: newUser })
                setNewUser({ fullName: '', email: '', password: '', role: 'student' })
              }, [reloadUsers, reloadOverview])
            }}
          >
            <p className="text-sm font-bold">{t('admin.createUser')}</p>
            <Field label={t('auth.fullName')}>
              <input className="input" required value={newUser.fullName} onChange={(event) => setNewUser((prev) => ({ ...prev, fullName: event.target.value }))} />
            </Field>
            <Field label={t('auth.email')}>
              <input type="email" className="input" required value={newUser.email} onChange={(event) => setNewUser((prev) => ({ ...prev, email: event.target.value }))} />
            </Field>
            <Field label={t('auth.password')} hint={t('auth.passwordHint')}>
              <input type="password" className="input" required minLength={8} value={newUser.password} onChange={(event) => setNewUser((prev) => ({ ...prev, password: event.target.value }))} />
            </Field>
            <Field label={t('admin.role')}>
              <select className="input" value={newUser.role} onChange={(event) => setNewUser((prev) => ({ ...prev, role: event.target.value }))}>
                <option value="student">student</option>
                <option value="instructor">instructor</option>
                <option value="admin">admin</option>
              </select>
            </Field>
            <button type="submit" className="btn-primary w-full" disabled={state.busy}>{t('action.create')}</button>
          </form>
        </div>
      )}

      {tab === 'courses' && (
        <div className="mt-5 grid gap-4 lg:grid-cols-[300px_1fr]">
          <div className="space-y-4">
            <form
              className="card space-y-3 p-5"
              onSubmit={(event) => {
                event.preventDefault()
                run(async () => {
                  const data = await api('/admin/courses', { method: 'POST', body: { ...newCourse, departmentId: Number(newCourse.departmentId) } })
                  setNewCourse({ title: '', departmentId: newCourse.departmentId, level: 'beginner', tier: 'free', summary: '' })
                  if (data?.course?.id) setCourseId(data.course.id)
                }, [reloadCourses, reloadOverview])
              }}
            >
              <p className="text-sm font-bold">{t('admin.createCourse')}</p>
              <Field label={t('admin.courseTitle')}>
                <input className="input" required minLength={3} value={newCourse.title} onChange={(event) => setNewCourse((prev) => ({ ...prev, title: event.target.value }))} />
              </Field>
              <Field label={t('admin.department')}>
                <select className="input" required value={newCourse.departmentId} onChange={(event) => setNewCourse((prev) => ({ ...prev, departmentId: event.target.value }))}>
                  <option value="">—</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>{department.title}</option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label={t('course.level')}>
                  <select className="input" value={newCourse.level} onChange={(event) => setNewCourse((prev) => ({ ...prev, level: event.target.value }))}>
                    <option value="beginner">beginner</option>
                    <option value="intermediate">intermediate</option>
                    <option value="advanced">advanced</option>
                  </select>
                </Field>
                <Field label={t('course.tier')}>
                  <select className="input" value={newCourse.tier} onChange={(event) => setNewCourse((prev) => ({ ...prev, tier: event.target.value }))}>
                    <option value="free">free</option>
                    <option value="professional">professional</option>
                    <option value="premium">premium</option>
                  </select>
                </Field>
              </div>
              <Field label={t('admin.summary')}>
                <textarea className="input min-h-[70px]" value={newCourse.summary} onChange={(event) => setNewCourse((prev) => ({ ...prev, summary: event.target.value }))} />
              </Field>
              <button type="submit" className="btn-primary w-full" disabled={state.busy}>{t('action.create')}</button>
            </form>

            <div className="card p-3">
              <p className="px-2 py-1 text-xs font-bold uppercase tracking-wide text-slate-500">{t('admin.allCourses')}</p>
              <ul className="mt-1 max-h-[420px] space-y-1 overflow-y-auto">
                {courses.map((course) => (
                  <li key={course.id}>
                    <button
                      type="button"
                      onClick={() => setCourseId(course.id)}
                      className={`w-full rounded-lg px-2 py-2 text-left text-xs ${
                        courseId === course.id ? 'bg-brand-50 font-semibold text-brand-800' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className="block truncate">{course.title}</span>
                      <span className="text-[10px] text-slate-400">
                        {t('course.lessons', { count: course.lessons })} · {course.isPublished ? t('admin.published') : t('admin.draft')}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-4">
            {courseDetail?.course ? (
              <>
                <div className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-extrabold">{courseDetail.course.title}</h2>
                      <p className="text-xs text-slate-600">{courseDetail.course.departmentTitle}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="btn-ghost text-xs"
                        onClick={() =>
                          run(
                            () => api(`/admin/courses/${courseDetail.course.id}`, { method: 'PATCH', body: { isPublished: !courseDetail.course.isPublished } }),
                            [reloadCourses, reloadCourseDetail]
                          )
                        }
                      >
                        {courseDetail.course.isPublished ? t('admin.unpublish') : t('admin.publish')}
                      </button>
                      <Link to={`/courses/${courseDetail.course.slug}`} className="btn-ghost text-xs">{t('action.preview')}</Link>
                    </div>
                  </div>
                  <ul className="mt-3 divide-y divide-slate-100 text-xs">
                    {(courseDetail.lessons || []).map((lesson) => (
                      <li key={lesson.id} className="flex items-center justify-between py-2">
                        <span className="min-w-0 truncate">{lesson.position}. {lesson.title}</span>
                        <button
                          type="button"
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                          onClick={() => run(() => api(`/admin/lessons/${lesson.id}`, { method: 'DELETE' }), [reloadCourseDetail, reloadCourses])}
                        >
                          {t('action.delete')}
                        </button>
                      </li>
                    ))}
                    {!(courseDetail.lessons || []).length && <li className="py-2 text-slate-500">{t('course.noLessons')}</li>}
                  </ul>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="card p-5">
                    <p className="mb-3 text-sm font-bold">{t('admin.addLesson')}</p>
                    <LessonForm course={courseDetail.course} t={t} onCreated={() => { reloadCourseDetail(); reloadCourses() }} />
                  </div>
                  <div className="card p-5">
                    <p className="mb-3 text-sm font-bold">{t('admin.addQuestion')}</p>
                    {courseDetail.exam ? (
                      <QuestionForm exam={courseDetail.exam} t={t} onCreated={() => reloadCourseDetail()} />
                    ) : (
                      <p className="text-xs text-slate-500">{t('exam.notFound')}</p>
                    )}
                    {(courseDetail.questions || []).length > 0 && (
                      <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                        {courseDetail.questions.map((question) => (
                          <li key={question.id} className="flex items-start justify-between gap-2">
                            <span className="min-w-0 truncate">{question.position}. {question.prompt}</span>
                            <button
                              type="button"
                              className="shrink-0 font-semibold text-rose-600 hover:underline"
                              onClick={() => run(() => api(`/admin/questions/${question.id}`, { method: 'DELETE' }), [reloadCourseDetail])}
                            >
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="card p-8"><Loading /></div>
            )}
          </div>
        </div>
      )}

      {tab === 'results' && (
        <div className="card mt-5 overflow-x-auto p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('admin.results')}</p>
          <table className="mt-3 w-full text-left text-xs">
            <thead className="text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="py-1.5">{t('admin.student')}</th>
                <th className="py-1.5">{t('admin.course')}</th>
                <th className="py-1.5">{t('admin.score')}</th>
                <th className="py-1.5">{t('admin.result')}</th>
                <th className="py-1.5">{t('admin.submitted')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(attemptData?.attempts || []).map((attempt) => (
                <tr key={attempt.id}>
                  <td className="py-2 font-semibold text-slate-800">{attempt.student}</td>
                  <td className="py-2 text-slate-600">{attempt.course}</td>
                  <td className="py-2">{attempt.score}/{attempt.maxScore} ({attempt.percent}%)</td>
                  <td className="py-2"><Badge tone={attempt.passed ? 'brand' : 'rose'}>{attempt.passed ? t('exam.passed') : t('exam.notPassed')}</Badge></td>
                  <td className="py-2 text-slate-500">{formatDate(attempt.submittedAt)}</td>
                </tr>
              ))}
              {!(attemptData?.attempts || []).length && (
                <tr><td colSpan="5" className="py-3 text-slate-500">{t('admin.noAttempts')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'certificates' && (
        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="card overflow-x-auto p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('admin.certificatesCount')}</p>
            <table className="mt-3 w-full text-left text-xs">
              <thead className="text-[11px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="py-1.5">{t('certificate.code')}</th>
                  <th className="py-1.5">{t('admin.student')}</th>
                  <th className="py-1.5">{t('admin.course')}</th>
                  <th className="py-1.5">{t('admin.status')}</th>
                  <th className="py-1.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(certData?.certificates || []).map((certificate) => (
                  <tr key={certificate.id}>
                    <td className="py-2 font-mono text-[11px]">{certificate.code}</td>
                    <td className="py-2">
                      <span className="block font-semibold">{certificate.studentName}</span>
                      <span className="text-[11px] text-slate-500">{certificate.email}</span>
                    </td>
                    <td className="py-2 text-slate-600">{certificate.courseTitle}</td>
                    <td className="py-2">
                      <Badge tone={certificate.status === 'active' ? 'brand' : 'rose'}>{certificate.status}</Badge>
                    </td>
                    <td className="py-2 text-right">
                      {certificate.status === 'active' && (
                        <button
                          type="button"
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                          onClick={() => run(() => api(`/admin/certificates/${certificate.id}/revoke`, { method: 'POST' }), [reloadCerts])}
                        >
                          {t('admin.revoke')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!(certData?.certificates || []).length && (
                  <tr><td colSpan="5" className="py-3 text-slate-500">{t('certificate.none')}</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <form
            className="card space-y-3 p-5"
            onSubmit={(event) => {
              event.preventDefault()
              run(async () => {
                await api('/admin/certificates', { method: 'POST', body: { userId: Number(newCert.userId), courseId: Number(newCert.courseId), grade: newCert.grade } })
                setNewCert({ userId: '', courseId: '', grade: 'Pass' })
              }, [reloadCerts, reloadOverview])
            }}
          >
            <p className="text-sm font-bold">{t('admin.issueCertificate')}</p>
            <Field label={t('admin.student')}>
              <select className="input" required value={newCert.userId} onChange={(event) => setNewCert((prev) => ({ ...prev, userId: event.target.value }))}>
                <option value="">—</option>
                {studentOptions.map((student) => (
                  <option key={student.id} value={student.id}>{student.fullName} ({student.email})</option>
                ))}
              </select>
            </Field>
            <Field label={t('admin.course')}>
              <select className="input" required value={newCert.courseId} onChange={(event) => setNewCert((prev) => ({ ...prev, courseId: event.target.value }))}>
                <option value="">—</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>{course.title}</option>
                ))}
              </select>
            </Field>
            <Field label={t('certificate.grade')}>
              <input className="input" value={newCert.grade} onChange={(event) => setNewCert((prev) => ({ ...prev, grade: event.target.value }))} />
            </Field>
            <button type="submit" className="btn-primary w-full" disabled={state.busy}>{t('admin.issue')}</button>
          </form>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="space-y-2">
            {(announceData?.announcements || []).map((announcement) => (
              <div key={announcement.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{announcement.title}</p>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{announcement.body}</p>
                    <p className="mt-2 text-[11px] text-slate-400">{formatDate(announcement.createdAt)} · {announcement.audience}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={announcement.isPublished ? 'brand' : 'amber'}>
                      {announcement.isPublished ? t('admin.published') : t('admin.draft')}
                    </Badge>
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-slate-500 hover:text-brand-700"
                      onClick={() =>
                        run(
                          () => api(`/admin/announcements/${announcement.id}`, { method: 'PATCH', body: { isPublished: !announcement.isPublished } }),
                          [reloadAnnounce]
                        )
                      }
                    >
                      {announcement.isPublished ? t('admin.unpublish') : t('admin.publish')}
                    </button>
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                      onClick={() => run(() => api(`/admin/announcements/${announcement.id}`, { method: 'DELETE' }), [reloadAnnounce])}
                    >
                      {t('action.delete')}
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {!(announceData?.announcements || []).length && (
              <div className="card p-8 text-center text-xs text-slate-500">{t('admin.noAnnouncements')}</div>
            )}
          </div>

          <form
            className="card space-y-3 p-5"
            onSubmit={(event) => {
              event.preventDefault()
              run(async () => {
                await api('/admin/announcements', { method: 'POST', body: newAnnounce })
                setNewAnnounce({ title: '', body: '', audience: 'all' })
              }, [reloadAnnounce])
            }}
          >
            <p className="text-sm font-bold">{t('admin.newAnnouncement')}</p>
            <Field label={t('admin.title')}>
              <input className="input" required value={newAnnounce.title} onChange={(event) => setNewAnnounce((prev) => ({ ...prev, title: event.target.value }))} />
            </Field>
            <Field label={t('admin.body')}>
              <textarea className="input min-h-[120px]" required value={newAnnounce.body} onChange={(event) => setNewAnnounce((prev) => ({ ...prev, body: event.target.value }))} />
            </Field>
            <Field label={t('admin.audience')}>
              <select className="input" value={newAnnounce.audience} onChange={(event) => setNewAnnounce((prev) => ({ ...prev, audience: event.target.value }))}>
                <option value="all">all</option>
                <option value="students">students</option>
                <option value="instructors">instructors</option>
              </select>
            </Field>
            <button type="submit" className="btn-primary w-full" disabled={state.busy}>{t('admin.publish')}</button>
          </form>
        </div>
      )}

      {tab === 'settings' && (
        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_320px]">
          <form
            className="card space-y-3 p-5"
            onSubmit={(event) => {
              event.preventDefault()
              run(async () => {
                const payload = { ...settingsDraft }
                if (payload.ai_api_key === settings.ai_api_key_set) delete payload.ai_api_key
                await api('/admin/settings', { method: 'PATCH', body: payload })
              }, [reloadSettings])
            }}
          >
            <p className="text-sm font-bold">{t('admin.platformSettings')}</p>
            {Object.keys(settings)
              .filter((key) => key !== 'ai_api_key_set' && key !== 'ai_api_key_source')
              .map((key) => (
                <Field key={key} label={SETTING_LABELS[key] || key} hint={key === 'ai_api_key' ? (settings.ai_api_key_set ? `(${settings.ai_api_key_set})` : '') : ''}>
                  <input
                    className="input"
                    type={key === 'ai_api_key' ? 'password' : 'text'}
                    value={settingsDraft[key] ?? ''}
                    placeholder={key === 'ai_api_key' ? settings.ai_api_key_set || '' : ''}
                    onChange={(event) => setSettingsDraft((prev) => ({ ...prev, [key]: event.target.value }))}
                  />
                </Field>
              ))}
            <button type="submit" className="btn-primary" disabled={state.busy}>{t('action.save')}</button>
          </form>

          <div className="card space-y-3 p-5">
            <p className="text-sm font-bold">{t('ai.settingsTitle')}</p>
            <div className="space-y-1 text-xs text-slate-600">
              <p><strong>{t('ai.provider')}:</strong> {ai?.provider || '—'}</p>
              <p><strong>{t('ai.model')}:</strong> {ai?.model || '—'}</p>
              <p><strong>{t('ai.keySource')}:</strong> {ai?.keySource || '—'}</p>
              <p><strong>{t('ai.connected')}:</strong> {ai?.configured ? t('common.yes') : t('common.no')}</p>
              {ai?.reason && <p className="text-amber-700">{ai.reason}</p>}
            </div>
            <button
              type="button"
              className="btn-ghost w-full text-xs"
              disabled={state.busy}
              onClick={() =>
                run(async () => {
                  const result = await api('/admin/ai/test', { method: 'POST' })
                  setNotice(result?.ok ? `${t('ai.testOk')} · ${result.reply?.slice(0, 160) || ''}` : `${t('ai.testFailed')}: ${result?.error || ''}`)
                })
              }
            >
              {t('ai.testConnection')}
            </button>
            <p className="text-[11px] leading-relaxed text-slate-500">{t('ai.adminNote')}</p>
          </div>
        </div>
      )}
    </div>
  )
}
