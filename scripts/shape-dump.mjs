const base = 'http://127.0.0.1:3000'
let cookie = ''
async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', cookie },
    body: body ? JSON.stringify(body) : undefined
  })
  for (const c of res.headers.getSetCookie?.() || []) cookie = c.split(';')[0]
  const text = await res.text()
  let json
  try { json = JSON.parse(text) } catch { json = text }
  return { status: res.status, json }
}
const shape = (value, depth = 0) => {
  if (Array.isArray(value)) return value.length ? [shape(value[0], depth + 1)] : []
  if (value && typeof value === 'object' && depth < 3) {
    const out = {}
    for (const [k, v] of Object.entries(value)) out[k] = shape(v, depth + 1)
    return out
  }
  return typeof value
}

const pub = await call('GET', '/api/public/departments')
console.log('departments', JSON.stringify(shape(pub.json)))
const login = await call('POST', '/api/auth/login', {
  email: 'admin@globaldigitalschool.academy',
  password: 'GDS-Academy-2026!'
})
console.log('login', login.status, JSON.stringify(shape(login.json)))
for (const path of [
  '/api/admin/overview',
  '/api/admin/users',
  '/api/admin/courses',
  '/api/admin/certificates',
  '/api/admin/settings',
  '/api/admin/usage',
  '/api/instructor/courses',
  '/api/labs/history',
  '/api/studio/projects'
]) {
  const r = await call('GET', path)
  console.log(path, r.status, JSON.stringify(shape(r.json)).slice(0, 1400))
}
