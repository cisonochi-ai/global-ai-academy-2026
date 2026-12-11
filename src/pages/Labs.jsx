import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { Badge, ErrorNote, Icon, Loading, Spinner, useApi, useDocumentTitle } from '../components/ui.jsx'

const INDICATOR_LABELS = {
  urgency: 'Pressure to act immediately',
  lookalike_domain: 'Look-alike or misspelt domain',
  link_mismatch: 'Link text does not match the real address',
  credential_request: 'Asks for a password or credentials',
  generic_greeting: 'Generic greeting instead of your name',
  unexpected_request: 'Unexpected request out of context',
  personalised: 'Correctly personalised with real context',
  expected_attachment: 'Attachment you were expecting',
  no_urgency_pressure: 'No time pressure',
  matches_context: 'Matches a known, verified process'
}

function ScoreBar({ score }) {
  const tone = score >= 80 ? 'bg-emerald-500' : score >= 50 ? 'bg-amber-500' : 'bg-rose-500'
  return (
    <div className="mt-2">
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full ${tone}`} style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
      </div>
      <p className="mt-1 text-xs font-semibold text-slate-600">{score}/100</p>
    </div>
  )
}

function PasswordAudit({ t }) {
  const [password, setPassword] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const data = await api('/labs/password-audit', { method: 'POST', body: { password } })
      setAnalysis(data.analysis)
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{t('lab.password.title')}</h3>
      <p className="mt-1 text-xs text-slate-600">{t('lab.password.lead')}</p>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          className="input font-mono text-sm"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={t('lab.password.placeholder')}
          autoComplete="off"
        />
        <button type="submit" className="btn-primary sm:w-auto" disabled={busy || !password}>
          {busy && <Spinner className="h-4 w-4" />}
          {t('lab.audit')}
        </button>
      </form>
      <ErrorNote>{error}</ErrorNote>
      {analysis && (
        <div className="mt-4 rounded-xl bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">{t('lab.password.score')}</p>
            <Badge tone={analysis.score >= 80 ? 'green' : analysis.score >= 50 ? 'amber' : 'rose'}>{analysis.score}/100</Badge>
          </div>
          <ScoreBar score={analysis.score} />
          {Array.isArray(analysis.checks) && (
            <ul className="mt-3 space-y-1.5">
              {analysis.checks.map((check, index) => {
                const label = typeof check === 'string' ? check : check.label || check.id
                const passed = typeof check === 'object' ? check.passed : true
                return (
                  <li key={`${label}-${index}`} className="flex items-start gap-2 text-xs">
                    <Icon
                      name={passed ? 'check' : 'close'}
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${passed ? 'text-emerald-600' : 'text-rose-500'}`}
                    />
                    <span className="text-slate-700">
                      {label}
                      {typeof check === 'object' && check.detail ? <span className="text-slate-500"> — {check.detail}</span> : null}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          {Array.isArray(analysis.suggestions) && analysis.suggestions.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-600">
              {analysis.suggestions.map((suggestion) => (
                <li key={suggestion}>{suggestion}</li>
              ))}
            </ul>
          )}
          {analysis.estimate && <p className="mt-2 text-[11px] text-slate-500">{analysis.estimate}</p>}
        </div>
      )}
    </div>
  )
}

