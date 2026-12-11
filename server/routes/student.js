import { Router } from 'express'
import { all, get, getSetting, logEvent, nowIso, run } from '../db.js'
import {
  attachUser,
  createSession,
  destroySession,
  hashPassword,
  publicUser,
  requireAuth,
  sessionCookie,
  clearCookie,
  verifyPassword
} from '../auth.js'
import {
  badRequest,
  enabledLanguages,
  isEmail,
  issueCertificate,
  LANGUAGE_CODES,
  notFound,
  rateLimit,
  platformSettings
} from '../util.js'
import {
  completedLessonIds,
  courseProgress,
  examForCourse,
  examQuestions,
  gradeAttempt,
  nextLessonFor,
  publicQuestions
} from '../learning.js'
import { mapCourse, courseDetail, lessonDetail } from './public.js'

const router = Router()

const AVATAR_COLORS = ['#14b88a', '#0ea5e9', '#6366f1', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444', '#10b981']

router.use(attachUser)

// Course and lesson detail are served under /api as well as /api/public, so a
// signed-in student gets their own enrolment, progress and certificate data
// (attachUser above fills req.user).
router.get('/courses/:slug', courseDetail)
router.get('/lessons/:id', lessonDetail)

function pickAvatar(seed) {
  let total = 0
  for (const char of String(seed)) total += char.charCodeAt(0)
  return AVATAR_COLORS[total % AVATAR_COLORS.length]
}

router.post('/auth/register', (req, res) => {
  const limit = rateLimit(`register:${req.ip}`, 10, 60_000)
  if (!limit.allowed) return res.status(429).json({ error: 'too_many_requests', retryAfter: limit.retryAfter })

  if ((getSetting('registration_open', '1') || '1') !== '1') {
    return res.status(403).json({ error: 'registration_closed' })
  }

  const { fullName, email, password, country = '', language = 'en' } = req.body || {}
  if (!fullName || String(fullName).trim().length < 3) return badRequest(res, 'invalid_full_name')
  if (!isEmail(email)) return badRequest(res, 'invalid_email')
  if (!password || String(password).length < 8) return badRequest(res, 'weak_password')
  const lang = enabledLanguages().includes(language) ? language : getSetting('default_language', 'en')

  const normalisedEmail = String(email).trim().toLowerCase()
  if (get('SELECT id FROM users WHERE email = ?', [normalisedEmail])) {
    return res.status(409).json({ error: 'email_in_use' })
  }

  const { lastInsertRowid } = run(
    `INSERT INTO users (email, password_hash, role, full_name, country, language, avatar_color, status, created_at)
     VALUES (?, ?, 'student', ?, ?, ?, ?, 'active', ?)`,
    [
      normalisedEmail,
      hashPassword(String(password)),
      String(fullName).trim(),
      String(country).trim() || null,
      lang,
      pickAvatar(normalisedEmail),
      nowIso()
    ]
  )

  const { token, expires } = createSession(lastInsertRowid)
  res.setHeader('Set-Cookie', sessionCookie(req, token, expires))
  logEvent(lastInsertRowid, 'student_registered', { language: lang })
  const user = get('SELECT * FROM users WHERE id = ?', [lastInsertRowid])
  res.status(201).json({ user: publicUser(user) })
})

router.post('/auth/login', (req, res) => {
  const limit = rateLimit(`login:${req.ip}`, 25, 60_000)
  if (!limit.allowed) return res.status(429).json({ error: 'too_many_requests', retryAfter: limit.retryAfter })

  const { email, password } = req.body || {}
  if (!isEmail(email) || !password) return badRequest(res, 'invalid_credentials')
  const user = get('SELECT * FROM users WHERE email = ?', [String(email).trim().toLowerCase()])
  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'invalid_credentials' })
  }
  if (user.status !== 'active') return res.status(403).json({ error: 'account_suspended' })

  const { token, expires } = createSession(user.id)
  res.setHeader('Set-Cookie', sessionCookie(req, token, expires))
  logEvent(user.id, 'login', { role: user.role })
  res.json({ user: publicUser(user) })
})

router.post('/auth/logout', (req, res) => {
  destroySession(req.sessionToken)
  res.setHeader('Set-Cookie', clearCookie())
  res.json({ ok: true })
})

router.get('/auth/me', (req, res) => {
  res.json({ user: publicUser(req.user) })
})

