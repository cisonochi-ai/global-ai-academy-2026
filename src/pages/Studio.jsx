import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { Badge, ErrorNote, Field, Icon, Loading, Spinner, formatDate, useApi, useDocumentTitle } from '../components/ui.jsx'

function ProjectPlan({ project, t, onChange }) {
  const plan = project.plan || {}
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-brand-50 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-brand-700">{t('studio.plan')}</p>
        <p className="mt-1 text-sm leading-relaxed text-brand-900">{plan.summary}</p>
      </div>

      {Array.isArray(plan.stack) && plan.stack.length > 0 && (
        <div className="card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('studio.stack')}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {plan.stack.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(plan.steps) && (
        <div className="card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('studio.steps')}</p>
          <ol className="mt-2 space-y-3">
            {plan.steps.map((step) => (
              <li key={step.position} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink-900 text-[11px] font-bold text-white">
                    {step.position}
                  </span>
                  <p className="text-sm font-semibold">{step.title}</p>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{step.detail}</p>
                {step.deliverable && (
                  <p className="mt-1 text-[11px] font-semibold text-brand-700">{t('studio.deliverable')}: {step.deliverable}</p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {Array.isArray(plan.components) && plan.components.length > 0 && (
        <div className="card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('studio.components')}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {plan.components.map((component) => (
              <span key={component} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                {component}
              </span>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(plan.limits) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-amber-800">{t('studio.limits')}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-900">
            {plan.limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </div>
      )}

      {plan.nextAction && (
        <div className="card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('studio.nextAction')}</p>
          <p className="mt-1 text-sm text-slate-700">{plan.nextAction}</p>
        </div>
      )}

      {plan.aiReview && (
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('studio.aiReview')}</p>
            <Badge tone={plan.aiReview.ok ? 'brand' : 'amber'}>{plan.aiReview.ok ? plan.aiReview.model : t('ai.notConnected')}</Badge>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {plan.aiReview.ok ? plan.aiReview.text : plan.aiReview.error || t('ai.notConnectedBody')}
          </p>
        </div>
      )}

      {onChange && (
        <div className="flex flex-wrap gap-2">
          {['planning', 'building', 'review', 'done'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => onChange(status)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                project.status === status ? 'bg-ink-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t(`studio.status.${status}`)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Studio() {
  const { t } = useI18n()
  const { user } = useAuth()
  const { data: typeData } = useApi('/studio/types')
  const { data: projectData, loading, error, reload } = useApi(user ? '/studio/projects' : null)
  const [projects, setProjects] = useState([])
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState({ title: '', prompt: '', type: 'website', audience: '' })
  const [status, setStatus] = useState({ busy: false, error: '', notice: '' })
  const [aiStatus, setAiStatus] = useState(null)
  useDocumentTitle(t('nav.studio'))

  useEffect(() => {
    if (projectData?.projects) {
      setProjects(projectData.projects)
      setSelected((prev) => prev || projectData.projects[0] || null)
    }
  }, [projectData])

  useEffect(() => {
    api('/ai/status').then(setAiStatus).catch(() => setAiStatus(null))
  }, [])

  const types = typeData?.types || []

  const create = async (event) => {
    event.preventDefault()
    setStatus({ busy: true, error: '', notice: '' })
    try {
      const data = await api('/studio/projects', {
        method: 'POST',
        body: { ...form, requestAiReview: !!aiStatus?.configured }
      })
      setProjects((prev) => [data.project, ...prev])
      setSelected(data.project)
      setForm({ title: '', prompt: '', type: form.type, audience: '' })
      setStatus({ busy: false, error: '', notice: t('studio.created') })
    } catch (err) {
      setStatus({ busy: false, error: t(`error.${err.message}`) || err.message, notice: '' })
    }
  }

  const updateStatus = async (project, next) => {
    try {
      await api(`/studio/projects/${project.id}`, { method: 'PATCH', body: { status: next } })
      const updated = { ...project, status: next }
      setProjects((prev) => prev.map((item) => (item.id === project.id ? updated : item)))
      setSelected(updated)
    } catch (err) {
      setStatus({ busy: false, error: t(`error.${err.message}`) || err.message, notice: '' })
    }
  }

  const remove = async (project) => {
    try {
      await api(`/studio/projects/${project.id}`, { method: 'DELETE' })
      setProjects((prev) => prev.filter((item) => item.id !== project.id))
      setSelected(null)
    } catch (err) {
      setStatus({ busy: false, error: t(`error.${err.message}`) || err.message, notice: '' })
    }
  }

  return (
    <div className="container-page py-10">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">{t('studio.eyebrow')}</p>
      <h1 className="mt-1 text-3xl font-extrabold">{t('studio.title')}</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">{t('studio.lead')}</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <form onSubmit={create} className="card space-y-3 p-5">
            <p className="text-sm font-bold">{t('studio.newProject')}</p>
            {!user && (
              <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <Link to="/login" className="font-semibold text-brand-700 hover:underline">{t('nav.login')}</Link> {t('studio.loginToSave')}
              </p>
            )}
            <Field label={t('studio.projectTitle')}>
              <input
                className="input"
                value={form.title}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                required
                minLength={3}
                placeholder={t('studio.projectTitlePlaceholder')}
              />
            </Field>
            <Field label={t('studio.projectType')}>
              <select className="input" value={form.type} onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))}>
                {types.map((type) => (
                  <option key={type.id} value={type.id}>{type.title}</option>
                ))}
              </select>
            </Field>
            <Field label={t('studio.describe')} hint={t('studio.describeHint')}>
              <textarea
                className="input min-h-[120px]"
                value={form.prompt}
                onChange={(event) => setForm((prev) => ({ ...prev, prompt: event.target.value }))}
                required
                minLength={15}
                placeholder={t('studio.describePlaceholder')}
              />
            </Field>
            <Field label={t('studio.audience')}>
              <input
                className="input"
                value={form.audience}
                onChange={(event) => setForm((prev) => ({ ...prev, audience: event.target.value }))}
                placeholder={t('studio.audiencePlaceholder')}
              />
            </Field>
            <ErrorNote>{status.error}</ErrorNote>
            {status.notice && (
              <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{status.notice}</p>
            )}
            <button type="submit" className="btn-primary w-full" disabled={status.busy || !user}>
              {status.busy && <Spinner className="h-4 w-4" />}
              {t('studio.generate')}
            </button>
            {!aiStatus?.configured && (
              <p className="text-[11px] leading-relaxed text-slate-500">{t('studio.deterministicNote')}</p>
            )}
          </form>

          {user && (
            <div className="card p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('studio.myProjects')}</p>
              {loading ? (
                <div className="py-4"><Loading /></div>
              ) : error ? (
                <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
              ) : projects.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">{t('studio.noProjects')}</p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {projects.map((project) => (
                    <li key={project.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelected(project)}
                        className={`min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left text-xs ${
                          selected?.id === project.id ? 'bg-brand-50 font-semibold text-brand-800' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span className="block truncate">{project.title}</span>
                        <span className="text-[10px] text-slate-400">
                          {t(`studio.status.${project.status}`)} · {formatDate(project.updatedAt)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(project)}
                        aria-label={t('action.delete')}
                        className="rounded p-1 text-slate-300 hover:text-rose-600"
                      >
                        <Icon name="trash" className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div>
          {selected ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-extrabold">{selected.title}</h2>
                  <p className="mt-1 max-w-2xl text-xs text-slate-600">{selected.prompt}</p>
                </div>
                <Badge tone="brand">{t(`studio.status.${selected.status}`)}</Badge>
              </div>
              <ProjectPlan project={selected} t={t} onChange={(next) => updateStatus(selected, next)} />
            </div>
          ) : (
            <div className="card p-8 text-center">
              <Icon name="spark" className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm font-semibold">{t('studio.emptyTitle')}</p>
              <p className="mt-1 text-xs text-slate-600">{t('studio.emptyLead')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
