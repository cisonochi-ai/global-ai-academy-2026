const base = 'http://127.0.0.1:3000'
let cookie = ''
async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', cookie },
    body: body ? JSON.stringify(body) : undefined
  })
  const set = res.headers.getSetCookie?.() || []
  for (const c of set) cookie = c.split(';')[0]
  let json = null
  try { json = await res.json() } catch { json = null }
  return { status: res.status, json }
}
const keys = (o) => (o && typeof o === 'object' ? Object.keys(o) : typeof o)
const show = (label, r, fn) => {
  const out = r.status !== 200 ? r : fn ? fn(r.json) : r.json
  console.log(label, '=>', JSON.stringify(out).slice(0, 900))
}

const labs = await call('GET', '/api/labs')
show('labs', labs, (j) => ({ keys: keys(j), lab0: j.labs?.[0], lab1keys: keys(j.labs?.[1]) }))
for (const p of ['/api/labs/phishing', '/api/labs/incident', '/api/labs/troubleshoot', '/api/labs/sql', '/api/labs/debug', '/api/labs/web/starters']) {
  const r = await call('GET', p)
  show(p, r, (j) => ({ keys: keys(j), sample: JSON.stringify(j).slice(0, 400) }))
}
show('password-audit', await call('POST', '/api/labs/password-audit', { password: 'Summer2024' }), (j) => j)
show('subnet', await call('POST', '/api/labs/subnet', { cidr: '192.168.10.0/26' }), (j) => ({ keys: keys(j), sample: JSON.stringify(j).slice(0, 300) }))
show('prompt', await call('POST', '/api/labs/prompt/analyse', { prompt: 'Write a poem about the sea' }), (j) => ({ keys: keys(j), sample: JSON.stringify(j).slice(0, 300) }))
show('types', await call('GET', '/api/studio/types'), (j) => ({ keys: keys(j), sample: JSON.stringify(j).slice(0, 300) }))
show('settings', await call('GET', '/api/public/settings'), (j) => ({ keys: keys(j), ai: j.ai }))
show('courses', await call('GET', '/api/public/courses?limit=2'), (j) => ({ keys: keys(j), courseKeys: keys(j.courses?.[0]), progress: j.courses?.[0]?.progress }))
show('departments', await call('GET', '/api/public/departments'), (j) => ({ keys: keys(j), d0: j.departments?.[0] }))

const email = `probe${Date.now()}@example.com`
const reg = await call('POST', '/api/auth/register', { fullName: 'Probe Student', email, password: 'ProbePass123!', country: 'Italy', language: 'it' })
show('register', reg, (j) => ({ keys: keys(j), user: j.user }))
const course = await call('GET', '/api/public/courses/web-development-bootcamp')
show('course', course, (j) => ({ keys: keys(j), courseKeys: keys(j.course), lessons: j.lessons?.length, exam: j.exam }))
const enroll = await call('POST', '/api/courses/web-development-bootcamp/enroll')
show('enroll', enroll)
if (course.json?.lessons?.[0]) {
  show('lesson', await call('GET', `/api/public/lessons/${course.json.lessons[0].id}`), (j) => ({ keys: keys(j), lessonKeys: keys(j.lesson) }))
  show('complete', await call('POST', `/api/lessons/${course.json.lessons[0].id}/complete`, { completed: true }), (j) => ({ keys: keys(j), progress: j.progress }))
}
show('dashboard', await call('GET', '/api/dashboard'), (j) => ({ keys: keys(j), stats: j.stats, learning0: j.learning?.[0] }))
show('ai status', await call('GET', '/api/ai/status'))
show('exam', await call('GET', '/api/courses/web-development-bootcamp/exam'), (j) => ({ keys: keys(j), unlocked: j.unlocked, q0: j.questions?.[0] }))

cookie = ''
show('admin login', await call('POST', '/api/auth/login', { email: 'admin@globaldigitalschool.academy', password: 'GDS-Academy-2026!' }), (j) => j.user)
for (const p of ['/api/admin/overview', '/api/admin/students?limit=1', '/api/admin/courses?limit=1', '/api/admin/settings', '/api/admin/ai', '/api/admin/certificates', '/api/admin/announcements', '/api/admin/instructors']) {
  const r = await call('GET', p)
  show(p, r, (j) => ({ keys: keys(j), sample: JSON.stringify(j).slice(0, 600) }))
}
show('instructor overview', await call('GET', '/api/instructor/overview'), (j) => ({ keys: keys(j), sample: JSON.stringify(j).slice(0, 400) }))