router.patch('/me', requireAuth, (req, res) => {
  const { fullName, country, language, bio, avatarColor } = req.body || {}
  if (fullName !== undefined && String(fullName).trim().length < 3) return badRequest(res, 'invalid_full_name')
  if (language !== undefined && !LANGUAGE_CODES.includes(language)) return badRequest(res, 'invalid_language')

  run(
    `UPDATE users SET full_name = COALESCE(?, full_name), country = COALESCE(?, country),
       language = COALESCE(?, language), bio = COALESCE(?, bio), avatar_color = COALESCE(?, avatar_color)
     WHERE id = ?`,
    [
      fullName !== undefined ? String(fullName).trim() : null,
      country !== undefined ? String(country).trim() : null,
      language !== undefined ? language : null,
      bio !== undefined ? String(bio).slice(0, 400) : null,
      avatarColor !== undefined ? String(avatarColor) : null,
      req.user.id
    ]
  )
  const user = get('SELECT * FROM users WHERE id = ?', [req.user.id])
  res.json({ user: publicUser(user) })
})

router.post('/me/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {}
  if (!verifyPassword(String(currentPassword || ''), req.user.password_hash)) {
    return res.status(403).json({ error: 'current_password_incorrect' })
  }
  if (!newPassword || String(newPassword).length < 8) return badRequest(res, 'weak_password')
  run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(String(newPassword)), req.user.id])
  run('DELETE FROM sessions WHERE user_id = ? AND token != ?', [req.user.id, req.sessionToken])
  logEvent(req.user.id, 'password_changed')
  res.json({ ok: true })
})

router.get('/dashboard', requireAuth, (req, res) => {
  const userId = req.user.id
  const enrollments = all(
    `SELECT e.*, c.slug, c.title, c.level, c.tier, c.duration_hours, d.title AS department_title,
       d.slug AS department_slug, d.color AS department_color
     FROM enrollments e JOIN courses c ON c.id = e.course_id JOIN departments d ON d.id = c.department_id
     WHERE e.user_id = ? AND c.is_published = 1 ORDER BY e.enrolled_at DESC`,
    [userId]
  )

  const learning = enrollments.map((row) => {
    const progress = courseProgress(userId, row.course_id)
    const exam = examForCourse(row.course_id)
    const attempt = exam
      ? get('SELECT * FROM exam_attempts WHERE user_id = ? AND exam_id = ? ORDER BY id DESC LIMIT 1', [userId, exam.id])
      : null
    const certificate = get(
      "SELECT * FROM certificates WHERE user_id = ? AND course_id = ? AND status = 'issued'",
      [userId, row.course_id]
    )
    return {
      courseId: row.course_id,
      slug: row.slug,
      title: row.title,
      level: row.level,
      tier: row.tier,
      durationHours: row.duration_hours,
      department: { title: row.department_title, slug: row.department_slug, color: row.department_color },
      progress,
      nextLesson: nextLessonFor(userId, row.course_id),
      lastAttempt: attempt
        ? { id: attempt.id, score: attempt.score, maxScore: attempt.max_score, passed: !!attempt.passed, submittedAt: attempt.submitted_at }
        : null,
      certificate: certificate ? { code: certificate.code, issuedAt: certificate.issued_at } : null,
      enrolledAt: row.enrolled_at
    }
  })

  const completedLessons = Number(
    get('SELECT COUNT(*) AS c FROM lesson_progress WHERE user_id = ?', [userId])?.c || 0
  )
  const certificates = all(
    "SELECT * FROM certificates WHERE user_id = ? AND status = 'issued' ORDER BY issued_at DESC",
    [userId]
  )
  const attempts = all(
    `SELECT a.*, c.title AS course_title, c.slug AS course_slug
     FROM exam_attempts a JOIN exams e ON e.id = a.exam_id JOIN courses c ON c.id = e.course_id
     WHERE a.user_id = ? ORDER BY a.id DESC LIMIT 8`,
    [userId]
  )
  const enrolledIds = new Set(enrollments.map((row) => row.course_id))
  const recommendedRows = all(
    `SELECT c.id, c.slug, c.title, c.level, c.tier, c.summary, c.duration_hours,
       d.title AS department_title, d.slug AS department_slug, d.color AS department_color,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.is_published = 1) AS lesson_count
     FROM courses c JOIN departments d ON d.id = c.department_id
     WHERE c.is_published = 1 ORDER BY (c.tier = 'free') DESC, c.sort_order LIMIT 40`
  )
  const recommended = recommendedRows
    .filter((row) => !enrolledIds.has(row.id))
    .slice(0, 6)
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      level: row.level,
      tier: row.tier,
      summary: row.summary,
      durationHours: row.duration_hours,
      lessonCount: Number(row.lesson_count || 0),
      department: { title: row.department_title, slug: row.department_slug, color: row.department_color }
    }))

  const bestScore = attempts.reduce((max, attempt) => {
    const percentage = attempt.max_score ? Math.round((attempt.score / attempt.max_score) * 100) : 0
    return Math.max(max, percentage)
  }, 0)

  res.json({
    stats: {
      enrolledCourses: enrollments.length,
      completedLessons,
      certificates: certificates.length,
      attempts: Number(get('SELECT COUNT(*) AS c FROM exam_attempts WHERE user_id = ?', [userId])?.c || 0),
      bestScore
    },
    learning,
    certificates: certificates.map((certificate) => ({
      code: certificate.code,
      courseTitle: certificate.course_title,
      studentName: certificate.student_name,
      grade: certificate.grade,
      issuedAt: certificate.issued_at,
      status: certificate.status
    })),
    attempts: attempts.map((attempt) => ({
      id: attempt.id,
      courseTitle: attempt.course_title,
      courseSlug: attempt.course_slug,
      score: attempt.score,
      maxScore: attempt.max_score,
      percentage: attempt.max_score ? Math.round((attempt.score / attempt.max_score) * 100) : 0,
      passed: !!attempt.passed,
      submittedAt: attempt.submitted_at
    })),
    recommended
  })
})