function PhishingLab({ t }) {
  const { data, loading } = useApi('/labs/phishing')
  const [scenarioId, setScenarioId] = useState(null)
  const [verdict, setVerdict] = useState('')
  const [indicators, setIndicators] = useState([])
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (data?.scenarios?.length && !scenarioId) setScenarioId(data.scenarios[0].id)
  }, [data, scenarioId])

  if (loading) return <Loading />
  const scenario = data?.scenarios?.find((item) => item.id === scenarioId)
  if (!scenario) return null

  const toggle = (indicator) =>
    setIndicators((prev) => (prev.includes(indicator) ? prev.filter((item) => item !== indicator) : [...prev, indicator]))

  const check = async () => {
    setBusy(true)
    setError('')
    try {
      const data = await api('/labs/phishing/check', { method: 'POST', body: { scenarioId, verdict, indicators } })
      setResult(data)
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{t('lab.phishing.title')}</h3>
      <div className="mt-3 flex flex-wrap gap-1">
        {data.scenarios.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setScenarioId(item.id)
              setResult(null)
              setVerdict('')
              setIndicators([])
            }}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              scenarioId === item.id ? 'bg-ink-900 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {t('lab.message')} {index + 1}
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-xl border border-slate-200 p-4">
        <p className="text-xs text-slate-500">{t('label.from')}: <span className="font-semibold text-slate-700">{scenario.from}</span></p>
        <p className="mt-1 text-sm font-bold">{scenario.subject}</p>
        <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">{scenario.body}</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {['legitimate', 'phishing'].map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setVerdict(option)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              verdict === option ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {t(`lab.phishing.verdict.${option}`)}
          </button>
        ))}
      </div>

      <p className="mt-4 text-xs font-semibold text-slate-600">{t('lab.phishing.indicators')}</p>
      <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {data.indicatorOptions.map((indicator) => (
          <label key={indicator} className="flex items-start gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={indicators.includes(indicator)}
              onChange={() => toggle(indicator)}
            />
            <span>{INDICATOR_LABELS[indicator] || indicator}</span>
          </label>
        ))}
      </div>

      <button type="button" className="btn-primary mt-3" onClick={check} disabled={busy || !verdict}>
        {busy && <Spinner className="h-4 w-4" />}
        {t('lab.checkAnswer')}
      </button>
      <ErrorNote>{error}</ErrorNote>

      {result && (
        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-bold">{result.verdictCorrect ? t('lab.correct') : t('lab.review')}</p>
            <Badge tone={result.score >= 70 ? 'green' : 'amber'}>{result.score}/100</Badge>
          </div>
          <p className="mt-2 text-slate-700">{result.explanation}</p>
          {result.missed?.length > 0 && (
            <p className="mt-2 text-slate-600">
              <span className="font-semibold">{t('lab.missed')}:</span>{' '}
              {result.missed.map((item) => INDICATOR_LABELS[item] || item).join(', ')}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function IncidentLab({ t }) {
  const { data, loading } = useApi('/labs/incident')
  const [history, setHistory] = useState([])
  const [feedback, setFeedback] = useState(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) return <Loading />
  const scenario = data?.scenario
  if (!scenario) return null
  const index = history.length
  const step = scenario.steps[index]
  const finished = index >= scenario.steps.length

  const decide = async (choiceId) => {
    setBusy(true)
    setError('')
    try {
      const result = await api('/labs/incident/decide', {
        method: 'POST',
        body: { stepId: step.id, choiceId, history }
      })
      setFeedback(result)
      setTotal(result.total)
      setHistory((prev) => [...prev, { stepId: step.id, choiceId }])
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{scenario.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">{scenario.briefing}</p>
      {!finished ? (
        <div className="mt-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            {t('lab.step')} {index + 1}/{scenario.steps.length}
          </p>
          <p className="mt-1 text-sm font-semibold">{step.title}</p>
          {step.detail && <p className="mt-1 text-xs text-slate-600">{step.detail}</p>}
          <div className="mt-3 space-y-2">
            {step.choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => decide(choice.id)}
                disabled={busy}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-left text-xs font-medium hover:border-brand-300 hover:bg-brand-50 disabled:opacity-60"
              >
                {choice.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-slate-50 p-4">
          <p className="text-sm font-bold">{t('lab.incidentComplete')}</p>
          <ScoreBar score={Math.max(0, Math.min(100, total))} />
          <button
            type="button"
            className="btn-outline mt-3"
            onClick={() => {
              setHistory([])
              setFeedback(null)
              setTotal(0)
            }}
          >
            {t('action.retry')}
          </button>
        </div>
      )}
      <ErrorNote>{error}</ErrorNote>
      {feedback && (
        <p className={`mt-3 rounded-xl px-3 py-2 text-xs ${feedback.correct ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
          {feedback.feedback} <span className="font-semibold">({feedback.impact > 0 ? '+' : ''}{feedback.impact})</span>
        </p>
      )}
    </div>
  )
}

function CodeSandbox({ t }) {
  const { user } = useAuth()
  const [code, setCode] = useState("function average(values) {\n  const total = values.reduce((sum, value) => sum + value, 0)\n  return total / values.length\n}\n\nconsole.log(average([4, 8, 15, 16, 23, 42]))\n")
  const [output, setOutput] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async () => {
    setBusy(true)
    setError('')
    try {
      const data = await api('/labs/code/run', { method: 'POST', body: { code } })
      setOutput(data)
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{t('lab.code.title')}</h3>
      <p className="mt-1 text-xs text-slate-600">{t('lab.code.lead')}</p>
      <textarea
        className="input mt-3 min-h-[180px] font-mono text-xs"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        spellCheck={false}
      />
      <div className="mt-2 flex items-center gap-2">
        <button type="button" className="btn-primary" onClick={run} disabled={busy || !user}>
          {busy && <Spinner className="h-4 w-4" />}
          {t('lab.run')}
        </button>
        {!user && <span className="text-xs text-slate-500">{t('lab.loginToRun')}</span>}
      </div>
      <ErrorNote>{error}</ErrorNote>
      {output && (
        <pre className="mt-3 max-h-56 overflow-auto rounded-xl bg-ink-900 p-3 text-xs text-emerald-200">
          {output.ok ? output.output || String(output.result ?? '') : `${output.error}`}
        </pre>
      )}
    </div>
  )
}

function DebugLab({ t }) {
  const { data, loading } = useApi('/labs/debug')
  const [code, setCode] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (data?.exercise?.broken) setCode(data.exercise.broken)
  }, [data])

  if (loading) return <Loading />
  const exercise = data?.exercise
  if (!exercise) return null

  const check = async () => {
    setBusy(true)
    setError('')
    try {
      const data = await api('/labs/debug/check', { method: 'POST', body: { code } })
      setResult(data)
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{exercise.title}</h3>
      <p className="mt-1 text-xs text-slate-600">{t('lab.debug.lead')}</p>
      <textarea
        className="input mt-3 min-h-[170px] font-mono text-xs"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        spellCheck={false}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={check} disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />}
          {t('lab.checkAnswer')}
        </button>
        <button type="button" className="btn-ghost" onClick={() => setCode(exercise.broken)}>{t('action.retry')}</button>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {result && (
        <div className={`mt-3 rounded-xl p-3 text-xs ${result.passed ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
          <p className="font-bold">{result.passed ? t('lab.correct') : t('lab.review')}</p>
          {result.output && <pre className="mt-1 whitespace-pre-wrap font-mono text-[11px]">{result.output}</pre>}
          {result.error && <p className="mt-1 font-mono text-[11px]">{result.error}</p>}
          {!result.passed && <p className="mt-1">{t('lab.expected')}: <span className="font-mono">{result.expected}</span></p>}
        </div>
      )}
    </div>
  )
}

function SqlLab({ t }) {
  const { data, loading } = useApi('/labs/sql')
  const { user } = useAuth()
  const [query, setQuery] = useState('SELECT name, salary FROM employees ORDER BY salary DESC LIMIT 5;')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (loading) return <Loading />

  const run = async () => {
    setBusy(true)
    setError('')
    try {
      const data = await api('/labs/sql/run', { method: 'POST', body: { query } })
      setResult(data)
    } catch (err) {
      setError(err.data?.message || t(`error.${err.message}`) || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{t('lab.sql.title')}</h3>
      <p className="mt-1 text-xs text-slate-600">{t('lab.sql.lead')}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {data.schema.map((table) => (
          <span key={table.table} className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
            {table.table}({table.columns.join(', ')})
          </span>
        ))}
      </div>
      <ul className="mt-3 space-y-1 text-xs text-slate-600">
        {data.exercises.map((exercise) => (
          <li key={exercise.id}><span className="font-semibold">{exercise.title}:</span> {exercise.prompt}</li>
        ))}
      </ul>
      <textarea
        className="input mt-3 min-h-[110px] font-mono text-xs"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        spellCheck={false}
      />
      <div className="mt-2 flex items-center gap-2">
        <button type="button" className="btn-primary" onClick={run} disabled={busy || !user}>
          {busy && <Spinner className="h-4 w-4" />}
          {t('lab.runQuery')}
        </button>
        {!user && <span className="text-xs text-slate-500">{t('lab.loginToRun')}</span>}
      </div>
      <ErrorNote>{error}</ErrorNote>
      {result && (
        <div className="mt-3 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200">
                {result.columns.map((column) => (
                  <th key={column} className="px-2 py-1 font-semibold text-slate-600">{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row, index) => (
                <tr key={index} className="border-b border-slate-100">
                  {result.columns.map((column) => (
                    <td key={column} className="px-2 py-1 font-mono text-[11px]">{String(row[column] ?? '')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-[11px] text-slate-500">{result.rowCount} {t('lab.rows')} · {result.elapsedMs} ms</p>
          {result.exercise && (
            <p className={`mt-1 text-[11px] font-semibold ${result.exercise.passed ? 'text-emerald-700' : 'text-amber-700'}`}>
              {result.exercise.passed ? t('lab.exercisePassed') : result.exercise.hint || t('lab.exercisePending')}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function PromptLab({ t }) {
  const [prompt, setPrompt] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const analyse = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const data = await api('/labs/prompt/analyse', { method: 'POST', body: { prompt } })
      setResult(data)
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{t('lab.prompt.title')}</h3>
      <p className="mt-1 text-xs text-slate-600">{t('lab.prompt.lead')}</p>
      <form onSubmit={analyse} className="mt-3">
        <textarea
          className="input min-h-[120px] text-sm"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={t('lab.prompt.placeholder')}
        />
        <button type="submit" className="btn-primary mt-2" disabled={busy || prompt.trim().length < 10}>
          {busy && <Spinner className="h-4 w-4" />}
          {t('lab.analyse')}
        </button>
      </form>
      <ErrorNote>{error}</ErrorNote>
      {result && (
        <div className="mt-3 rounded-xl bg-slate-50 p-4 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-bold">{t('lab.prompt.score')}</p>
            <Badge tone={result.score >= 70 ? 'green' : 'amber'}>{result.score}/100</Badge>
          </div>
          <ul className="mt-2 space-y-1">
            {result.checks.map((check, index) => (
              <li key={index} className="flex items-start gap-2">
                <Icon name={check.passed ? 'check' : 'close'} className={`mt-0.5 h-3.5 w-3.5 ${check.passed ? 'text-emerald-600' : 'text-rose-500'}`} />
                <span className="text-slate-700">{check.label}</span>
              </li>
            ))}
          </ul>
          {result.improved && (
            <div className="mt-3">
              <p className="font-semibold text-slate-700">{t('lab.prompt.improved')}</p>
              <p className="mt-1 whitespace-pre-wrap rounded-lg bg-white p-2 font-mono text-[11px] text-slate-700">{result.improved}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SubnetLab({ t }) {
  const [address, setAddress] = useState('192.168.10.34')
  const [cidr, setCidr] = useState('26')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const calculate = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const data = await api('/labs/subnet', { method: 'POST', body: { address, cidr: Number(cidr) } })
      setResult(data.result)
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{t('lab.subnet.title')}</h3>
      <form onSubmit={calculate} className="mt-3 grid gap-2 sm:grid-cols-[1fr_100px_auto]">
        <input className="input font-mono text-sm" value={address} onChange={(event) => setAddress(event.target.value)} />
        <input className="input font-mono text-sm" value={cidr} onChange={(event) => setCidr(event.target.value)} />
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />}
          {t('lab.calculate')}
        </button>
      </form>
      <ErrorNote>{error}</ErrorNote>
      {result && (
        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          {Object.entries(result).map(([key, value]) => (
            <div key={key} className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{key}</dt>
              <dd className="font-mono text-[11px] text-slate-800">
                {Array.isArray(value) ? value.join(', ') : typeof value === 'object' && value ? JSON.stringify(value) : String(value)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

function TroubleshootLab({ t }) {
  const { data, loading } = useApi('/labs/troubleshoot')
  const [answers, setAnswers] = useState({})
  const [error, setError] = useState('')

  if (loading) return <Loading />

  const answer = async (drillId, optionId) => {
    setError('')
    try {
      const result = await api('/labs/troubleshoot/answer', { method: 'POST', body: { drillId, optionId } })
      setAnswers((prev) => ({ ...prev, [drillId]: result }))
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{t('lab.troubleshoot.title')}</h3>
      <ErrorNote>{error}</ErrorNote>
      <div className="mt-3 space-y-4">
        {data.drills.map((drill) => {
          const answerState = answers[drill.id]
          return (
            <div key={drill.id} className="rounded-xl border border-slate-200 p-3">
              <p className="text-xs font-semibold text-slate-800">{drill.symptom}</p>
              <div className="mt-2 space-y-1.5">
                {drill.options.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => answer(drill.id, option.id)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-left text-[11px] ${
                      answerState && option.id
                        ? 'border-slate-200 hover:bg-slate-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {answerState && (
                <p className={`mt-2 rounded-lg px-2 py-1.5 text-[11px] ${answerState.correct ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
                  {answerState.feedback}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function WebLab({ t }) {
  const { data, loading } = useApi('/labs/web/starters')
  const [html, setHtml] = useState('')
  const [review, setReview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (data?.starters?.length && !html) setHtml(data.starters[0].html)
  }, [data, html])

  if (loading) return <Loading />

  const runReview = async () => {
    setBusy(true)
    setError('')
    try {
      const data = await api('/labs/web/review', { method: 'POST', body: { html } })
      setReview(data)
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{t('lab.web.title')}</h3>
      <div className="mt-2 flex flex-wrap gap-1">
        {data.starters.map((starter) => (
          <button
            key={starter.id}
            type="button"
            onClick={() => setHtml(starter.html)}
            className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
          >
            {starter.title}
          </button>
        ))}
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <textarea
          className="input min-h-[220px] font-mono text-xs"
          value={html}
          onChange={(event) => setHtml(event.target.value)}
          spellCheck={false}
        />
        <iframe
          title="preview"
          className="min-h-[220px] w-full rounded-xl border border-slate-200 bg-white"
          sandbox=""
          srcDoc={html}
        />
      </div>
      <button type="button" className="btn-primary mt-2" onClick={runReview} disabled={busy || !html}>
        {busy && <Spinner className="h-4 w-4" />}
        {t('lab.review')}
      </button>
      <ErrorNote>{error}</ErrorNote>
      {review && (
        <div className="mt-3 rounded-xl bg-slate-50 p-4 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-bold">{t('lab.web.checks')}</p>
            <Badge tone={review.score >= 70 ? 'green' : 'amber'}>{review.score}%</Badge>
          </div>
          <ul className="mt-2 space-y-1">
            {review.checks.map((check, index) => (
              <li key={index} className="flex items-start gap-2">
                <Icon name={check.passed ? 'check' : 'close'} className={`mt-0.5 h-3.5 w-3.5 ${check.passed ? 'text-emerald-600' : 'text-rose-500'}`} />
                <span className="text-slate-700">{check.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function AssistantBrief({ t }) {
  const [brief, setBrief] = useState({ purpose: '', audience: '', scope: '', refusals: '' })
  const [saved, setSaved] = useState(false)
  const complete = Object.values(brief).every((value) => value.trim().length > 10)

  return (
    <div className="card p-5">
      <h3 className="text-sm font-bold">{t('lab.assistant.title')}</h3>
      <p className="mt-1 text-xs text-slate-600">{t('lab.assistant.lead')}</p>
      <div className="mt-3 grid gap-2">
        {[
          ['purpose', t('lab.assistant.purpose')],
          ['audience', t('lab.assistant.audience')],
          ['scope', t('lab.assistant.scope')],
          ['refusals', t('lab.assistant.refusals')]
        ].map(([key, label]) => (
          <label key={key} className="text-xs font-semibold text-slate-600">
            {label}
            <textarea
              className="input mt-1 min-h-[64px] text-xs font-normal"
              value={brief[key]}
              onChange={(event) => {
                setBrief((prev) => ({ ...prev, [key]: event.target.value }))
                setSaved(false)
              }}
            />
          </label>
        ))}
      </div>
      <button type="button" className="btn-primary mt-3" disabled={!complete} onClick={() => setSaved(true)}>
        {t('action.save')}
      </button>
      {saved && <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{t('lab.assistant.saved')}</p>}
    </div>
  )
}

function LabBody({ labId, t }) {
  if (labId === 'cyber') {
    return (
      <div className="space-y-4">
        <PasswordAudit t={t} />
        <PhishingLab t={t} />
        <IncidentLab t={t} />
      </div>
    )
  }
  if (labId === 'programming') {
    return (
      <div className="space-y-4">
        <CodeSandbox t={t} />
        <DebugLab t={t} />
        <SqlLab t={t} />
      </div>
    )
  }
  if (labId === 'ai') {
    return (
      <div className="space-y-4">
        <PromptLab t={t} />
        <AssistantBrief t={t} />
      </div>
    )
  }
  if (labId === 'networking') {
    return (
      <div className="space-y-4">
        <SubnetLab t={t} />
        <TroubleshootLab t={t} />
      </div>
    )
  }
  if (labId === 'web') {
    return <WebLab t={t} />
  }
  return null
}

export function Labs() {
  const { t } = useI18n()
  const { data, loading, error, reload } = useApi('/labs')
  useDocumentTitle(t('nav.labs'))

  return (
    <div className="container-page py-10">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">{t('labs.eyebrow')}</p>
      <h1 className="mt-1 text-3xl font-extrabold">{t('labs.title')}</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">{t('labs.lead')}</p>

      {loading ? (
        <div className="py-16"><Loading /></div>
      ) : error ? (
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.labs.map((lab) => (
            <Link key={lab.id} to={`/labs/${lab.id}`} className="card group p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${lab.accent}1a`, color: lab.accent }}>
                <Icon name={lab.icon} className="h-5 w-5" />
              </span>
              <h2 className="mt-3 text-base font-bold">{lab.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{lab.summary}</p>
              <p className="mt-3 text-[11px] font-semibold text-slate-500">
                {lab.exercises.length} {t('labs.exercises')}
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-700 group-hover:underline">
                {t('labs.open')} <Icon name="arrow" className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export function LabDetail() {
  const { labId } = useParams()
  const { t } = useI18n()
  const { data, loading, error, reload } = useApi('/labs')
  const lab = useMemo(() => data?.labs?.find((item) => item.id === labId), [data, labId])
  useDocumentTitle(lab?.title || t('nav.labs'))

  if (loading) return <div className="container-page py-16"><Loading /></div>
  if (error) {
    return (
      <div className="container-page py-16">
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
      </div>
    )
  }
  if (!lab) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-sm font-semibold">{t('labs.notFound')}</p>
        <Link to="/labs" className="btn-outline mt-4">{t('nav.labs')}</Link>
      </div>
    )
  }

  return (
    <div className="container-page max-w-4xl py-10">
      <Link to="/labs" className="text-xs font-semibold text-brand-700 hover:underline">← {t('nav.labs')}</Link>
      <div className="mt-3 flex items-start gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: `${lab.accent}1a`, color: lab.accent }}>
          <Icon name={lab.icon} className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold">{lab.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">{lab.summary}</p>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <span className="font-bold">{t('labs.safety')}: </span>
        {lab.safety}
      </div>

      <div className="mt-5">
        <LabBody labId={lab.id} t={t} />
      </div>
    </div>
  )
}
