import { useMemo, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/store.jsx'
import {
  Badge,
  EmptyState,
  ErrorNote,
  Icon,
  Loading,
  SectionHeading,
  formatDate,
  useApi,
  useDocumentTitle
} from '../components/ui.jsx'

const KINDS = [
  { value: 'material', label: 'Course material' },
  { value: 'resource', label: 'Open resource' },
  { value: 'submission', label: 'Assignment document' }
]

function fileSize(bytes) {
  const value = Number(bytes || 0)
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

async function uploadRaw(file, { kind, courseId, title, lessonId }) {
  const params = new URLSearchParams({
    filename: file.name,
    contentType: file.type || 'application/octet-stream',
    kind,
    title: title || file.name
  })
  if (courseId) params.set('courseId', String(courseId))
  if (lessonId) params.set('lessonId', String(lessonId))
  const response = await fetch(`/api/storage/files/upload?${params.toString()}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || `upload_failed_${response.status}`)
  return payload.file
}

export default function Files() {
  useDocumentTitle('Files & assignments')
  const { user } = useAuth()
  const staff = user?.role === 'admin' || user?.role === 'instructor'

  const status = useApi('/storage/status')
  const files = useApi('/storage/files')
  const submissions = useApi('/storage/submissions')
  const dashboard = useApi('/dashboard', { skip: staff })
  const adminCourses = useApi('/admin/courses', { skip: !staff })

  const courses = useMemo(() => {
    if (staff) return (adminCourses.data?.courses || []).map((course) => ({ id: course.id, title: course.title }))
    return (dashboard.data?.learning || []).map((course) => ({ id: course.courseId, title: course.title }))
  }, [staff, adminCourses.data, dashboard.data])

  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState(null)
  const [error, setError] = useState(null)
  const [uploadKind, setUploadKind] = useState('material')
  const [uploadCourse, setUploadCourse] = useState('')
  const [uploadTitle, setUploadTitle] = useState('')
  const [submitCourse, setSubmitCourse] = useState('')
  const [submitTitle, setSubmitTitle] = useState('')
  const [submitNotes, setSubmitNotes] = useState('')
  const [gradeDraft, setGradeDraft] = useState({})

  const refresh = () => {
    files.reload?.(true)
    submissions.reload?.(true)
    status.reload?.(true)
  }

  const handleUpload = async (event) => {
    event.preventDefault()
    const file = event.target.elements.file?.files?.[0]
    if (!file) return setError('Choose a file first.')
    if (uploadKind !== 'resource' && !uploadCourse) return setError('Choose the course this file belongs to.')
    setBusy('upload')
    setError(null)
    setNotice(null)
    try {
      await uploadRaw(file, {
        kind: uploadKind,
        courseId: uploadCourse || null,
        title: uploadTitle || file.name
      })
      event.target.reset()
      setUploadTitle('')
      setNotice(`Saved “${file.name}” to ${status.data?.mode === 'local_only' ? 'local storage' : 'Supabase Storage'}.`)
      refresh()
    } catch (uploadError) {
      setError(uploadError.message)
    } finally {
      setBusy('')
    }
  }

  const handleSubmitAssignment = async (event) => {
    event.preventDefault()
    if (!submitCourse || !submitTitle.trim()) return setError('Choose a course and add a title.')
    setBusy('submit')
    setError(null)
    setNotice(null)
    try {
      const file = event.target.elements.document?.files?.[0]
      let fileId = null
      if (file) {
        const uploaded = await uploadRaw(file, { kind: 'submission', courseId: submitCourse, title: file.name })
        fileId = uploaded.id
      }
      await api('/storage/submissions', {
        method: 'POST',
        body: { courseId: Number(submitCourse), title: submitTitle, notes: submitNotes, fileId }
      })
      event.target.reset()
      setSubmitTitle('')
      setSubmitNotes('')
      setNotice('Assignment submitted. Your instructor can now review it.')
      refresh()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setBusy('')
    }
  }

  const saveGrade = async (id) => {
    const draft = gradeDraft[id] || {}
    setBusy(`grade-${id}`)
    try {
      await api(`/storage/submissions/${id}`, {
        method: 'PATCH',
        body: { status: 'reviewed', score: draft.score ?? '', feedback: draft.feedback ?? '' }
      })
      setNotice('Grade saved.')
      refresh()
    } catch (gradeError) {
      setError(gradeError.message)
    } finally {
      setBusy('')
    }
  }

  const openFile = async (file) => {
    try {
      const result = await api(`/storage/files/${file.id}/url`)
      window.open(result.url, '_blank', 'noopener')
    } catch (openError) {
      setError(openError.message)
    }
  }

  const storage = status.data
  const durable = storage?.durable

  return (
    <div className="space-y-8 pb-16">
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Permanent storage</p>
            <h1 className="mt-2 font-display text-3xl text-ink-900">Files &amp; assignments</h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-500">
              Course materials, educational resources and your submitted documents are stored in the academy&apos;s
              permanent storage, so you can close the app and continue exactly where you stopped.
            </p>
          </div>
          {storage ? (
            <Badge tone={durable ? 'green' : 'amber'}>
              {durable ? 'Permanent storage connected' : 'Local storage only'}
            </Badge>
          ) : null}
        </div>

        {error ? (
          <div className="mt-4">
            <ErrorNote>{error}</ErrorNote>
          </div>
        ) : null}
        {notice ? (
          <div className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</div>
        ) : null}

        {storage && !durable && staff ? (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <h2 className="font-display text-lg text-ink-900">Connect Supabase to make data permanent</h2>
            <p className="mt-1 text-sm text-ink-600">
              Accounts, progress, results and files are currently saved on this server only. Add the two values below and
              redeploy — everything else is already wired.
            </p>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-700">
              {(storage.instructions || []).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            {storage.missing?.length ? (
              <p className="mt-3 text-xs font-semibold text-ink-600">Missing: {storage.missing.join(', ')}</p>
            ) : null}
          </div>
        ) : null}
      </section>

      {staff ? (
        <section className="card">
          <SectionHeading eyebrow="Administration" title="Storage health">
            {storage ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-outline !py-2 text-xs"
                  disabled={busy === 'flush'}
                  onClick={async () => {
                    setBusy('flush')
                    try {
                      await api('/storage/flush', { method: 'POST', body: {} })
                      setNotice('Saved to permanent storage.')
                      refresh()
                    } catch (flushError) {
                      setError(flushError.message)
                    } finally {
                      setBusy('')
                    }
                  }}
                >
                  {busy === 'flush' ? 'Saving…' : 'Save now'}
                </button>
                <button
                  type="button"
                  className="btn-outline !py-2 text-xs"
                  disabled={busy === 'backup' || !storage.configured}
                  onClick={async () => {
                    setBusy('backup')
                    try {
                      await api('/storage/backup', { method: 'POST', body: {} })
                      setNotice('Backup created.')
                      refresh()
                    } catch (backupError) {
                      setError(backupError.message)
                    } finally {
                      setBusy('')
                    }
                  }}
                >
                  {busy === 'backup' ? 'Backing up…' : 'Create backup'}
                </button>
              </div>
            ) : null}
          </SectionHeading>
          {status.loading && !storage ? (
            <Loading label="Reading storage status…" />
          ) : storage ? (
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Mode</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-800">{storage.mode.replaceAll('_', ' ')}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Last saved</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-800">
                  {storage.lastFlushAt ? new Date(storage.lastFlushAt).toLocaleString() : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Pending writes</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-800">{storage.queue}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Backups retained</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-800">
                  {storage.snapshot.backups} / {storage.retention}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Relational mirror</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-800">
                  {storage.mirror.configured ? storage.mirror.status : 'not configured'}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Tables protected</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-800">{storage.tables.length}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Restored on boot</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-800">{storage.hydrated?.source || 'local file'}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Max upload</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-800">{fileSize(storage.maxUploadBytes)}</dd>
              </div>
            </dl>
          ) : (
            <ErrorNote onRetry={status.reload}>Storage status unavailable.</ErrorNote>
          )}
        </section>
      ) : null}

      <section className="card">
        <SectionHeading eyebrow="Library" title="Course materials & resources">
          {files.data ? <Badge tone="brand">{files.data.files.length} files</Badge> : null}
        </SectionHeading>

        {staff ? (
          <form className="mt-4 grid gap-3 rounded-2xl border border-ivory-300 bg-white/70 p-4 sm:grid-cols-2" onSubmit={handleUpload}>
            <label className="text-sm">
              <span className="font-semibold text-ink-700">File (PDF, image, video, document)</span>
              <input name="file" type="file" className="input mt-1" accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mov,.txt,.md,.csv,.doc,.docx,.pptx,.xlsx,.zip" />
            </label>
            <label className="text-sm">
              <span className="font-semibold text-ink-700">Type</span>
              <select className="input mt-1" value={uploadKind} onChange={(event) => setUploadKind(event.target.value)}>
                {KINDS.map((kind) => (
                  <option key={kind.value} value={kind.value}>
                    {kind.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="font-semibold text-ink-700">Course</span>
              <select className="input mt-1" value={uploadCourse} onChange={(event) => setUploadCourse(event.target.value)}>
                <option value="">— none / all students —</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="font-semibold text-ink-700">Title (optional)</span>
              <input className="input mt-1" value={uploadTitle} onChange={(event) => setUploadTitle(event.target.value)} placeholder="e.g. Week 3 lab handout" />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary" disabled={busy === 'upload'}>
                <Icon name="upload" className="h-4 w-4" />
                {busy === 'upload' ? 'Uploading…' : 'Upload to storage'}
              </button>
            </div>
          </form>
        ) : null}

        <div className="mt-5">
          {files.loading && !files.data ? (
            <Loading label="Loading materials…" />
          ) : files.data?.files?.length ? (
            <ul className="divide-y divide-ivory-200">
              {files.data.files.map((file) => (
                <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink-800">{file.title}</p>
                    <p className="text-xs text-ink-500">
                      {file.kind} · {fileSize(file.size)} · {formatDate(file.createdAt)} · {file.storage}
                    </p>
                  </div>
                  <button type="button" className="btn-outline !py-1.5 text-xs" onClick={() => openFile(file)}>
                    <Icon name="download" className="h-4 w-4" /> Open
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="book" title="No materials yet">
              {staff
                ? 'Upload a PDF, image or video above and it will appear for enrolled students.'
                : 'Materials for your enrolled courses will appear here.'}
            </EmptyState>
          )}
        </div>
      </section>

      <section className="card">
        <SectionHeading eyebrow="Assessment" title={staff ? 'Submitted assignments' : 'My assignments'}>
          {submissions.data ? <Badge tone="brand">{submissions.data.submissions.length}</Badge> : null}
        </SectionHeading>

        {!staff ? (
          <form className="mt-4 grid gap-3 rounded-2xl border border-ivory-300 bg-white/70 p-4 sm:grid-cols-2" onSubmit={handleSubmitAssignment}>
            <label className="text-sm">
              <span className="font-semibold text-ink-700">Course</span>
              <select className="input mt-1" value={submitCourse} onChange={(event) => setSubmitCourse(event.target.value)}>
                <option value="">Choose a course…</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="font-semibold text-ink-700">Title</span>
              <input className="input mt-1" value={submitTitle} onChange={(event) => setSubmitTitle(event.target.value)} placeholder="e.g. Lab 2 — password audit" />
            </label>
            <label className="text-sm sm:col-span-2">
              <span className="font-semibold text-ink-700">Notes for your instructor</span>
              <textarea className="input mt-1" rows={3} value={submitNotes} onChange={(event) => setSubmitNotes(event.target.value)} />
            </label>
            <label className="text-sm sm:col-span-2">
              <span className="font-semibold text-ink-700">Document (optional)</span>
              <input name="document" type="file" className="input mt-1" accept=".pdf,.doc,.docx,.txt,.md,.zip,.png,.jpg,.jpeg" />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary" disabled={busy === 'submit'}>
                <Icon name="upload" className="h-4 w-4" />
                {busy === 'submit' ? 'Submitting…' : 'Submit assignment'}
              </button>
            </div>
          </form>
        ) : null}

        <div className="mt-5">
          {submissions.loading && !submissions.data ? (
            <Loading label="Loading submissions…" />
          ) : submissions.data?.submissions?.length ? (
            <ul className="space-y-3">
              {submissions.data.submissions.map((submission) => (
                <li key={submission.id} className="rounded-2xl border border-ivory-300 bg-white/70 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink-800">{submission.title}</p>
                      <p className="text-xs text-ink-500">
                        {submission.studentName || 'Student'} · {formatDate(submission.createdAt)} · {submission.status}
                        {submission.score !== null && submission.score !== undefined ? ` · score ${submission.score}` : ''}
                      </p>
                    </div>
                    {submission.fileId ? (
                      <button type="button" className="btn-outline !py-1.5 text-xs" onClick={() => openFile({ id: submission.fileId })}>
                        <Icon name="download" className="h-4 w-4" /> Document
                      </button>
                    ) : null}
                  </div>
                  {submission.notes ? <p className="mt-2 text-sm text-ink-600">{submission.notes}</p> : null}
                  {submission.feedback ? <p className="mt-2 text-sm text-ink-700"><strong>Feedback:</strong> {submission.feedback}</p> : null}
                  {staff ? (
                    <div className="mt-3 flex flex-wrap items-end gap-2">
                      <label className="text-xs">
                        <span className="block font-semibold text-ink-600">Score</span>
                        <input
                          className="input mt-1 w-24"
                          inputMode="numeric"
                          value={gradeDraft[submission.id]?.score ?? submission.score ?? ''}
                          onChange={(event) =>
                            setGradeDraft((draft) => ({ ...draft, [submission.id]: { ...draft[submission.id], score: event.target.value } }))
                          }
                        />
                      </label>
                      <label className="flex-1 text-xs">
                        <span className="block font-semibold text-ink-600">Feedback</span>
                        <input
                          className="input mt-1"
                          value={gradeDraft[submission.id]?.feedback ?? submission.feedback ?? ''}
                          onChange={(event) =>
                            setGradeDraft((draft) => ({ ...draft, [submission.id]: { ...draft[submission.id], feedback: event.target.value } }))
                          }
                        />
                      </label>
                      <button type="button" className="btn-outline !py-2 text-xs" disabled={busy === `grade-${submission.id}`} onClick={() => saveGrade(submission.id)}>
                        {busy === `grade-${submission.id}` ? 'Saving…' : 'Save grade'}
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="check" title="No assignments yet">
              {staff ? 'Student submissions will appear here for review.' : 'Submit your first assignment above.'}
            </EmptyState>
          )}
        </div>
      </section>
    </div>
  )
}