router.post('/courses/:slug/enroll', requireAuth, (req, res) => {
  const course = get('SELECT * FROM courses WHERE slug = ? AND is_published = 1', [req.params.slug])
  if (!course) return notFound(res, 'course_not_found')
  const existing = get('SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?', [req.user.id, course.id])
  if (!existing) {
    run('INSERT INTO enrollments (user_id, course_id, enrolled_at) VALUES (?, ?, ?)', [
      req.user.id,
      course.id,
      nowIso()
    ])
    logEvent(req.user.id, 'course_enrolled', { courseId: course.id, slug: course.slug })
  }
  const firstLesson = get(
    'SELECT id FROM lessons WHERE course_id = ? AND is_published = 1 ORDER BY position LIMIT 1',
    [course.id]
  )
  res.status(201).json({
    enrolled: true,
    courseSlug: course.slug,
    firstLessonId: firstLesson?.id ?? null,
    progress: courseProgress(req.user.id, course.id)
  })
})

router.delete('/courses/:slug/enroll', requireAuth, (req, res) => {
  const course = get('SELECT * FROM courses WHERE slug = ?', [req.params.slug])
  if (!course) return notFound(res, 'course_not_found')
  run('DELETE FROM enrollments WHERE user_id = ? AND course_id = ?', [req.user.id, course.id])
  run('DELETE FROM lesson_progress WHERE user_id = ? AND course_id = ?', [req.user.id, course.id])
  logEvent(req.user.id, 'course_unenrolled', { courseId: course.id })
  res.json({ enrolled: false })
})

router.post('/lessons/:id/complete', requireAuth, (req, res) => {
  const lesson = get('SELECT * FROM lessons WHERE id = ?', [req.params.id])
  if (!lesson) return notFound(res, 'lesson_not_found')
  const enrolled = get('SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?', [
    req.user.id,
    lesson.course_id
  ])
  if (!enrolled) {
    run('INSERT INTO enrollments (user_id, course_id, enrolled_at) VALUES (?, ?, ?)', [
      req.user.id,
      lesson.course_id,
      nowIso()
    ])
  }
  const completed = req.body?.completed !== false
  if (completed) {
    const existing = get('SELECT id FROM lesson_progress WHERE user_id = ? AND lesson_id = ?', [req.user.id, lesson.id])
    if (!existing) {
      run('INSERT INTO lesson_progress (user_id, course_id, lesson_id, completed_at) VALUES (?, ?, ?, ?)', [
        req.user.id,
        lesson.course_id,
        lesson.id,
        nowIso()
      ])
    }
    run('UPDATE enrollments SET last_lesson_id = ? WHERE user_id = ? AND course_id = ?', [
      lesson.id,
      req.user.id,
      lesson.course_id
    ])
    logEvent(req.user.id, 'lesson_completed', { lessonId: lesson.id, courseId: lesson.course_id })
  } else {
    run('DELETE FROM lesson_progress WHERE user_id = ? AND lesson_id = ?', [req.user.id, lesson.id])
  }
  res.json({ completed, progress: courseProgress(req.user.id, lesson.course_id) })
})

