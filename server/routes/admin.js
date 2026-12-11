import { Router } from 'express'
import { all, get, getSetting, logEvent, nowIso, parseJson, run, setSetting } from '../db.js'
import { attachUser, hashPassword, requireAuth, requireRole } from '../auth.js'
import { AI_SETTING_KEYS, aiStatus, callAI } from '../ai.js'
import { courseProgress } from '../learning.js'
import { badRequest, isEmail, issueCertificate, notFound, platformSettings, slugify, uniqueSlug } from '../util.js'

const adminRouter = Router()
adminRouter.use(attachUser, requireAuth, requireRole('admin'))

const instructorRouter = Router()
instructorRouter.use(attachUser, requireAuth, requireRole('admin', 'instructor'))

const SETTING_WHITELIST = new Set([
  'platform_name',
  'platform_subtitle',
  'default_language',
  'enabled_languages',
  'registration_open',
  'payments_enabled',
  'certificate_signatory',
  'certificate_note',
  ...AI_SETTING_KEYS
])

function count(sql, params = []) {
  return Number(get(sql, params)?.count || 0)
}

adminRouter.get('/overview', (req, res) => {
  const recentAttempts = all(
    `SELECT a.id, a.score, a.max_score, a.passed, a.submitted_at, u.full_name AS student, c.title AS course, c.slug AS course_slug
     FROM exam_attempts a JOIN users u ON u.id = a.user_id JOIN exams e ON e.id = a.exam_id JOIN courses c ON c.id = e.course_id
     WHERE a.submitted_at IS NOT NULL ORDER BY a.id DESC LIMIT 8`
  )
  const topCourses = all(
    `SELECT c.title, c.slug, COUNT(e.id) AS enrolled
     FROM courses c LEFT JOIN enrollments e ON e.course_id = c.id
     GROUP BY c.id ORDER BY enrolled DESC, c.title ASC LIMIT 6`
  )
  const usage = all('SELECT event, COUNT(*) AS total FROM usage_events GROUP BY event ORDER BY total DESC LIMIT 12')
  const labActivity = all('SELECT lab, COUNT(*) AS attempts, ROUND(AVG(score), 1) AS average FROM lab_submissions GROUP BY lab ORDER BY attempts DESC')

  res.json({
    counts: {
      students: count("SELECT COUNT(*) AS count FROM users WHERE role = 'student'"),
      instructors: count("SELECT COUNT(*) AS count FROM users WHERE role = 'instructor'"),
      admins: count("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'"),
      departments: count('SELECT COUNT(*) AS count FROM departments'),
      courses: count('SELECT COUNT(*) AS count FROM courses'),
      lessons: count('SELECT COUNT(*) AS count FROM lessons'),
      enrollments: count('SELECT COUNT(*) AS count FROM enrollments'),
      completions: count('SELECT COUNT(*) AS count FROM lesson_progress'),
      attempts: count('SELECT COUNT(*) AS count FROM exam_attempts WHERE submitted_at IS NOT NULL'),
      certificates: count("SELECT COUNT(*) AS count FROM certificates WHERE status = 'issued'"),
      projects: count('SELECT COUNT(*) AS count FROM projects'),
      aiMessages: count('SELECT COUNT(*) AS count FROM ai_messages')
    },
    recentAttempts,
    topCourses,
    usage,
    labActivity,
    ai: aiStatus(),
    settings: platformSettings()
  })
})

// --- Users -----------------------------------------------------------------
adminRouter.get('/users', (req, res) => {
  const search = String(req.query.search || '').trim()
  const role = String(req.query.role || '').trim()
  const clauses = []
  const params = []
  if (search) {
    clauses.push('(email LIKE ? OR full_name LIKE ?)')
    params.push(`%${search}%`, `%${search}%`)
  }
  if (role) {
    clauses.push('role = ?')
    params.push(role)
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  const rows = all(
    `SELECT id, email, role, full_name, country, language, status, created_at FROM users ${where} ORDER BY id DESC LIMIT 200`,
    params
  )
  res.json({
    users: rows.map((row) => ({
      id: row.id,
      email: row.email,
      role: row.role,
      fullName: row.full_name,
      country: row.country,
      language: row.language,
      status: row.status,
      createdAt: row.created_at,
      enrolled: count('SELECT COUNT(*) AS count FROM enrollments WHERE user_id = ?', [row.id]),
      certificates: count("SELECT COUNT(*) AS count FROM certificates WHERE user_id = ? AND status = 'issued'", [row.id])
    }))
  })
})

adminRouter.post('/users', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const fullName = String(req.body?.fullName || '').trim()
  const password = String(req.body?.password || '')
  const role = ['instructor', 'admin'].includes(req.body?.role) ? req.body.role : 'instructor'
  if (!isEmail(email)) return badRequest(res, 'invalid_email')
  if (fullName.length < 2) return badRequest(res, 'name_required')
  if (password.length < 10) return badRequest(res, 'password_too_short')
  if (get('SELECT id FROM users WHERE email = ?', [email])) return badRequest(res, 'email_already_registered')
  const { lastInsertRowid } = run(
    `INSERT INTO users (email, password_hash, role, full_name, country, language, avatar_color, bio, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'en', '#6366f1', NULL, 'active', ?)`,
    [email, hashPassword(password), role, fullName, req.body?.country || null, nowIso()]
  )
  logEvent(req.user.id, 'admin_created_user', { role })
  res.status(201).json({ user: { id: lastInsertRowid, email, role, fullName } })
})

