/**
 * Robot teacher end-to-end check.
 *
 * Boots against a running academy instance, registers a throwaway student and
 * asserts the robot's real behaviour: course grounding, a structured
 * demonstration with actual steps, a practice task and answer grading.
 *
 *   node scripts/check-robot.mjs http://127.0.0.1:4111
 */
const base = (process.argv[2] || 'http://127.0.0.1:4111').replace(/\/$/, '')
let cookie = ''
const failures = []
const passed = []

function ok(name, condition, detail = '') {
  if (condition) {
    passed.push(name)
    console.log(`  ✓ ${name}`)
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

async function req(path, { method = 'GET', body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  if (raw.length) cookie = raw.map((entry) => entry.split(';')[0]).join('; ')
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    /* non-JSON response */
  }
  return { status: res.status, json, text }
}

const email = `robot-check-${Date.now()}@example.com`

console.log(`\nRobot teacher check → ${base}\n`)

const register = await req('/api/auth/register', {
  method: 'POST',
  body: { fullName: 'Robot Check Student', email, password: 'Academy#2026', country: 'IT', language: 'en' }
})
ok('student registration', register.status === 201 || register.status === 200, `status ${register.status} ${register.text.slice(0, 160)}`)

let courses = (await req('/api/courses')).json
if (!courses || !(courses.courses || courses).length) courses = (await req('/api/public/courses')).json
const list = (courses?.courses || courses || []).filter((item) => item && item.slug)
ok('course catalogue reachable', list.length > 0, `${list.length} courses`)

const course =
  list.find((item) => /math|calculus|algebra|numeracy/i.test(`${item.title} ${item.slug}`)) ||
  list.find((item) => /catering|culinary|food/i.test(`${item.title} ${item.slug}`)) ||
  list[0]
console.log(`  · course under test: ${course?.title} (${course?.slug})\n`)

const context = await req(`/api/robot/context?courseSlug=${encodeURIComponent(course.slug)}`)
ok('robot context for the course', context.status === 200 && !!context.json?.subject, `status ${context.status}`)
ok('robot knows the AI provider state honestly', typeof context.json?.ai?.configured === 'boolean')

const ask = await req('/api/robot/ask', {
  method: 'POST',
  body: {
    courseSlug: course.slug,
    message: 'Show me how to solve 12 x 7 step by step and explain each calculation.',
    mode: 'demonstrate',
    level: 'beginner',
    language: 'en'
  }
})
const answer = ask.json || {}
ok('robot answers a course question', ask.status === 200 && typeof answer.reply === 'string' && answer.reply.length > 40, `status ${ask.status}`)
ok('answer is grounded (source reported)', answer.source === 'ai' || answer.source === 'curriculum', `source ${answer.source}`)
ok('demonstration returned with real steps', !!answer.demo && Array.isArray(answer.demo.steps) && answer.demo.steps.length >= 2, `steps ${answer.demo?.steps?.length}`)
ok(
  'demonstration steps carry instructions',
  !!answer.demo?.steps?.every((step) => step && typeof step.title === 'string' && step.title.length > 0)
)
const worked = answer.demo?.steps?.some((step) => /=\s*\d/.test(`${step.expression || ''} ${step.detail || ''}`))
ok('worked numbers appear in the demonstration', worked, 'no numeric working found')
ok('session is persisted for continuity', typeof answer.sessionId === 'number', `sessionId ${answer.sessionId}`)

const practice = await req('/api/robot/ask', {
  method: 'POST',
  body: {
    courseSlug: course.slug,
    message: 'Practise with me — give me one exercise.',
    mode: 'practice',
    level: 'beginner',
    language: 'en',
    sessionId: answer.sessionId
  }
})
const task = practice.json?.demo?.practice
ok('practice task offered', practice.status === 200 && !!task?.question, `status ${practice.status}`)

const graded = await req('/api/robot/check', {
  method: 'POST',
  body: {
    courseSlug: course.slug,
    question: task?.question || 'What is 12 x 7?',
    answer: '84',
    language: 'en'
  }
})
ok('answer checked with a score', graded.status === 200 && typeof graded.json?.score === 'number', `status ${graded.status} score ${graded.json?.score}`)
ok('feedback explains the correction', typeof graded.json?.reply === 'string' && graded.json.reply.length > 40)

const guard = await req('/api/robot/ask', { method: 'POST', body: { courseSlug: course.slug, message: '' } })
ok('empty question is rejected, not faked', guard.status >= 400 && guard.status < 500, `status ${guard.status}`)

console.log(`\n${passed.length} passed, ${failures.length} failed`)
if (failures.length) {
  console.log(failures.map((item) => ` - ${item}`).join('\n'))
  process.exit(1)
}
