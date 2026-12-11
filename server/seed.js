/**
 * Seeds the academy: departments, courses, lessons, assessments, staff
 * accounts, announcements and platform settings.
 *
 * Idempotent: it only fills an empty academy unless run with --force.
 * No fake student records are created — students are created by real
 * registrations only.
 */
import { initDb, run, get, all, setSetting, persistNow, nowIso, closeDb } from './db.js'
import { DEPARTMENTS, QUESTION_BANK } from './seed-data.js'
import { hashPassword } from './auth.js'

const slugify = (value) =>
  String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

const shortTitle = (topic) => String(topic).split(/\s+[—–-]\s+/)[0].trim()

const STOPWORDS = new Set([
  'about', 'after', 'against', 'because', 'before', 'being', 'between', 'could', 'every',
  'first', 'other', 'their', 'there', 'these', 'those', 'through', 'using', 'which', 'while',
  'within', 'would', 'where', 'when', 'what', 'your', 'from', 'into', 'than', 'that', 'this',
  'with', 'have', 'will', 'them', 'they', 'more', 'most', 'also', 'must', 'need', 'does'
])

function extractKeywords(text, limit = 6) {
  const words = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 5 && !STOPWORDS.has(word))
  const unique = []
  for (const word of words) if (!unique.includes(word)) unique.push(word)
  return unique.slice(0, limit)
}

function buildLessonContent({ course, dept, topic, index, total, level }) {
  const unit = shortTitle(topic)
  const objectives = [
    `Explain ${unit.toLowerCase()} in your own words`,
    `Apply ${unit.toLowerCase()} to a realistic ${dept.title.toLowerCase()} situation`,
    'Recognise the most common mistakes and correct them'
  ]
  const levelNote =
    level === 'advanced'
      ? 'You are working at advanced level: expect to justify design decisions and compare alternatives.'
      : level === 'intermediate'
        ? 'You are working at intermediate level: expect to connect this unit to earlier material.'
        : 'You are working at beginner level: no prior experience is assumed, and every term is explained.'

  return `<h4>Unit overview</h4>
<p>${esc(topic)}.</p>
<h4>Learning objectives</h4>
<ul>${objectives.map((objective) => `<li>${esc(objective)}</li>`).join('')}</ul>
<h4>Why this unit matters</h4>
<p>${esc(course.summary)} ${levelNote}</p>
<h4>Step-by-step explanation</h4>
<ol>
  <li><strong>Define it.</strong> Write the term in one sentence of your own. If you cannot, the definition is not yet yours.</li>
  <li><strong>See it in context.</strong> Ask where this appears in real ${esc(dept.title.toLowerCase())} work and what breaks when it is missing.</li>
  <li><strong>Work an example.</strong> Take the smallest possible case, apply it by hand, then check the result.</li>
  <li><strong>Practise it.</strong> Repeat the example with a different input until the reasoning is automatic.</li>
</ol>
<h4>Worked example</h4>
<p>Imagine you are asked to deliver on <em>${esc(unit)}</em> in a small organisation. Start by stating the goal in one line, list the three facts you would need to collect, then decide the single first action you would take. This structure — goal, facts, first action — is how professionals make this unit usable instead of theoretical.</p>
<h4>Common mistakes</h4>
<ul>
  <li>Learning the vocabulary without ever applying it once.</li>
  <li>Skipping the check step and assuming the result is correct.</li>
  <li>Ignoring the safety, legal or ethical boundary of the task.</li>
</ul>
<h4>Practice task</h4>
<p>${esc(course.exercise)}</p>
<h4>Check yourself</h4>
<p>Explain ${esc(unit.toLowerCase())} to somebody who has never studied ${esc(dept.title.toLowerCase())}. If they can repeat it back correctly, you understand it.</p>
${index === total - 1 ? '<h4>Next step</h4><p>This is the final unit of the course. Complete the practice task, then take the course assessment to earn your completion record.</p>' : ''}`
}

function buildLesson(course, dept, topic, index, total) {
  return {
    title: shortTitle(topic),
    position: index + 1,
    duration_min: 20 + (index % 3) * 10,
    objectives: [
      `Explain ${shortTitle(topic).toLowerCase()} in your own words`,
      `Apply it to a realistic ${dept.title.toLowerCase()} situation`,
      'Identify common mistakes and correct them'
    ],
    content: buildLessonContent({ course, dept, topic, index, total, level: course.level }),
    exercise: course.exercise
  }
}