adminRouter.patch('/users/:id', (req, res) => {
  const id = Number(req.params.id)
  const user = get('SELECT * FROM users WHERE id = ?', [id])
  if (!user) return notFound(res, 'user_not_found')
  const role = ['student', 'instructor', 'admin'].includes(req.body?.role) ? req.body.role : user.role
  const status = ['active', 'suspended'].includes(req.body?.status) ? req.body.status : user.status
  if (user.id === req.user.id && role !== 'admin') return badRequest(res, 'cannot_demote_self')
  if (user.id === req.user.id && status !== 'active') return badRequest(res, 'cannot_suspend_self')
  const fullName = req.body?.fullName ? String(req.body.fullName).trim().slice(0, 120) : user.full_name
  const language = ['en', 'it', 'fr', 'es', 'pt'].includes(req.body?.language) ? req.body.language : user.language
  run('UPDATE users SET role = ?, status = ?, full_name = ?, language = ?, country = ? WHERE id = ?', [
    role,
    status,
    fullName,
    language,
    req.body?.country !== undefined ? String(req.body.country || '').slice(0, 80) : user.country,
    id
  ])
  if (status === 'suspended') run('DELETE FROM sessions WHERE user_id = ?', [id])
  logEvent(req.user.id, 'admin_updated_user', { userId: id, role, status })
  res.json({ ok: true })
})

adminRouter.post('/users/:id/password', (req, res) => {
  const id = Number(req.params.id)
  const password = String(req.body?.password || '')
  if (password.length < 10) return badRequest(res, 'password_too_short')
  if (!get('SELECT id FROM users WHERE id = ?', [id])) return notFound(res, 'user_not_found')
  run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(password), id])
  run('DELETE FROM sessions WHERE user_id = ?', [id])
  logEvent(req.user.id, 'admin_reset_password', { userId: id })
  res.json({ ok: true })
})

adminRouter.delete('/users/:id', (req, res) => {
  const id = Number(req.params.id)
  if (id === req.user.id) return badRequest(res, 'cannot_delete_self')
  const user = get('SELECT * FROM users WHERE id = ?', [id])
  if (!user) return notFound(res, 'user_not_found')
  run("UPDATE users SET status = 'suspended' WHERE id = ?", [id])
  run('DELETE FROM sessions WHERE user_id = ?', [id])
  logEvent(req.user.id, 'admin_suspended_user', { userId: id })
  res.json({ ok: true })
})

// --- Departments -----------------------------------------------------------
adminRouter.get('/departments', (req, res) => {
  const rows = all('SELECT * FROM departments ORDER BY sort_order, id')
  res.json({
    departments: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      code: row.code,
      title: row.title,
      tagline: row.tagline,
      description: row.description,
      icon: row.icon,
      color: row.color,
      sortOrder: row.sort_order,
      isActive: !!row.is_active,
      courses: count('SELECT COUNT(*) AS count FROM courses WHERE department_id = ?', [row.id])
    }))
  })
})