router.get('/courses/:slug/exam', requireAuth, (req, res) => {
  const course = get('SELECT * FROM courses WHERE slug = ?', [req.params.slug])
  if (!course) return notFound(res, 'course_not_found')
  const exam = examForCourse(course.id)
  if (!exam) return notFound(res, 'exam_not_found')

  const progress = courseProgress(req.user.id, course.id)
  const attempts = all('SELECT * FROM exam_attempts WHERE user_id = ? AND exam_id = ? ORDER BY id DESC', [
    req.user.id,
    exam.id
  ])
  const inProgress = attempts.find((attempt) => !attempt.submitted_at) || null
  const unlocked = progress.complete || req.user.role === 'admin'

  res.json({
    exam: {
      id: exam.id,
      title: exam.title,
      instructions: exam.instructions,
      passScore: exam.pass_score,
      durationMin: exam.duration_min,
      courseSlug: course.slug,
      courseTitle: course.title
    },
    unlocked,
    lockReason: unlocked ? null : 'complete_all_lessons',
    progress,
    questions: unlocked ? publicQuestions(exam.id) : [],
    attempts: attempts
      .filter((attempt) => attempt.submitted_at)
      .map((attempt) => ({
        id: attempt.id,
        score: attempt.score,
        maxScore: attempt.max_score,
        percentage: attempt.max_score ? Math.round((attempt.score / attempt.max_score) * 100) : 0,
        passed: !!attempt.passed,
        submittedAt: attempt.submitted_at
      })),
    activeAttempt: inProgress
      ? { id: inProgress.id, startedAt: inProgress.started_at }
      : null
  })
})

router.post('/courses/:slug/exam/start', requireAuth, (req, res) => {
  const course = get('SELECT * FROM courses WHERE slug = ?', [req.params.slug])
  if (!course) return notFound(res, 'course_not_found')
  const exam = examForCourse(course.id)
  if (!exam) return notFound(res, 'exam_not_found')
  const progress = courseProgress(req.user.id, course.id)
  if (!progress.complete && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'complete_all_lessons', progress })
  }
  const active = get('SELECT * FROM exam_attempts WHERE user_id = ? AND exam_id = ? AND submitted_at IS NULL ORDER BY id DESC LIMIT 1', [
    req.user.id,
    exam.id
  ])
  if (active) return res.json({ attemptId: active.id, startedAt: active.started_at, resumed: true })
  const { lastInsertRowid } = run(
    'INSERT INTO exam_attempts (exam_id, user_id, started_at, max_score, answers) VALUES (?, ?, ?, ?, ?)',
    [
      exam.id,
      req.user.id,
      nowIso(),
      examQuestions(exam.id).reduce((sum, question) => sum + (Number(question.points) || 1), 0),
      JSON.stringify({})
    ]
  )
  logEvent(req.user.id, 'exam_started', { examId: exam.id })
  res.status(201).json({ attemptId: lastInsertRowid, startedAt: nowIso(), resumed: false })
})

