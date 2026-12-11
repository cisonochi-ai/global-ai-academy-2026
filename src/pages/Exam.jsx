import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useI18n } from '../lib/i18n.jsx'
import { Badge, ErrorNote, Icon, Loading, Progress, RichText, Spinner, useApi, useDocumentTitle } from '../components/ui.jsx'

function formatClock(seconds) {
  const safe = Math.max(0, seconds)
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function Exam() {
  const { slug } = useParams()
  const { t } = useI18n()
  const { data, loading, error, reload } = useApi(`/courses/${slug}/exam`)
  const [answers, setAnswers] = useState({})
  const [attemptId, setAttemptId] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [remaining, setRemaining] = useState(null)
  const submitting = useRef(false)
  useDocumentTitle(data?.exam?.title || t('exam.title'))

  const questions = data?.questions ?? []
  const durationMin = data?.exam?.durationMin ?? 0

  const submit = useCallback(
    async (auto = false) => {
      if (submitting.current) return
      submitting.current = true
      setBusy(true)
      setActionError('')
      try {
        const payload = await api(`/courses/${slug}/exam/attempt`, {
          method: 'POST',
          body: { attemptId: attemptId || data?.activeAttempt?.id, answers }
        })
        setResult(payload)
        if (auto) setActionError(t('exam.timeExpired'))
      } catch (err) {
        setActionError(err.message)
      } finally {
        submitting.current = false
        setBusy(false)
      }
    },
    [answers, attemptId, data, slug, t]
  )

  useEffect(() => {
    if (data?.activeAttempt && !startedAt && !result) {
      setAttemptId(data.activeAttempt.id)
      setStartedAt(data.activeAttempt.startedAt)
    }
  }, [data, startedAt, result])

  useEffect(() => {
    if (!startedAt || result || !durationMin) return
    const deadline = new Date(startedAt).getTime() + durationMin * 60_000
    const tick = () => {
      const left = Math.round((deadline - Date.now()) / 1000)
      setRemaining(left)
      if (left <= 0) submit(true)
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [startedAt, durationMin, result, submit])

  const start = async () => {
    setBusy(true)
    setActionError('')
    try {
      const payload = await api(`/courses/${slug}/exam/start`, { method: 'POST' })
      setAttemptId(payload.attemptId)
      setStartedAt(payload.startedAt)
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const answeredCount = useMemo(
    () => questions.filter((q) => String(answers[q.id] ?? '').trim() !== '').length,
    [answers, questions]
  )

  if (loading) return <div className="container-page py-16"><Loading /></div>
  if (error) {
    return (
      <div className="container-page py-16">
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
        <Link to={`/courses/${slug}`} className="btn-outline mt-4">{t('lesson.backToCourse')}</Link>
      </div>
    )
  }

  const exam = data.exam

  if (result) {
    return (
      <div className="container-page max-w-3xl py-10">
        <div className={`card overflow-hidden ${result.passed ? 'border-brand-300' : 'border-rose-200'}`}>
          <div className={`px-6 py-8 text-center ${result.passed ? 'bg-brand-50' : 'bg-rose-50'}`}>
            <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${result.passed ? 'bg-brand-600 text-white' : 'bg-rose-500 text-white'}`}>
              <Icon name={result.passed ? 'check' : 'close'} className="h-7 w-7" />
            </span>
            <h1 className="mt-4 text-2xl font-extrabold">{result.passed ? t('exam.passed') : t('exam.failed')}</h1>
            <p className="mt-1 text-sm text-slate-600">{exam.courseTitle} · {exam.title}</p>
            <div className="mt-5 flex items-center justify-center gap-6">
              <div>
                <p className="text-3xl font-extrabold">{result.percentage}%</p>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('label.score')}</p>
              </div>
              <div>
                <p className="text-3xl font-extrabold">{result.score}/{result.maxScore}</p>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('label.questions')}</p>
              </div>
              <div>
                <p className="text-3xl font-extrabold">{result.passScore}%</p>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('exam.passMark')}</p>
              </div>
            </div>
          </div>
          <div className="space-y-3 px-6 py-6">
            {result.certificate && (
              <Link to={`/certificates/${result.certificate.code}`} className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">
                <span className="inline-flex items-center gap-2">
                  <Icon name="cert" className="h-4 w-4" />
                  {t('exam.certificate')}
                </span>
                <span className="font-mono text-xs">{result.certificate.code}</span>
              </Link>
            )}
            <div className="flex flex-wrap gap-3">
              <Link to={`/courses/${slug}`} className="btn-outline">{t('lesson.backToCourse')}</Link>
              <Link to="/dashboard" className="btn-primary">{t('nav.dashboard')}</Link>
            </div>
          </div>
        </div>

        <h2 className="mt-8 text-lg font-bold">{t('exam.feedback')}</h2>
        <ol className="mt-3 space-y-3">
          {questions.map((question, index) => {
            const item = result.feedback.find((f) => f.questionId === question.id)
            const correct = item?.correct
            return (
              <li key={question.id} className={`card p-5 ${correct ? 'border-emerald-200' : 'border-rose-200'}`}>
                <div className="flex items-start gap-3">
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${correct ? 'bg-emerald-500' : 'bg-rose-500'}`}>
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{question.prompt}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      {t('exam.awarded', { awarded: item?.awarded ?? 0, points: item?.points ?? question.points })}
                    </p>
                    {question.type === 'written' ? (
                      <>
                        <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{String(answers[question.id] ?? '') || t('exam.unanswered')}</p>
                        {item?.missingKeywords?.length > 0 && (
                          <p className="mt-2 text-xs text-slate-600">{t('exam.missingKeywords')}: {item.missingKeywords.join(', ')}</p>
                        )}
                      </>
                    ) : (
                      !correct && item?.correctAnswer && (
                        <p className="mt-2 text-sm text-emerald-700">{t('exam.correctAnswer')}: {item.correctAnswer}</p>
                      )
                    )}
                    {item?.explanation && <RichText text={item.explanation} className="mt-2 !text-xs" />}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    )
  }

  if (!data.unlocked) {
    return (
      <div className="container-page max-w-2xl py-12">
        <div className="card p-6 text-center">
          <Icon name="lock" className="mx-auto h-9 w-9 text-slate-400" />
          <h1 className="mt-3 text-2xl font-extrabold">{exam.title}</h1>
          <p className="mt-2 text-sm text-slate-600">{t('exam.unlock')}</p>
          <div className="mx-auto mt-5 max-w-sm">
            <Progress value={data.progress?.percent ?? 0} />
            <p className="mt-2 text-xs font-semibold text-slate-500">
              {t('dashboard.lessonsDone', { done: data.progress?.completed ?? 0, total: data.progress?.total ?? 0 })}
            </p>
          </div>
          <Link to={`/courses/${slug}`} className="btn-primary mt-6">{t('course.continueLearning')}</Link>
        </div>
      </div>
    )
  }

  if (!startedAt) {
    return (
      <div className="container-page max-w-2xl py-12">
        <div className="card p-6">
          <Badge tone="brand">{exam.courseTitle}</Badge>
          <h1 className="mt-3 text-2xl font-extrabold">{exam.title}</h1>
          <RichText text={exam.instructions} className="mt-3" />
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs font-semibold uppercase text-slate-500">{t('label.questions')}</dt>
              <dd className="text-lg font-bold">{questions.length}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs font-semibold uppercase text-slate-500">{t('label.minutes')}</dt>
              <dd className="text-lg font-bold">{exam.durationMin}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs font-semibold uppercase text-slate-500">{t('exam.passMark')}</dt>
              <dd className="text-lg font-bold">{exam.passScore}%</dd>
            </div>
          </dl>
          {data.attempts?.length > 0 && (
            <div className="mt-5">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('dash.myAttempts')}</h2>
              <ul className="mt-2 divide-y divide-slate-100 text-sm">
                {data.attempts.map((attempt) => (
                  <li key={attempt.id} className="flex items-center justify-between py-2">
                    <span className="text-slate-600">{new Date(attempt.submittedAt).toLocaleDateString()}</span>
                    <span className="flex items-center gap-2">
                      <span className="font-semibold">{attempt.percentage}%</span>
                      <Badge tone={attempt.passed ? 'green' : 'rose'}>{attempt.passed ? t('exam.passed') : t('exam.failed')}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ErrorNote>{actionError}</ErrorNote>
          <button type="button" onClick={start} className="btn-primary mt-5 w-full !py-3" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="play" className="h-4 w-4" />}
            {data.attempts?.length > 0 ? t('exam.retake') : t('action.start')}
          </button>
          <p className="mt-2 text-center text-[11px] text-slate-500">{t('exam.timerNote')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container-page max-w-3xl py-8">
      <div className="sticky top-16 z-10 -mx-4 mb-6 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{exam.title}</p>
          <p className="text-xs text-slate-500">{t('exam.progress', { answered: answeredCount, total: questions.length })}</p>
        </div>
        {remaining !== null && (
          <span className={`badge ${remaining <= 120 ? 'bg-rose-50 text-rose-700' : 'bg-ink-900 text-white'}`}>
            <Icon name="clock" className="mr-1 h-3 w-3" />
            {formatClock(remaining)}
          </span>
        )}
      </div>

      <ErrorNote>{actionError}</ErrorNote>

      <ol className="space-y-4">
        {questions.map((question, index) => (
          <li key={question.id} className="card p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink-900 text-xs font-bold text-white">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-relaxed">{question.prompt}</p>
                <p className="mt-1 text-[11px] uppercase tracking-wide text-slate-400">
                  {t(`exam.type.${question.type}`)} · {question.points} {question.points === 1 ? 'pt' : 'pts'}
                </p>

                {question.type === 'mcq' && (
                  <div className="mt-3 space-y-2">
                    {(question.options ?? []).map((option, optionIndex) => {
                      const value = String(optionIndex)
                      const checked = String(answers[question.id] ?? '') === value
                      return (
                        <label
                          key={value}
                          className={`flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                            checked ? 'border-brand-400 bg-brand-50 font-semibold text-brand-900' : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${question.id}`}
                            value={value}
                            checked={checked}
                            onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: value }))}
                            className="mt-0.5 accent-brand-600"
                          />
                          <span>{option}</span>
                        </label>
                      )
                    })}
                  </div>
                )}

                {question.type === 'truefalse' && (
                  <div className="mt-3 flex gap-2">
                    {['true', 'false'].map((value) => {
                      const checked = String(answers[question.id] ?? '') === value
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: value }))}
                          className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                            checked ? 'border-brand-400 bg-brand-50 text-brand-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {t(`exam.bool.${value}`)}
                        </button>
                      )
                    })}
                  </div>
                )}

                {question.type === 'written' && (
                  <textarea
                    className="input mt-3 min-h-32"
                    placeholder={t('exam.writtenHint')}
                    value={answers[question.id] ?? ''}
                    onChange={(event) => setAnswers((prev) => ({ ...prev, [question.id]: event.target.value }))}
                  />
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-xs text-slate-500">
          {t('exam.confirmSubmit')}
          {answeredCount < questions.length && ` · ${t('exam.unansweredCount', { count: questions.length - answeredCount })}`}
        </p>
        <button type="button" onClick={() => submit(false)} className="btn-primary" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
          {t('exam.submit')}
        </button>
      </div>
    </div>
  )
}