adminRouter.post('/departments', (req, res) => {
  const title = String(req.body?.title || '').trim()
  if (title.length < 3) return badRequest(res, 'title_required')
  const slug = uniqueSlug('departments', req.body?.slug || title)
  const { lastInsertRowid } = run(
    `INSERT INTO departments (slug, code, title, tagline, description, icon, color, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      slug,
      String(req.body?.code || '').slice(0, 12) || null,
      title,
      String(req.body?.tagline || '').slice(0, 200),
      String(req.body?.description || '').slice(0, 2000),
      String(req.body?.icon || 'layers').slice(0, 40),
      String(req.body?.color || '#14b88a').slice(0, 20),
      count('SELECT COUNT(*) AS count FROM departments')
    ]
  )
  logEvent(req.user.id, 'admin_created_department', { slug })
  res.status(201).json({ department: { id: lastInsertRowid, slug, title } })
})

adminRouter.patch('/departments/:id', (req, res) => {
  const id = Number(req.params.id)
  const row = get('SELECT * FROM departments WHERE id = ?', [id])
  if (!row) return notFound(res, 'department_not_found')
  run(
    `UPDATE departments SET title = ?, code = ?, tagline = ?, description = ?, icon = ?, color = ?, sort_order = ?, is_active = ? WHERE id = ?`,
    [
      req.body?.title ? String(req.body.title).trim() : row.title,
      req.body?.code !== undefined ? String(req.body.code || '').slice(0, 12) : row.code,
      req.body?.tagline !== undefined ? String(req.body.tagline || '').slice(0, 200) : row.tagline,
      req.body?.description !== undefined ? String(req.body.description || '').slice(0, 2000) : row.description,
      req.body?.icon ? String(req.body.icon).slice(0, 40) : row.icon,
      req.body?.color ? String(req.body.color).slice(0, 20) : row.color,
      Number.isInteger(req.body?.sortOrder) ? req.body.sortOrder : row.sort_order,
      req.body?.isActive === undefined ? row.is_active : req.body.isActive ? 1 : 0,
      id
    ]
  )
  res.json({ ok: true })
})

adminRouter.delete('/departments/:id', (req, res) => {
  const id = Number(req.params.id)
  const courses = count('SELECT COUNT(*) AS count FROM courses WHERE department_id = ?', [id])
  if (courses > 0) return badRequest(res, 'department_has_courses')
  run('DELETE FROM departments WHERE id = ?', [id])
  res.json({ ok: true })
})

// --- Courses ---------------------------------------------------------------
function mapAdminCourse(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    departmentId: row.department_id,
    departmentTitle: row.department_title,
    level: row.level,
    tier: row.tier,
    summary: row.summary,
    durationHours: row.duration_hours,
    outcomes: parseJson(row.outcomes, []),
    topics: parseJson(row.topics, []),
    instructorId: row.instructor_id,
    instructorName: row.instructor_name,
    isPublished: !!row.is_published,
    sortOrder: row.sort_order,
    lessons: count('SELECT COUNT(*) AS count FROM lessons WHERE course_id = ?', [row.id]),
    enrolled: count('SELECT COUNT(*) AS count FROM enrollments WHERE course_id = ?', [row.id])
  }
}

const COURSE_SELECT = `SELECT c.*, d.title AS department_title, u.full_name AS instructor_name
  FROM courses c JOIN departments d ON d.id = c.department_id LEFT JOIN users u ON u.id = c.instructor_id`

adminRouter.get('/courses', (req, res) => {
  const departmentId = Number(req.query.departmentId || 0)
  const rows = departmentId
    ? all(`${COURSE_SELECT} WHERE c.department_id = ? ORDER BY c.sort_order, c.id`, [departmentId])
    : all(`${COURSE_SELECT} ORDER BY c.department_id, c.sort_order, c.id`)
  res.json({ courses: rows.map(mapAdminCourse) })
})

adminRouter.get('/courses/:id', (req, res) => {
  const id = Number(req.params.id)
  const row = get(`${COURSE_SELECT} WHERE c.id = ?`, [id])
  if (!row) return notFound(res, 'course_not_found')
  const lessons = all('SELECT * FROM lessons WHERE course_id = ? ORDER BY position, id', [id])
  const exam = get('SELECT * FROM exams WHERE course_id = ?', [id])
  const questions = exam
    ? all('SELECT * FROM exam_questions WHERE exam_id = ? ORDER BY position, id', [exam.id])
    : []
  res.json({
    course: mapAdminCourse(row),
    lessons: lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      position: lesson.position,
      durationMin: lesson.duration_min,
      objectives: parseJson(lesson.objectives, []),
      content: lesson.content,
      exercise: lesson.exercise,
      isPublished: !!lesson.is_published
    })),
    exam: exam
      ? {
          id: exam.id,
          title: exam.title,
          instructions: exam.instructions,
          passScore: exam.pass_score,
          durationMin: exam.duration_min,
          isPublished: !!exam.is_published,
          questions: questions.map((question) => ({
            id: question.id,
            position: question.position,
            type: question.type,
            prompt: question.prompt,
            options: parseJson(question.options, []),
            correct: question.correct,
            keywords: parseJson(question.keywords, []),
            explanation: question.explanation,
            points: question.points
          }))
        }
      : null
  })
})

function normaliseTopics(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean)
  return String(value || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

adminRouter.post('/courses', (req, res) => {
  const title = String(req.body?.title || '').trim()
  const departmentId = Number(req.body?.departmentId)
  if (title.length < 3) return badRequest(res, 'title_required')
  if (!get('SELECT id FROM departments WHERE id = ?', [departmentId])) return badRequest(res, 'invalid_department')
  const slug = uniqueSlug('courses', req.body?.slug || title)
  const topics = normaliseTopics(req.body?.topics)
  const outcomes = normaliseTopics(req.body?.outcomes)
  const { lastInsertRowid } = run(
    `INSERT INTO courses (slug, department_id, title, level, tier, summary, duration_hours, outcomes, topics, instructor_id, is_published, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug,
      departmentId,
      title,
      ['beginner', 'intermediate', 'advanced'].includes(req.body?.level) ? req.body.level : 'beginner',
      ['free', 'professional', 'premium'].includes(req.body?.tier) ? req.body.tier : 'free',
      String(req.body?.summary || '').slice(0, 600),
      Number(req.body?.durationHours) || 12,
      JSON.stringify(outcomes),
      JSON.stringify(topics),
      Number(req.body?.instructorId) || null,
      req.body?.isPublished === false ? 0 : 1,
      count('SELECT COUNT(*) AS count FROM courses WHERE department_id = ?', [departmentId]),
      nowIso()
    ]
  )
  run(
    `INSERT INTO exams (course_id, title, instructions, pass_score, duration_min, is_published)
     VALUES (?, ?, ?, 70, 30, 1)`,
    [lastInsertRowid, `${title} — Final Assessment`, 'Answer every question. Multiple-choice and true/false answers are graded instantly.']
  )
  logEvent(req.user.id, 'admin_created_course', { slug })
  res.status(201).json({ course: { id: lastInsertRowid, slug, title } })
})

