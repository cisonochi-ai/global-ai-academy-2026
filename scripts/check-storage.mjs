/**
 * Durable-storage regression check.
 *
 * Runs the real server against a throwaway data directory and asserts the
 * persistence behaviour the academy depends on:
 *
 *   • storage status is private (401 without a session)
 *   • course materials upload, are listed, and are served with the right type
 *   • a student's assignment document is invisible to another student
 *   • a student cannot delete staff material
 *   • an explicit flush records a snapshot
 *   • everything survives a full server restart (close the app, come back later)
 *
 * Usage: node scripts/check-storage.mjs
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const PORT = Number(process.env.CHECK_PORT || 4123)
const BASE = `http://127.0.0.1:${PORT}`
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'academy-storage-'))
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@globaldigitalschool.academy'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'GDS-Academy-2026!'

let passed = 0
let failed = 0
const failures = []

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1
    console.log(`  ✓ ${name}`)
  } else {
    failed += 1
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

function startServer() {
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(PORT),
      HOST: '127.0.0.1',
      DATA_DIR,
      NODE_ENV: 'test',
      ADMIN_EMAIL,
      ADMIN_PASSWORD,
      SUPABASE_URL: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      SUPABASE_DB_URL: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  child.stdout.on('data', () => {})
  child.stderr.on('data', (chunk) => {
    const text = String(chunk)
    if (!/DeprecationWarning|ExperimentalWarning/.test(text)) process.stderr.write(text)
  })
  return child
}

async function waitForServer(timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE}/api/auth/me`)
      if (response.status < 500) return true
    } catch {
      /* not listening yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error('server_did_not_start')
}

function cookieFrom(response) {
  const raw = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie')].filter(Boolean)
  return raw.map((entry) => String(entry).split(';')[0]).join('; ')
}

async function call(pathname, { method = 'GET', body, cookie, headers = {}, raw = null } = {}) {
  const init = { method, headers: { ...headers }, redirect: 'manual' }
  if (cookie) init.headers.Cookie = cookie
  if (raw) {
    init.body = raw
  } else if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  const response = await fetch(`${BASE}${pathname}`, init)
  const contentType = response.headers.get('content-type') || ''
  let payload = null
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null)
  } else {
    payload = Buffer.from(await response.arrayBuffer())
  }
  return { status: response.status, body: payload, cookie: cookieFrom(response), contentType }
}

async function login(email, password) {
  const response = await call('/api/auth/login', { method: 'POST', body: { email, password } })
  return { ...response, cookie: response.cookie }
}

async function register(fullName, email, password) {
  const response = await call('/api/auth/register', {
    method: 'POST',
    body: { fullName, email, password, country: 'Italy', language: 'en' }
  })
  return response
}

function pdfBuffer(label) {
  return Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%% ${label}\n%%EOF\n`)
}

async function upload(cookie, { name, kind, courseId, title, contentType = 'application/pdf' }) {
  const query = new URLSearchParams({ filename: name, contentType, kind, title: title || name })
  if (courseId) query.set('courseId', String(courseId))
  return call(`/api/storage/files/upload?${query.toString()}`, {
    method: 'POST',
    cookie,
    headers: { 'Content-Type': contentType },
    raw: pdfBuffer(name)
  })
}

const stamp = Date.now()
const studentAEmail = `storage.check.a.${stamp}@example.com`
const studentBEmail = `storage.check.b.${stamp}@example.com`
const studentPassword = 'StudentPass123!'

let server = startServer()

try {
  await waitForServer()
  console.log('storage checks (no Supabase credentials → local durable mode)')

  // --- access control -------------------------------------------------------
  const anonStatus = await call('/api/storage/status')
  check('storage status requires a session', anonStatus.status === 401, `got ${anonStatus.status}`)

  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD)
  check('administrator can sign in', admin.status === 200, `got ${admin.status}`)

  const status = await call('/api/storage/status', { cookie: admin.cookie })
  const statusBody = status.body || {}
  check('status reports honest local-only mode without credentials', statusBody.durable === false && statusBody.mode === 'local_only', JSON.stringify({ durable: statusBody.durable, mode: statusBody.mode }))
  check('status explains exactly what to configure', Array.isArray(statusBody.instructions) && statusBody.instructions.length > 0)
  check('status lists protected tables', Array.isArray(statusBody.tables) && statusBody.tables.length > 0, `${(statusBody.tables || []).length} tables`)

  // --- course materials -----------------------------------------------------
  const courses = await call('/api/public/courses')
  const courseId = courses.body?.courses?.[0]?.id
  check('academy has a course to attach material to', Boolean(courseId))

  const material = await upload(admin.cookie, { name: 'week-3-handout.pdf', kind: 'material', courseId, title: 'Week 3 handout' })
  const materialFile = material.body?.file
  check('staff can upload a course material PDF', Boolean(materialFile?.id), JSON.stringify(material.body))
  check('upload is stored in the configured backend', materialFile?.storage === 'local', materialFile?.storage)

  const list = await call('/api/storage/files', { cookie: admin.cookie })
  check('material appears in the library listing', (list.body?.files || []).some((file) => file.id === materialFile?.id))

  const url = await call(`/api/storage/files/${materialFile?.id}/url`, { cookie: admin.cookie })
  check('file URL is issued for authorised users', typeof url.body?.url === 'string' && url.body.url.length > 0)
  const content = await fetch(`${BASE}${url.body.url}`, { headers: { Cookie: admin.cookie } })
  check('file content is served with the stored content type', content.status === 200 && (content.headers.get('content-type') || '').includes('pdf'), `status ${content.status}`)

  // --- student privacy ------------------------------------------------------
  const studentA = await register('Storage Check A', studentAEmail, studentPassword)
  const studentB = await register('Storage Check B', studentBEmail, studentPassword)
  check('two students can register', studentA.status < 400 && studentB.status < 400, `${studentA.status}/${studentB.status}`)
  const aCookie = studentA.cookie || (await login(studentAEmail, studentPassword)).cookie
  const bCookie = studentB.cookie || (await login(studentBEmail, studentPassword)).cookie

  const courseSlug = courses.body?.courses?.[0]?.slug
  const enrol = await call(`/api/courses/${courseSlug}/enroll`, { method: 'POST', cookie: aCookie, body: {} })
  check('student can enrol in the course', enrol.status < 400, `got ${enrol.status}`)

  const studentLibrary = await call('/api/storage/files', { cookie: aCookie })
  check('students see published course materials', (studentLibrary.body?.files || []).some((file) => file.id === materialFile?.id))

  const submissionUpload = await upload(aCookie, { name: 'lab-2.pdf', kind: 'submission', courseId, title: 'Lab 2 — password audit' })
  const submissionFile = submissionUpload.body?.file
  check('student can upload an assignment document', Boolean(submissionFile?.id), JSON.stringify(submissionUpload.body))

  const created = await call('/api/storage/submissions', {
    method: 'POST',
    cookie: aCookie,
    body: { courseId, title: 'Lab 2 — password audit', notes: 'Checked all shared accounts.', fileId: submissionFile?.id }
  })
  check('assignment submission is recorded', created.status < 400 && Boolean(created.body?.submission?.id), `status ${created.status}`)

  const bSubmissions = await call('/api/storage/submissions', { cookie: bCookie })
  check("another student cannot see a classmate's submission", !(bSubmissions.body?.submissions || []).some((row) => row.id === created.body?.submission?.id))

  const bFileUrl = await call(`/api/storage/files/${submissionFile?.id}/url`, { cookie: bCookie })
  check("another student cannot open a classmate's document", bFileUrl.status === 403, `got ${bFileUrl.status}`)

  const aSubmissions = await call('/api/storage/submissions', { cookie: aCookie })
  check('the owner still sees their own submission', (aSubmissions.body?.submissions || []).some((row) => row.id === created.body?.submission?.id))

  const studentDelete = await call(`/api/storage/files/${materialFile?.id}`, { method: 'DELETE', cookie: aCookie })
  check('students cannot delete academy material', studentDelete.status === 403, `got ${studentDelete.status}`)

  const studentGrade = await call(`/api/storage/submissions/${created.body?.submission?.id}`, {
    method: 'PATCH',
    cookie: aCookie,
    body: { status: 'reviewed', score: 99, feedback: 'self' }
  })
  check('students cannot grade their own assignment', studentGrade.status === 403, `got ${studentGrade.status}`)

  const graded = await call(`/api/storage/submissions/${created.body?.submission?.id}`, {
    method: 'PATCH',
    cookie: admin.cookie,
    body: { status: 'reviewed', score: 88, feedback: 'Accurate audit, tighten the report structure.' }
  })
  check('staff can grade a submission', graded.status < 400 && graded.body?.submission?.status === 'reviewed', `status ${graded.status}`)

  // --- automatic saving -----------------------------------------------------
  const flush = await call('/api/storage/flush', { method: 'POST', cookie: admin.cookie, body: {} })
  check('explicit save succeeds', flush.status < 400 && flush.body?.ok !== false, JSON.stringify(flush.body))
  const afterFlush = await call('/api/storage/status', { cookie: admin.cookie })
  check('status records when data was last saved', Boolean(afterFlush.body?.lastFlushAt), String(afterFlush.body?.lastFlushAt))

  // --- restart: close the app, come back later ------------------------------
  server.kill('SIGTERM')
  await new Promise((resolve) => server.once('exit', resolve))
  server = startServer()
  await waitForServer()

  const relogin = await login(studentAEmail, studentPassword)
  check('student account survives a restart', relogin.status === 200, `got ${relogin.status}`)
  const resumed = await call('/api/storage/submissions', { cookie: relogin.cookie })
  check('submitted assignment survives a restart', (resumed.body?.submissions || []).some((row) => row.id === created.body?.submission?.id))
  const resumedFile = await call(`/api/storage/files/${submissionFile?.id}/url`, { cookie: relogin.cookie })
  check('uploaded document is still retrievable after a restart', resumedFile.status === 200 && Boolean(resumedFile.body?.url), `got ${resumedFile.status}`)

  const dashboard = await call('/api/dashboard', { cookie: relogin.cookie })
  check('student can continue from where they stopped', dashboard.status === 200 && Array.isArray(dashboard.body?.learning))
} catch (error) {
  failed += 1
  failures.push(`unexpected error — ${error.message}`)
  console.error(error)
} finally {
  server.kill('SIGTERM')
  await new Promise((resolve) => setTimeout(resolve, 400))
  fs.rmSync(DATA_DIR, { recursive: true, force: true })
}

console.log(`\n${passed} passed, ${failed} failed`)
if (failed) {
  console.log('failures:')
  for (const failure of failures) console.log(` - ${failure}`)
  process.exit(1)
}