router.post('/courses/:slug/exam/attempt', requireAuth, (req, res) => {
  const course = get('SELECT * FROM courses WHERE slug = ?', [req.params.slug])
  if (!course) return notFound(res, 'course_not_found')
  const exam = examForCourse(course.id)
  if (!exam) return notFound(res, 'exam_not_found')

  const progress = courseProgress(req.user.id, course.id)
  if (!progress.complete && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'complete_all_lessons', progress })
  }

  const answers = req.body?.answers
  if (!answers || typeof answers !== 'object') return badRequest(res, 'answers_required')

  const questions = examQuestions(exam.id)
  const result = gradeAttempt(questions, answers)
  const passed = result.percentage >= exam.pass_score

  const attemptId = req.body?.attemptId ? Number(req.body.attemptId) : null
  const existing = attemptId
    ? get('SELECT * FROM exam_attempts WHERE id = ? AND user_id = ?', [attemptId, req.user.id])
    : get(
        'SELECT * FROM exam_attempts WHERE user_id = ? AND exam_id = ? AND submitted_at IS NULL ORDER BY id DESC LIMIT 1',
        [req.user.id, exam.id]
      )

  const payload = {
    score: result.score,
    maxScore: result.maxScore,
    passed: passed ? 1 : 0,
    answers: JSON.stringify(answers),
    feedback: JSON.stringify(result.feedback)
  }

  let finalId
  if (existing) {
    run('UPDATE exam_attempts SET submitted_at = ?, score = ?, max_score = ?, passed = ?, answers = ?, feedback = ? WHERE id = ?', [
      nowIso(),
      payload.score,
      payload.maxScore,
      payload.passed,
      payload.answers,
      payload.feedback,
      existing.id
    ])
    finalId = existing.id
  } else {
    const { lastInsertRowid } = run(
      `INSERT INTO exam_attempts (exam_id, user_id, started_at, submitted_at, score, max_score, passed, answers, feedback)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [exam.id, req.user.id, nowIso(), nowIso(), payload.score, payload.maxScore, payload.passed, payload.answers, payload.feedback]
    )
    finalId = lastInsertRowid
  }

  let certificate = null
  if (passed) {
    certificate = issueCertificate({
      userId: req.user.id,
      courseId: course.id,
      studentName: req.user.full_name,
      courseTitle: course.title,
      grade: `${result.percentage}%`,
      issuedBy: getSetting('certificate_signatory', 'Global Digital School Academic Office')
    })
  }

  logEvent(req.user.id, 'exam_submitted', { examId: exam.id, percentage: result.percentage, passed })

  res.json({
    attemptId: finalId,
    score: result.score,
    maxScore: result.maxScore,
    percentage: result.percentage,
    passed,
    passScore: exam.pass_score,
    feedback: result.feedback,
    certificate: certificate
      ? { code: certificate.code, issuedAt: certificate.issued_at, grade: certificate.grade }
      : null
  })
})

router.get('/attempts/:id', requireAuth, (req, res) => {
  const attempt = get('SELECT * FROM exam_attempts WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
  if (!attempt) return notFound(res, 'attempt_not_found')
  const exam = get('SELECT * FROM exams WHERE id = ?', [attempt.exam_id])
  const course = exam ? get('SELECT title, slug FROM courses WHERE id = ?', [exam.course_id]) : null
  res.json({
    attempt: {
      id: attempt.id,
      score: attempt.score,
      maxScore: attempt.max_score,
      percentage: attempt.max_score ? Math.round((attempt.score / attempt.max_score) * 100) : 0,
      passed: !!attempt.passed,
      submittedAt: attempt.submitted_at,
      answers: JSON.parse(attempt.answers || '{}'),
      feedback: JSON.parse(attempt.feedback || '[]'),
      examTitle: exam?.title,
      courseTitle: course?.title,
      courseSlug: course?.slug
    }
  })
})

router.get('/certificates', requireAuth, (req, res) => {
  const rows = all("SELECT * FROM certificates WHERE user_id = ? ORDER BY issued_at DESC", [req.user.id])
  res.json({
    certificates: rows.map((certificate) => ({
      code: certificate.code,
      courseTitle: certificate.course_title,
      studentName: certificate.student_name,
      grade: certificate.grade,
      issuedAt: certificate.issued_at,
      issuedBy: certificate.issued_by,
      status: certificate.status
    }))
  })
})

router.get('/certificates/:code', requireAuth, (req, res) => {
  const certificate = get('SELECT * FROM certificates WHERE code = ? AND user_id = ?', [
    req.params.code,
    req.user.id
  ])
  if (!certificate) return notFound(res, 'certificate_not_found')
  res.json({
    certificate: {
      code: certificate.code,
      courseTitle: certificate.course_title,
      studentName: certificate.student_name,
      grade: certificate.grade,
      issuedAt: certificate.issued_at,
      issuedBy: certificate.issued_by,
      status: certificate.status,
      signatory: getSetting('certificate_signatory', 'Global Digital School Academic Office'),
      note: getSetting('certificate_note', ''),
      platform: platformSettings().platformName,
      verifyUrl: `/verify/${certificate.code}`
    }
  })
})

export { mapCourse }
export default router