adminRouter.patch('/courses/:id', (req, res) => {
  const id = Number(req.params.id)
  const row = get('SELECT * FROM courses WHERE id = ?', [id])
  if (!row) return notFound(res, 'course_not_found')
  run(
    `UPDATE courses SET title = ?, department_id = ?, level = ?, tier = ?, summary = ?, duration_hours = ?, outcomes = ?, topics = ?, instructor_id = ?, is_published = ?, sort_order = ? WHERE id = ?`,
    [
      req.body?.title ? String(req.body.title).trim() : row.title,
      Number(req.body?.departmentId) || row.department_id,
      ['beginner', 'intermediate', 'advanced'].includes(req.body?.level) ? req.body.level : row.level,
      ['free', 'professional', 'premium'].includes(req.body?.tier) ? req.body.tier : row.tier,
      req.body?.summary !== undefined ? String(req.body.summary || '').slice(0, 600) : row.summary,
      Number(req.body?.durationHours) || row.duration_hours,
      req.body?.outcomes !== undefined ? JSON.stringify(normaliseTopics(req.body.outcomes)) : row.outcomes,
      req.body?.topics !== undefined ? JSON.stringify(normaliseTopics(req.body.topics)) : row.topics,
      req.body?.instructorId !== undefined ? Number(req.body.instructorId) || null : row.instructor_id,
      req.body?.isPublished === undefined ? row.is_published : req.body.isPublished ? 1 : 0,
      Number.isInteger(req.body?.sortOrder) ? req.body.sortOrder : row.sort_order,
      id
    ]
  )
  res.json({ ok: true })
})

adminRouter.delete('/courses/:id', (req, res) => {
  const id = Number(req.params.id)
  if (!get('SELECT id FROM courses WHERE id = ?', [id])) return notFound(res, 'course_not_found')
  const enrollments = count('SELECT COUNT(*) AS count FROM enrollments WHERE course_id = ?', [id])
  if (enrollments > 0) return badRequest(res, 'course_has_students')
  const exam = get('SELECT id FROM exams WHERE course_id = ?', [id])
  if (exam) run('DELETE FROM exam_questions WHERE exam_id = ?', [exam.id])
  run('DELETE FROM exams WHERE course_id = ?', [id])
  run('DELETE FROM lessons WHERE course_id = ?', [id])
  run('DELETE FROM courses WHERE id = ?', [id])
  logEvent(req.user.id, 'admin_deleted_course', { courseId: id })
  res.json({ ok: true })
})