/** Normalises authored questions so a variety of bank shapes all work. */
function normaliseQuestion(raw, fallbackPoints = 1) {
  const type =
    raw.type === 'truefalse' ? 'truefalse' : raw.type === 'written' || raw.type === 'code' ? 'written' : 'mcq'
  const prompt = raw.prompt || raw.question || raw.q || ''
  let options = raw.options || null
  let correct = raw.correct ?? raw.answer ?? null
  if (type === 'truefalse') {
    const value = correct === true || correct === 'true' || correct === 1 ? 'true' : 'false'
    return {
      type,
      prompt,
      options: null,
      correct: value,
      keywords: null,
      explanation: raw.explanation || '',
      points: raw.points || fallbackPoints
    }
  }
  if (type === 'written') {
    return {
      type,
      prompt,
      options: null,
      correct: null,
      keywords: Array.isArray(raw.keywords)
        ? raw.keywords
        : extractKeywords(raw.expected || raw.solution || raw.prompt, 6),
      explanation: raw.explanation || '',
      points: raw.points || 2
    }
  }
  options = Array.isArray(options) ? options : []
  let correctIndex = 0
  if (typeof correct === 'number') correctIndex = correct
  else if (typeof correct === 'string') {
    const found = options.findIndex((option) => String(option) === correct)
    correctIndex = found >= 0 ? found : 0
  }
  return {
    type,
    prompt,
    options,
    correct: String(correctIndex),
    keywords: null,
    explanation: raw.explanation || '',
    points: raw.points || fallbackPoints
  }
}

function generatedQuestions(course, dept, departments) {
  const own = course.topics.map(shortTitle)
  const others = departments.filter((d) => d.slug !== dept.slug)
  const foreign = []
  for (const other of others) {
    for (const otherCourse of other.courses.slice(0, 3)) {
      for (const topic of otherCourse.topics) foreign.push(shortTitle(topic))
    }
  }
  const pick = (list, seed) => list[seed % list.length]
  const foreignA = pick(foreign, course.title.length)
  const foreignB = pick(foreign, course.title.length + 7)
  const foreignC = pick(foreign, course.title.length + 13)

  const options = [own[0], foreignA, foreignB, foreignC]
  const shuffled = options
    .map((value, index) => ({ value, key: (index * 37 + course.title.length) % 11 }))
    .sort((a, b) => a.key - b.key)
    .map((entry) => entry.value)
  const correctIndex = shuffled.indexOf(own[0])

  const deptOptions = [dept.title, pick(others, 1).title, pick(others, 4).title, pick(others, 9).title]
  const deptShuffled = deptOptions
    .map((value, index) => ({ value, key: (index * 29 + course.hours) % 7 }))
    .sort((a, b) => a.key - b.key)
    .map((entry) => entry.value)

  return [
    {
      type: 'mcq',
      prompt: `Which of these is a syllabus unit of "${course.title}"?`,
      options: shuffled,
      correct: String(correctIndex),
      explanation: `"${own[0]}" is taught in this course. The other options belong to different Global Digital School courses.`,
      points: 1
    },
    {
      type: 'truefalse',
      prompt: `The course "${course.title}" includes the unit "${own[1]}".`,
      correct: 'true',
      explanation: `Yes — "${own[1]}" is one of the units of ${course.title}.`,
      points: 1
    },
    {
      type: 'truefalse',
      prompt: `The course "${course.title}" includes the unit "${foreignA}".`,
      correct: 'false',
      explanation: `"${foreignA}" is not part of this course; it is studied in a different department.`,
      points: 1
    },
    {
      type: 'mcq',
      prompt: `"${course.title}" is taught in which department?`,
      options: deptShuffled,
      correct: String(deptShuffled.indexOf(dept.title)),
      explanation: `This course belongs to ${dept.title}.`,
      points: 1
    },
    {
      type: 'written',
      prompt: `Explain "${own[2]}" in your own words and give one practical example.`,
      keywords: extractKeywords(course.topics[2], 6),
      explanation: `A strong answer defines "${own[2]}" and applies it to a concrete situation. Keywords looked for: ${extractKeywords(course.topics[2], 6).join(', ')}.`,
      points: 2
    }
  ]
}

function courseQuestions(course, dept, departments) {
  const bank = QUESTION_BANK?.[course.title]
  if (Array.isArray(bank) && bank.length >= 3) return bank.map((question) => normaliseQuestion(question))
  return generatedQuestions(course, dept, departments)
}

