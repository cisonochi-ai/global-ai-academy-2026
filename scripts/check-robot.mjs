/**
 * Robot teacher end-to-end check.
 *
 * Boots a throwaway academy instance (temp DATA_DIR), registers a student and
 * asserts the robot's real behaviour over HTTP: course grounding, a structured
 * demonstration with actual worked steps, a practice task, and answer grading.
 *
 *   node scripts/check-robot.mjs              # boots its own server
 *   node scripts/check-robot.mjs http://host  # uses a running instance
 */
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const failures = []
const passed = []
let cookie = ''
let server = null
let base = process.argv[2] || ''

function ok(name, condition, detail = '') {
  if (condition) {
    passed.push(name)
    console.log(`  \u2713 ${name}`)
  } else {
    failures.push(`${name}${detail ? ` \u2014 ${detail}` : ''}`)
    console.log(`  \u2717 ${name}${detail ? ` \u2014 ${detail}` : ''}`)
  }
}

async function req(pathname, { method = 'GET', body } = {}) {
  const res = await fetch(base + pathname, {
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

async function boot() {
  const port = 4111
  const dir = mkdtempSync(path.join(tmpdir(), 'robot-check-'))
  base = `http://127.0.0.1:${port}`
  server = spawn(process.execPath, ['server/index.js'], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, NODE_ENV: 'test', ADMIN_PASSWORD: 'CheckAdmin#2026' },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  let log = ''
  server.stdout.on('data', (chunk) => {
    log += chunk
  })
  server.stderr.on('data', (chunk) => {
    log += chunk
  })
  const deadline = Date.now() + 90_000
  while (Date.now() < deadline) {
    try {
      // Any HTTP response means the listener is up; API routes may be
      // auth-protected, so the root document is the readiness signal.
      const res = await fetch(`${base}/`)
      if (res.status > 0 && res.status < 500) return log
    } catch {
      /* server still starting or seeding */
    }
    if (server.exitCode !== null) throw new Error(`server exited early:\n${log}`)
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`server did not become ready:\n${log.slice(-1500)}`)
}

function shutdown() {
  if (server && server.exitCode === null) server.kill('SIGKILL')
}

try {
  if (!base) {
    console.log('\nBooting a throwaway academy instance\u2026')
    await boot()
  }
  base = base.replace(/\/$/, '')
  console.log(`\nRobot teacher check \u2192 ${base}\n`)

  const email = `robot-check-${Date.now()}@example.com`
  const register = await req('/api/auth/register', {
    method: 'POST',
    body: { fullName: 'Robot Check Student', email, password: 'Academy#2026', country: 'IT', language: 'en' }
  })
  ok(
    'student registration',
    register.status === 201 || register.status === 200,
    `status ${register.status} ${register.text.slice(0, 140)}`
  )

  let catalogue = (await req('/api/courses')).json
  if (!catalogue || !((catalogue.courses || catalogue) || []).length) {
    catalogue = (await req('/api/public/courses')).json
  }
  const list = (catalogue?.courses || catalogue || []).filter((item) => item && item.slug)
  ok('course catalogue reachable', list.length > 0, `${list.length} courses`)

  const course =
    list.find((item) => /catering|culinary|food/i.test(`${item.title} ${item.slug}`)) ||
    list.find((item) => /python|javascript|programming/i.test(`${item.title} ${item.slug}`)) ||
    list[0]
  console.log(`  \u00b7 course under test: ${course?.title} (${course?.slug})`)

  const detail = await req(`/api/courses/${encodeURIComponent(course.slug)}`)
  const lessons = detail.json?.lessons || []
  const lessonId = lessons[0]?.id
  console.log(`  \u00b7 lesson under test: ${lessons[0]?.title || 'none'}\n`)

  const context = await req(
    `/api/robot/context?courseSlug=${encodeURIComponent(course.slug)}${lessonId ? `&lessonId=${lessonId}` : ''}`
  )
  ok('robot context for the course', context.status === 200 && !!context.json?.subject, `status ${context.status}`)
  ok('robot reports AI provider state honestly', typeof context.json?.ai?.configured === 'boolean')

  const ask = await req('/api/robot/ask', {
    method: 'POST',
    body: {
      courseSlug: course.slug,
      lessonId,
      message: 'Show me how to solve 12 x 7 step by step and explain every calculation.',
      mode: 'demonstrate',
      level: 'beginner',
      language: 'en'
    }
  })
  const answer = ask.json || {}
  ok(
    'robot answers a course question',
    ask.status === 200 && typeof answer.reply === 'string' && answer.reply.length > 40,
    `status ${ask.status}`
  )
  ok('answer reports its source', answer.source === 'ai' || answer.source === 'curriculum', `source ${answer.source}`)
  ok(
    'demonstration returned with real steps',
    !!answer.demo && Array.isArray(answer.demo.steps) && answer.demo.steps.length >= 2,
    `steps ${answer.demo?.steps?.length}`
  )
  ok(
    'every demonstration step carries an instruction',
    !!answer.demo?.steps?.every((step) => step && typeof step.title === 'string' && step.title.length > 0)
  )
  ok(
    'worked maths shows every calculation',
    answer.demo?.type === 'math' && answer.demo.steps.some((step) => /=\s*84/.test(`${step.expression || ''}`)),
    `type ${answer.demo?.type}`
  )
  ok('session persisted for continuity', typeof answer.sessionId === 'number', `sessionId ${answer.sessionId}`)

  const precedence = await req('/api/robot/ask', {
    method: 'POST',
    body: {
      courseSlug: course.slug,
      lessonId,
      message: 'Work out 3 + 4 x 2 and show the order of operations.',
      mode: 'demonstrate',
      level: 'beginner',
      language: 'en'
    }
  })
  ok(
    'order of operations respected in the demonstration',
    precedence.json?.demo?.steps?.some((step) => /=\s*11/.test(`${step.expression || ''}`)),
    `steps ${JSON.stringify(precedence.json?.demo?.steps?.map((s) => s.expression))}`
  )

  const practice = await req('/api/robot/ask', {
    method: 'POST',
    body: {
      courseSlug: course.slug,
      lessonId,
      message: 'Practise with me \u2014 give me one exercise.',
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
      lessonId,
      question: task?.question || 'What is 12 x 7?',
      answer: '84',
      language: 'en'
    }
  })
  ok(
    'answer checked with a score',
    graded.status === 200 && typeof graded.json?.score === 'number',
    `status ${graded.status} score ${graded.json?.score}`
  )
  ok(
    'feedback explains the correction',
    typeof graded.json?.reply === 'string' && graded.json.reply.length > 40,
    `reply length ${graded.json?.reply?.length}`
  )

  const guard = await req('/api/robot/ask', { method: 'POST', body: { courseSlug: course.slug, message: '   ' } })
  ok('empty question rejected, not faked', guard.status >= 400 && guard.status < 500, `status ${guard.status}`)

  // Robot endpoints must never answer an unauthenticated caller.
  const signedIn = cookie
  cookie = ''
  const anon = await req('/api/robot/ask', {
    method: 'POST',
    body: { courseSlug: course.slug, message: 'Explain this lesson.' }
  })
  cookie = signedIn
  ok('robot refuses anonymous requests', anon.status === 401 || anon.status === 403, `status ${anon.status}`)

  console.log(`\n${passed.length} passed, ${failures.length} failed`)
  if (failures.length) {
    console.log(failures.map((item) => ` - ${item}`).join('\n'))
    shutdown()
    process.exit(1)
  }
  shutdown()
} catch (error) {
  console.error(`\ncheck failed: ${error.message}`)
  shutdown()
  process.exit(1)
}