// --- Lessons ---------------------------------------------------------------
adminRouter.post('/courses/:id/lessons', (req, res) => {
  const courseId = Number(req.params.id)
  if (!get('SELECT id FROM courses WHERE id = ?', [courseId])) return notFound(res, 'course_not_found')
  const title = String(req.body?.title || '').trim()
  if (title.length < 2) return badRequest(res, 'title_required')
  const position = Number(req.body?.position) || count('SELECT COUNT(*) AS count FROM lessons WHERE course_id = ?', [courseId]) + 1
  const { lastInsertRowid } = run(
    `INSERT INTO lessons (course_id, title, position, duration_min, objectives, content, exercise, is_published)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      courseId,
      title,
      position,
      Number(req.body?.durationMin) || 25,
      JSON.stringify(normaliseTopics(req.body?.objectives)),
      String(req.body?.content || '').slice(0, 20000),
      String(req.body?.exercise || '').slice(0, 4000),
      req.body?.isPublished === false ? 0 : 1
    ]
  )
  res.status(201).json({ lesson: { id: lastInsertRowid } })
})

function loadOwnedLesson(req, res) {
  const lesson = get('SELECT * FROM lessons WHERE id = ?', [Number(req.params.id)])
  if (!lesson) {
    notFound(res, 'lesson_not_found')
    return null
  }
  const course = get('SELECT * FROM courses WHERE id = ?', [lesson.course_id])
  if (!course) {
    notFound(res, 'course_not_found')
    return null
  }
  if (req.user.role !== 'admin' && course.instructor_id !== req.user.id) {
    res.status(403).json({ error: 'not_your_course' })
    return null
  }
  return lesson
}

function updateLesson(req, res, lesson) {
  run(
    `UPDATE lessons SET title = ?, position = ?, duration_min = ?, objectives = ?, content = ?, exercise = ?, is_published = ? WHERE id = ?`,
    [
      req.body?.title ? String(req.body.title).trim() : lesson.title,
      Number(req.body?.position) || lesson.position,
      Number(req.body?.durationMin) || lesson.duration_min,
      req.body?.objectives !== undefined ? JSON.stringify(normaliseTopics(req.body.objectives)) : lesson.objectives,
      req.body?.content !== undefined ? String(req.body.content).slice(0, 20000) : lesson.content,
      req.body?.exercise !== undefined ? String(req.body.exercise).slice(0, 4000) : lesson.exercise,
      req.body?.isPublished === undefined ? lesson.is_published : req.body.isPublished ? 1 : 0,
      lesson.id
    ]
  )
  res.json({ ok: true })
}

adminRouter.patch('/lessons/:id', (req, res) => {
  const lesson = get('SELECT * FROM lessons WHERE id = ?', [Number(req.params.id)])
  if (!lesson) return notFound(res, 'lesson_not_found')
  updateLesson(req, res, lesson)
})

adminRouter.delete('/lessons/:id', (req, res) => {
  const id = Number(req.params.id)
  if (!get('SELECT id FROM lessons WHERE id = ?', [id])) return notFound(res, 'lesson_not_found')
  run('DELETE FROM lesson_progress WHERE lesson_id = ?', [id])
  run('DELETE FROM lessons WHERE id = ?', [id])
  res.json({ ok: true })
})

// --- Exam questions --------------------------------------------------------
adminRouter.patch('/exams/:id', (req, res) => {
  const exam = get('SELECT * FROM exams WHERE id = ?', [Number(req.params.id)])
  if (!exam) return notFound(res, 'exam_not_found')
  run('UPDATE exams SET title = ?, instructions = ?, pass_score = ?, duration_min = ?, is_published = ? WHERE id = ?', [
    req.body?.title ? String(req.body.title).trim() : exam.title,
    req.body?.instructions !== undefined ? String(req.body.instructions || '').slice(0, 4000) : exam.instructions,
    Number(req.body?.passScore) || exam.pass_score,
    Number(req.body?.durationMin) || exam.duration_min,
    req.body?.isPublished === undefined ? exam.is_published : req.body.isPublished ? 1 : 0,
    exam.id
  ])
  res.json({ ok: true })
})

adminRouter.post('/exams/:id/questions', (req, res) => {
  const examId = Number(req.params.id)
  if (!get('SELECT id FROM exams WHERE id = ?', [examId])) return notFound(res, 'exam_not_found')
  const type = ['mcq', 'truefalse', 'written'].includes(req.body?.type) ? req.body.type : 'mcq'
  const prompt = String(req.body?.prompt || '').trim()
  if (prompt.length < 5) return badRequest(res, 'prompt_required')
  const options = type === 'mcq' ? normaliseTopics(req.body?.options) : []
  if (type === 'mcq' && options.length < 2) return badRequest(res, 'options_required')
  const correct = type === 'truefalse' ? (req.body?.correct === 'false' ? 'false' : 'true') : type === 'mcq' ? String(Number(req.body?.correct) || 0) : null
  const position = Number(req.body?.position) || count('SELECT COUNT(*) AS count FROM exam_questions WHERE exam_id = ?', [examId]) + 1
  const { lastInsertRowid } = run(
    `INSERT INTO exam_questions (exam_id, position, type, prompt, options, correct, keywords, explanation, points)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      examId,
      position,
      type,
      prompt,
      type === 'mcq' ? JSON.stringify(options) : null,
      correct,
      type === 'written' ? JSON.stringify(normaliseTopics(req.body?.keywords)) : null,
      String(req.body?.explanation || '').slice(0, 1000),
      Number(req.body?.points) || (type === 'written' ? 2 : 1)
    ]
  )
  res.status(201).json({ question: { id: lastInsertRowid } })
})

adminRouter.patch('/questions/:id', (req, res) => {
  const question = get('SELECT * FROM exam_questions WHERE id = ?', [Number(req.params.id)])
  if (!question) return notFound(res, 'question_not_found')
  const type = ['mcq', 'truefalse', 'written'].includes(req.body?.type) ? req.body.type : question.type
  const options = req.body?.options !== undefined ? normaliseTopics(req.body.options) : parseJson(question.options, [])
  run('UPDATE exam_questions SET type = ?, prompt = ?, options = ?, correct = ?, keywords = ?, explanation = ?, points = ?, position = ? WHERE id = ?', [
    type,
    req.body?.prompt ? String(req.body.prompt).trim() : question.prompt,
    type === 'mcq' ? JSON.stringify(options) : null,
    req.body?.correct !== undefined
      ? String(req.body.correct)
      : question.correct,
    req.body?.keywords !== undefined ? JSON.stringify(normaliseTopics(req.body.keywords)) : question.keywords,
    req.body?.explanation !== undefined ? String(req.body.explanation || '').slice(0, 1000) : question.explanation,
    Number(req.body?.points) || question.points,
    Number(req.body?.position) || question.position,
    question.id
  ])
  res.json({ ok: true })
})