export async function seedDatabase({ force = false } = {}) {
  await initDb()

  const existing = get('SELECT COUNT(*) AS count FROM departments')
  if (existing && Number(existing.count) > 0 && !force) {
    return { seeded: false, reason: 'already_seeded' }
  }

  if (force) {
    for (const table of [
      'lesson_progress',
      'enrollments',
      'exam_attempts',
      'exam_questions',
      'exams',
      'lessons',
      'courses',
      'departments',
      'ai_messages',
      'ai_conversations',
      'projects',
      'announcements',
      'lab_submissions'
    ]) {
      run(`DELETE FROM ${table}`)
    }
  }

  const now = nowIso()
  let courseCount = 0
  let lessonCount = 0
  let questionCount = 0

  DEPARTMENTS.forEach((dept, deptIndex) => {
    const { lastInsertRowid: deptId } = run(
      `INSERT INTO departments (slug, code, title, tagline, description, icon, color, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [dept.slug, dept.code, dept.title, dept.tagline, dept.description, dept.icon, dept.color, deptIndex]
    )

    dept.courses.forEach((course, courseIndex) => {
      const slug = slugify(course.title)
      const { lastInsertRowid: courseId } = run(
        `INSERT INTO courses (slug, department_id, title, level, tier, summary, duration_hours, outcomes, topics, instructor_id, is_published, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, ?, ?)`,
        [
          slug,
          deptId,
          course.title,
          course.level,
          course.tier,
          course.summary,
          course.hours,
          JSON.stringify(course.topics.map((topic) => `Master ${shortTitle(topic).toLowerCase()}`)),
          JSON.stringify(course.topics),
          courseIndex,
          now
        ]
      )
      courseCount += 1

      course.topics.forEach((topic, topicIndex) => {
        const lesson = buildLesson(course, dept, topic, topicIndex, course.topics.length)
        run(
          `INSERT INTO lessons (course_id, title, position, duration_min, objectives, content, exercise, is_published)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            courseId,
            lesson.title,
            lesson.position,
            lesson.duration_min,
            JSON.stringify(lesson.objectives),
            lesson.content,
            lesson.exercise
          ]
        )
        lessonCount += 1
      })

      const { lastInsertRowid: examId } = run(
        `INSERT INTO exams (course_id, title, instructions, pass_score, duration_min, is_published)
         VALUES (?, ?, ?, 70, 30, 1)`,
        [
          courseId,
          `${course.title} — Final Assessment`,
          'Complete all lessons first. The assessment is timed: answer every question, then submit. Multiple-choice and true/false answers are graded instantly with explanations; written answers receive keyword-based feedback and can be reviewed by an instructor.'
        ]
      )

      const questions = courseQuestions(course, dept, DEPARTMENTS)
      questions.forEach((question, questionIndex) => {
        const required = question.type === 'written' ? ['type', 'prompt', 'points'] : ['type', 'prompt', 'correct', 'points']
        const missing = required.filter((field) => question[field] === undefined)
        if (missing.length) {
          throw new Error(`Question ${questionIndex + 1} of "${course.title}" is missing: ${missing.join(', ')}`)
        }
        run(
          `INSERT INTO exam_questions (exam_id, position, type, prompt, options, correct, keywords, explanation, points)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            examId,
            questionIndex + 1,
            question.type ?? 'mcq',
            question.prompt ?? '',
            question.options ? JSON.stringify(question.options) : null,
            question.correct ?? null,
            question.keywords ? JSON.stringify(question.keywords) : null,
            question.explanation ?? null,
            question.points ?? 1
          ]
        )
        questionCount += 1
      })
    })
  })

  // --- Staff accounts (real staff roles, no fake student records) -------------
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@globaldigitalschool.academy').toLowerCase()
  const adminPassword = process.env.ADMIN_PASSWORD || 'GDS-Academy-2026!'
  const instructorEmail = (process.env.INSTRUCTOR_EMAIL || 'instructor@globaldigitalschool.academy').toLowerCase()
  const instructorPassword = process.env.INSTRUCTOR_PASSWORD || 'GDS-Instructor-2026!'

  const existingAdmin = get('SELECT id FROM users WHERE email = ?', [adminEmail])
  let adminId = existingAdmin?.id
  if (!adminId) {
    const { lastInsertRowid } = run(
      `INSERT INTO users (email, password_hash, role, full_name, country, language, avatar_color, bio, status, created_at)
       VALUES (?, ?, 'admin', ?, ?, 'en', '#f59e0b', ?, 'active', ?)`,
      [
        adminEmail,
        hashPassword(adminPassword),
        'Platform Administrator',
        'Global Digital School',
        'Platform owner account for Global Digital School — AI Technology & Professional Academy.',
        now
      ]
    )
    adminId = lastInsertRowid
  }

  const existingInstructor = get('SELECT id FROM users WHERE email = ?', [instructorEmail])
  let instructorId = existingInstructor?.id
  if (!instructorId) {
    const { lastInsertRowid } = run(
      `INSERT INTO users (email, password_hash, role, full_name, country, language, avatar_color, bio, status, created_at)
       VALUES (?, ?, 'instructor', ?, ?, 'en', '#6366f1', ?, 'active', ?)`,
      [
        instructorEmail,
        hashPassword(instructorPassword),
        'Lead Instructor',
        'Global Digital School',
        'Instructor account. Assign courses to this instructor from the admin dashboard.',
        now
      ]
    )
    instructorId = lastInsertRowid
  }

  // Assign the instructor to the software department as a starting point.
  const softwareDept = get("SELECT id FROM departments WHERE slug = 'software-development'")
  if (softwareDept) {
    run('UPDATE courses SET instructor_id = ? WHERE department_id = ? AND sort_order < 4', [
      instructorId,
      softwareDept.id
    ])
  }

  // --- Platform settings -----------------------------------------------------
  const defaults = {
    platform_name: 'Global Digital School',
    platform_subtitle: 'AI Technology & Professional Academy',
    default_language: 'en',
    enabled_languages: 'en,it,fr,es,pt',
    ai_enabled: '1',
    ai_provider: 'none',
    ai_base_url: '',
    ai_model: '',
    ai_api_key: '',
    ai_temperature: '0.6',
    ai_max_tokens: '900',
    payments_enabled: '0',
    certificate_signatory: 'Global Digital School Academic Office',
    certificate_note:
      'This certificate records completion of a Global Digital School course. It is an institutional completion record and is not a government-accredited or internationally accredited qualification.',
    registration_open: '1'
  }
  for (const [key, value] of Object.entries(defaults)) {
    if (get('SELECT key FROM settings WHERE key = ?', [key]) === null) setSetting(key, value)
  }

  // --- Announcements ---------------------------------------------------------
  const announcements = [
    {
      title: 'The academy is open for enrolment',
      body: 'Eight technology departments plus the AI Creation Studio are live. Register a student account, enrol in a course and start learning with your personal AI teacher. Basic digital literacy and introductory courses are free and stay free.'
    },
    {
      title: 'Connect the AI teacher model',
      body: 'The AI teacher needs a model before it can hold a real conversation. Administrators can connect a free locally hosted Ollama model or any OpenAI-compatible provider in Admin → AI settings. Until a model is connected the platform says so and offers curriculum study guides instead of inventing answers.'
    },
    {
      title: 'Cybersecurity labs are defensive only',
      body: 'All practical security training runs in authorised, isolated educational exercises. Attempting to attack systems you do not own or have written permission to test is prohibited and is not supported by this platform.'
    }
  ]
  announcements.forEach((announcement, index) => {
    run(
      `INSERT INTO announcements (title, body, audience, author_id, is_published, created_at)
       VALUES (?, ?, 'all', ?, 1, ?)`,
      [announcement.title, announcement.body, adminId, new Date(Date.now() - index * 86400000).toISOString()]
    )
  })

  persistNow()
  return {
    seeded: true,
    departments: DEPARTMENTS.length,
    courses: courseCount,
    lessons: lessonCount,
    questions: questionCount,
    admin: { email: adminEmail, passwordSource: process.env.ADMIN_PASSWORD ? 'environment' : 'default' },
    instructor: { email: instructorEmail, passwordSource: process.env.INSTRUCTOR_PASSWORD ? 'environment' : 'default' }
  }
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const force = process.argv.includes('--force')
  seedDatabase({ force })
    .then((result) => {
      console.log('[seed]', JSON.stringify(result, null, 2))
      closeDb()
      process.exit(0)
    })
    .catch((error) => {
      console.error('[seed] failed:', error)
      process.exit(1)
    })
}