adminRouter.delete('/questions/:id', (req, res) => {
  run('DELETE FROM exam_questions WHERE id = ?', [Number(req.params.id)])
  res.json({ ok: true })
})

// --- Students, results, certificates ---------------------------------------
adminRouter.get('/courses/:id/students', (req, res) => {
  const courseId = Number(req.params.id)
  const course = get('SELECT * FROM courses WHERE id = ?', [courseId])
  if (!course) return notFound(res, 'course_not_found')
  const rows = all(
    `SELECT u.id, u.full_name, u.email, u.country, u.language, e.enrolled_at
     FROM enrollments e JOIN users u ON u.id = e.user_id WHERE e.course_id = ? ORDER BY e.enrolled_at DESC`,
    [courseId]
  )
  res.json({
    course: { id: course.id, title: course.title },
    students: rows.map((row) => {
      const progress = courseProgress(row.id, courseId)
      const best = get('SELECT MAX(score) AS best FROM exam_attempts WHERE user_id = ? AND exam_id = (SELECT id FROM exams WHERE course_id = ?)', [row.id, courseId])
      return {
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        country: row.country,
        language: row.language,
        enrolledAt: row.enrolled_at,
        progress: progress.percent,
        lessonsCompleted: progress.completedLessons,
        totalLessons: progress.totalLessons,
        bestScore: best?.best ?? null
      }
    })
  })
})

adminRouter.get('/attempts', (req, res) => {
  const courseId = Number(req.query.courseId || 0)
  const rows = all(
    `SELECT a.*, u.full_name AS student, u.email, c.title AS course, c.id AS course_id, c.slug AS course_slug
     FROM exam_attempts a JOIN users u ON u.id = a.user_id JOIN exams e ON e.id = a.exam_id JOIN courses c ON c.id = e.course_id
     ${courseId ? 'WHERE c.id = ?' : ''}
     ORDER BY a.id DESC LIMIT 100`,
    courseId ? [courseId] : []
  )
  res.json({
    attempts: rows.map((row) => ({
      id: row.id,
      student: row.student,
      email: row.email,
      course: row.course,
      courseId: row.course_id,
      courseSlug: row.course_slug,
      score: row.score,
      maxScore: row.max_score,
      percent: row.max_score ? Math.round((row.score / row.max_score) * 100) : 0,
      passed: !!row.passed,
      startedAt: row.started_at,
      submittedAt: row.submitted_at
    }))
  })
})

adminRouter.get('/attempts/:id', (req, res) => {
  const row = get(
    `SELECT a.*, u.full_name AS student, c.title AS course FROM exam_attempts a
     JOIN users u ON u.id = a.user_id JOIN exams e ON e.id = a.exam_id JOIN courses c ON c.id = e.course_id WHERE a.id = ?`,
    [Number(req.params.id)]
  )
  if (!row) return notFound(res, 'attempt_not_found')
  const exam = get('SELECT * FROM exams WHERE id = ?', [row.exam_id])
  const questions = all('SELECT * FROM exam_questions WHERE exam_id = ? ORDER BY position', [row.exam_id])
  res.json({
    attempt: {
      id: row.id,
      student: row.student,
      course: row.course,
      score: row.score,
      maxScore: row.max_score,
      passed: !!row.passed,
      submittedAt: row.submitted_at,
      answers: parseJson(row.answers, {}),
      feedback: parseJson(row.feedback, null),
      passScore: exam?.pass_score ?? 70,
      questions: questions.map((question) => ({
        id: question.id,
        type: question.type,
        prompt: question.prompt,
        options: parseJson(question.options, []),
        correct: question.correct,
        keywords: parseJson(question.keywords, []),
        explanation: question.explanation,
        points: question.points
      }))
    }
  })
})

adminRouter.get('/certificates', (req, res) => {
  const rows = all(
    `SELECT cert.*, u.email FROM certificates cert JOIN users u ON u.id = cert.user_id ORDER BY cert.id DESC LIMIT 200`
  )
  res.json({
    certificates: rows.map((row) => ({
      id: row.id,
      code: row.code,
      studentName: row.student_name,
      email: row.email,
      courseTitle: row.course_title,
      grade: row.grade,
      issuedAt: row.issued_at,
      issuedBy: row.issued_by,
      status: row.status
    }))
  })
})

adminRouter.post('/certificates', (req, res) => {
  const courseId = Number(req.body?.courseId)
  const userId = Number(req.body?.userId)
  const user = get('SELECT * FROM users WHERE id = ?', [userId])
  const course = get('SELECT * FROM courses WHERE id = ?', [courseId])
  if (!user) return notFound(res, 'user_not_found')
  if (!course) return notFound(res, 'course_not_found')
  const certificate = issueCertificate({
    userId,
    courseId,
    studentName: user.full_name,
    courseTitle: course.title,
    grade: req.body?.grade ? String(req.body.grade).slice(0, 40) : null,
    issuedBy: req.user.full_name
  })
  logEvent(req.user.id, 'admin_issued_certificate', { certificateId: certificate.id })
  res.status(201).json({ certificate })
})

adminRouter.post('/certificates/:id/revoke', (req, res) => {
  const id = Number(req.params.id)
  const certificate = get('SELECT * FROM certificates WHERE id = ?', [id])
  if (!certificate) return notFound(res, 'certificate_not_found')
  run("UPDATE certificates SET status = 'revoked' WHERE id = ?", [id])
  logEvent(req.user.id, 'admin_revoked_certificate', { certificateId: id })
  res.json({ ok: true })
})

// --- Announcements ---------------------------------------------------------
adminRouter.get('/announcements', (req, res) => {
  const rows = all('SELECT * FROM announcements ORDER BY id DESC')
  res.json({
    announcements: rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      audience: row.audience,
      isPublished: !!row.is_published,
      createdAt: row.created_at
    }))
  })
})

adminRouter.post('/announcements', (req, res) => {
  const title = String(req.body?.title || '').trim()
  const body = String(req.body?.body || '').trim()
  if (title.length < 3) return badRequest(res, 'title_required')
  if (body.length < 10) return badRequest(res, 'body_required')
  const audience = ['all', 'students', 'instructors'].includes(req.body?.audience) ? req.body.audience : 'all'
  const { lastInsertRowid } = run(
    `INSERT INTO announcements (title, body, audience, author_id, is_published, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [title, body, audience, req.user.id, req.body?.isPublished === false ? 0 : 1, nowIso()]
  )
  res.status(201).json({ announcement: { id: lastInsertRowid } })
})

adminRouter.patch('/announcements/:id', (req, res) => {
  const row = get('SELECT * FROM announcements WHERE id = ?', [Number(req.params.id)])
  if (!row) return notFound(res, 'announcement_not_found')
  run('UPDATE announcements SET title = ?, body = ?, audience = ?, is_published = ? WHERE id = ?', [
    req.body?.title ? String(req.body.title).trim() : row.title,
    req.body?.body ? String(req.body.body).trim() : row.body,
    ['all', 'students', 'instructors'].includes(req.body?.audience) ? req.body.audience : row.audience,
    req.body?.isPublished === undefined ? row.is_published : req.body.isPublished ? 1 : 0,
    row.id
  ])
  res.json({ ok: true })
})

adminRouter.delete('/announcements/:id', (req, res) => {
  run('DELETE FROM announcements WHERE id = ?', [Number(req.params.id)])
  res.json({ ok: true })
})

// --- Settings & AI ---------------------------------------------------------
function settingsPayload() {
  const values = {}
  for (const key of SETTING_WHITELIST) {
    if (key === 'ai_api_key') continue
    values[key] = getSetting(key, '')
  }
  values.ai_api_key_set = !!(getSetting('ai_api_key', '') || process.env.OPENAI_API_KEY)
  values.ai_api_key_source = getSetting('ai_api_key', '')
    ? 'admin'
    : process.env.OPENAI_API_KEY
      ? 'environment'
      : null
  return values
}

adminRouter.get('/settings', (req, res) => {
  res.json({ settings: settingsPayload(), ai: aiStatus() })
})

adminRouter.patch('/settings', (req, res) => {
  const updates = req.body || {}
  const applied = []
  for (const [key, value] of Object.entries(updates)) {
    if (!SETTING_WHITELIST.has(key)) continue
    if (key === 'ai_api_key' && value === '') {
      setSetting(key, '')
      applied.push(key)
      continue
    }
    setSetting(key, String(value ?? ''))
    applied.push(key)
  }
  if (applied.includes('enabled_languages')) {
    const codes = String(getSetting('enabled_languages', '')).split(',').map((code) => code.trim())
    if (!codes.includes(getSetting('default_language', 'en'))) {
      setSetting('default_language', codes[0] || 'en')
    }
  }
  logEvent(req.user.id, 'admin_updated_settings', { keys: applied })
  res.json({ settings: settingsPayload(), applied, ai: aiStatus() })
})

adminRouter.post('/ai/test', async (req, res) => {
  const status = aiStatus()
  if (!status.configured) {
    return res.status(400).json({
      ok: false,
      error: 'ai_not_configured',
      reason: status.reason,
      message: 'No model is connected. Set the provider, base URL, model and (for hosted providers) the API key.'
    })
  }
  const started = Date.now()
  const result = await callAI(
    [
      { role: 'system', content: 'You are a connection test. Reply with exactly: Global Digital School AI teacher is connected.' },
      { role: 'user', content: 'Connection test.' }
    ],
    { maxTokens: 40, temperature: 0 }
  )
  if (!result.ok) {
    return res.status(502).json({ ok: false, error: result.error, provider: result.provider, model: result.model })
  }
  logEvent(req.user.id, 'admin_ai_test', { provider: result.provider })
  res.json({ ok: true, provider: result.provider, model: result.model, reply: result.reply, elapsedMs: Date.now() - started })
})

adminRouter.get('/usage', (req, res) => {
  const days = Math.min(Number(req.query.days) || 30, 90)
  const since = new Date(Date.now() - days * 86400000).toISOString()
  const events = all(
    'SELECT event, COUNT(*) AS total FROM usage_events WHERE created_at >= ? GROUP BY event ORDER BY total DESC',
    [since]
  )
  const recent = all(
    `SELECT e.id, e.event, e.meta, e.created_at, u.full_name FROM usage_events e LEFT JOIN users u ON u.id = e.user_id
     WHERE e.created_at >= ? ORDER BY e.id DESC LIMIT 60`,
    [since]
  )
  res.json({
    days,
    events,
    recent: recent.map((row) => ({
      id: row.id,
      event: row.event,
      meta: parseJson(row.meta, null),
      createdAt: row.created_at,
      user: row.full_name
    }))
  })
})

// --- Instructor routes -----------------------------------------------------
instructorRouter.get('/courses', (req, res) => {
  const rows =
    req.user.role === 'admin'
      ? all(`${COURSE_SELECT} ORDER BY c.department_id, c.sort_order`)
      : all(`${COURSE_SELECT} WHERE c.instructor_id = ? ORDER BY c.department_id, c.sort_order`, [req.user.id])
  res.json({ courses: rows.map(mapAdminCourse) })
})

instructorRouter.get('/courses/:id', (req, res) => {
  const id = Number(req.params.id)
  const row = get(`${COURSE_SELECT} WHERE c.id = ?`, [id])
  if (!row) return notFound(res, 'course_not_found')
  if (req.user.role !== 'admin' && row.instructor_id !== req.user.id) return res.status(403).json({ error: 'not_your_course' })
  const lessons = all('SELECT id, title, position, duration_min, is_published FROM lessons WHERE course_id = ? ORDER BY position', [id])
  res.json({
    course: mapAdminCourse(row),
    lessons: lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      position: lesson.position,
      durationMin: lesson.duration_min,
      isPublished: !!lesson.is_published
    }))
  })
})

instructorRouter.patch('/lessons/:id', (req, res) => {
  const lesson = loadOwnedLesson(req, res)
  if (!lesson) return
  updateLesson(req, res, lesson)
})

instructorRouter.get('/courses/:id/students', (req, res) => {
  const courseId = Number(req.params.id)
  const course = get('SELECT * FROM courses WHERE id = ?', [courseId])
  if (!course) return notFound(res, 'course_not_found')
  if (req.user.role !== 'admin' && course.instructor_id !== req.user.id) return res.status(403).json({ error: 'not_your_course' })
  const rows = all(
    `SELECT u.id, u.full_name, u.email, u.country, u.language, e.enrolled_at
     FROM enrollments e JOIN users u ON u.id = e.user_id WHERE e.course_id = ? ORDER BY e.enrolled_at DESC`,
    [courseId]
  )
  res.json({
    course: { id: course.id, title: course.title },
    students: rows.map((row) => {
      const progress = courseProgress(row.id, courseId)
      return {
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        country: row.country,
        language: row.language,
        enrolledAt: row.enrolled_at,
        progress: progress.percent,
        lessonsCompleted: progress.completedLessons,
        totalLessons: progress.totalLessons
      }
    })
  })
})

instructorRouter.get('/attempts', (req, res) => {
  const rows =
    req.user.role === 'admin'
      ? all(
          `SELECT a.id, a.score, a.max_score, a.passed, a.submitted_at, u.full_name AS student, c.title AS course
           FROM exam_attempts a JOIN users u ON u.id = a.user_id JOIN exams e ON e.id = a.exam_id JOIN courses c ON c.id = e.course_id
           WHERE a.submitted_at IS NOT NULL ORDER BY a.id DESC LIMIT 60`
        )
      : all(
          `SELECT a.id, a.score, a.max_score, a.passed, a.submitted_at, u.full_name AS student, c.title AS course
           FROM exam_attempts a JOIN users u ON u.id = a.user_id JOIN exams e ON e.id = a.exam_id JOIN courses c ON c.id = e.course_id
           WHERE a.submitted_at IS NOT NULL AND c.instructor_id = ? ORDER BY a.id DESC LIMIT 60`,
          [req.user.id]
        )
  res.json({
    attempts: rows.map((row) => ({
      id: row.id,
      student: row.student,
      course: row.course,
      score: row.score,
      maxScore: row.max_score,
      percent: row.max_score ? Math.round((row.score / row.max_score) * 100) : 0,
      passed: !!row.passed,
      submittedAt: row.submitted_at
    }))
  })
})

export { adminRouter, instructorRouter }
