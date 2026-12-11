import { Router } from 'express'
import { all, get, getSetting, parseJson } from '../db.js'
import { aiStatus } from '../ai.js'
import { platformSettings } from '../util.js'
import { courseProgress, nextLessonFor, completedLessonIds } from '../learning.js'

const router = Router()

const COURSE_FIELDS = `
  c.id, c.slug, c.title, c.level, c.tier, c.summary, c.duration_hours, c.topics, c.outcomes,
  c.is_published, c.instructor_id, c.created_at,
  d.id AS department_id, d.slug AS department_slug, d.title AS department_title,
  d.color AS department_color, d.icon AS department_icon,
  (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.is_published = 1) AS lesson_count,
  (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count,
  (SELECT COUNT(*) FROM exam_questions q JOIN exams x ON x.id = q.exam_id WHERE x.course_id = c.id) AS question_count
`

export function mapCourse(row, userId = null) {
  if (!row) return null
  const progress = courseProgress(userId, row.id)
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    level: row.level,
    tier: row.tier,
    summary: row.summary,
    durationHours: row.duration_hours,
    topics: parseJson(row.topics, []),
    outcomes: parseJson(row.outcomes, []),
    isPublished: !!row.is_published,
    instructorId: row.instructor_id,
    createdAt: row.created_at,
    lessonCount: Number(row.lesson_count || 0),
    studentCount: Number(row.student_count || 0),
    questionCount: Number(row.question_count || 0),
    department: {
      id: row.department_id,
      slug: row.department_slug,
      title: row.department_title,
      color: row.department_color,
      icon: row.department_icon
    },
    progress
  }
}

router.get('/settings', (req, res) => {
  res.json({
    ...platformSettings(),
    ai: aiStatus(),
    version: '1.0.0'
  })
})

router.get('/departments', (req, res) => {
  const rows = all(
    `SELECT d.*,
       (SELECT COUNT(*) FROM courses c WHERE c.department_id = d.id AND c.is_published = 1) AS course_count,
       (SELECT COUNT(*) FROM courses c WHERE c.department_id = d.id AND c.tier = 'free' AND c.is_published = 1) AS free_course_count
     FROM departments d WHERE d.is_active = 1 ORDER BY d.sort_order, d.title`
  )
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
      courseCount: Number(row.course_count || 0),
      freeCourseCount: Number(row.free_course_count || 0)
    }))
  })
})

router.get('/departments/:slug', (req, res) => {
  const department = get('SELECT * FROM departments WHERE slug = ? AND is_active = 1', [req.params.slug])
  if (!department) return res.status(404).json({ error: 'department_not_found' })
  const courses = all(
    `SELECT ${COURSE_FIELDS} FROM courses c JOIN departments d ON d.id = c.department_id
     WHERE c.department_id = ? AND c.is_published = 1 ORDER BY c.sort_order, c.title`,
    [department.id]
  )
  res.json({
    department: {
      id: department.id,
      slug: department.slug,
      code: department.code,
      title: department.title,
      tagline: department.tagline,
      description: department.description,
      icon: department.icon,
      color: department.color
    },
    courses: courses.map((row) => mapCourse(row, req.user?.id ?? null))
  })
})

router.get('/courses', (req, res) => {
  const { search = '', department = '', level = '', tier = '', limit = '200' } = req.query
  const clauses = ['c.is_published = 1', 'd.is_active = 1']
  const params = []
  if (search) {
    clauses.push('(LOWER(c.title) LIKE ? OR LOWER(c.summary) LIKE ? OR LOWER(c.topics) LIKE ?)')
    const term = `%${String(search).toLowerCase()}%`
    params.push(term, term, term)
  }
  if (department) {
    clauses.push('d.slug = ?')
    params.push(String(department))
  }
  if (level) {
    clauses.push('c.level = ?')
    params.push(String(level))
  }
  if (tier) {
    clauses.push('c.tier = ?')
    params.push(String(tier))
  }
  const rows = all(
    `SELECT ${COURSE_FIELDS} FROM courses c JOIN departments d ON d.id = c.department_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY d.sort_order, c.sort_order, c.title LIMIT ?`,
    [...params, Math.min(Number(limit) || 200, 500)]
  )
  res.json({ courses: rows.map((row) => mapCourse(row, req.user?.id ?? null)), total: rows.length })
})

export function courseDetail(req, res) {
  const row = get(
    `SELECT ${COURSE_FIELDS} FROM courses c JOIN departments d ON d.id = c.department_id WHERE c.slug = ?`,
    [req.params.slug]
  )
  if (!row) return res.status(404).json({ error: 'course_not_found' })

  const lessons = all(
    'SELECT id, title, position, duration_min, objectives, exercise FROM lessons WHERE course_id = ? AND is_published = 1 ORDER BY position',
    [row.id]
  )
  const exam = get('SELECT id, title, instructions, pass_score, duration_min FROM exams WHERE course_id = ? AND is_published = 1', [row.id])
  const questionCount = exam ? Number(get('SELECT COUNT(*) AS c FROM exam_questions WHERE exam_id = ?', [exam.id])?.c || 0) : 0
  const userId = req.user?.id ?? null
  const enrollment = userId ? get('SELECT * FROM enrollments WHERE user_id = ? AND course_id = ?', [userId, row.id]) : null
  const lastAttempt =
    userId && exam
      ? get('SELECT * FROM exam_attempts WHERE user_id = ? AND exam_id = ? ORDER BY id DESC LIMIT 1', [userId, exam.id])
      : null
  const certificate = userId
    ? get("SELECT * FROM certificates WHERE user_id = ? AND course_id = ? AND status = 'issued'", [userId, row.id])
    : null

  res.json({
    course: mapCourse(row, userId),
    lessons: lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      position: lesson.position,
      durationMin: lesson.duration_min,
      objectives: parseJson(lesson.objectives, []),
      exercise: lesson.exercise
    })),
    exam: exam
      ? {
          id: exam.id,
          title: exam.title,
          instructions: exam.instructions,
          passScore: exam.pass_score,
          durationMin: exam.duration_min,
          questionCount
        }
      : null,
    enrolled: !!enrollment,
    completedLessonIds: completedLessonIds(userId, row.id),
    nextLesson: nextLessonFor(userId, row.id),
    lastAttempt: lastAttempt
      ? {
          id: lastAttempt.id,
          score: lastAttempt.score,
          maxScore: lastAttempt.max_score,
          passed: !!lastAttempt.passed,
          submittedAt: lastAttempt.submitted_at
        }
      : null,
    certificate: certificate
      ? { code: certificate.code, issuedAt: certificate.issued_at, grade: certificate.grade, status: certificate.status }
      : null
  })
}

router.get('/courses/:slug', courseDetail)

export function lessonDetail(req, res) {
  const lesson = get('SELECT * FROM lessons WHERE id = ? AND is_published = 1', [req.params.id])
  if (!lesson) return res.status(404).json({ error: 'lesson_not_found' })
  const course = get(
    `SELECT c.*, d.title AS department_title, d.slug AS department_slug, d.color AS department_color
     FROM courses c JOIN departments d ON d.id = c.department_id WHERE c.id = ?`,
    [lesson.course_id]
  )
  const userId = req.user?.id ?? null
  const completed = userId
    ? !!get('SELECT id FROM lesson_progress WHERE user_id = ? AND lesson_id = ?', [userId, lesson.id])
    : false
  const siblings = all(
    'SELECT id, title, position, duration_min FROM lessons WHERE course_id = ? AND is_published = 1 ORDER BY position',
    [lesson.course_id]
  )
  const index = siblings.findIndex((sibling) => sibling.id === lesson.id)

  res.json({
    lesson: {
      id: lesson.id,
      title: lesson.title,
      position: lesson.position,
      durationMin: lesson.duration_min,
      objectives: parseJson(lesson.objectives, []),
      content: lesson.content,
      exercise: lesson.exercise
    },
    course: {
      id: course.id,
      slug: course.slug,
      title: course.title,
      level: course.level,
      tier: course.tier,
      department: { title: course.department_title, slug: course.department_slug, color: course.department_color },
      topics: parseJson(course.topics, [])
    },
    completed,
    progress: courseProgress(userId, course.id),
    prevLesson: index > 0 ? siblings[index - 1] : null,
    nextLesson: index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null,
    lessons: siblings
  })
}

router.get('/lessons/:id', lessonDetail)

router.get('/announcements', (req, res) => {
  const rows = all(
    `SELECT a.id, a.title, a.body, a.audience, a.created_at, u.full_name AS author_name
     FROM announcements a LEFT JOIN users u ON u.id = a.author_id
     WHERE a.is_published = 1 ORDER BY a.created_at DESC LIMIT 12`
  )
  res.json({
    announcements: rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      audience: row.audience,
      author: row.author_name || 'Global Digital School',
      createdAt: row.created_at
    }))
  })
})

router.get('/certificates/verify/:code', (req, res) => {
  const certificate = get('SELECT * FROM certificates WHERE code = ?', [req.params.code.trim()])
  if (!certificate) return res.status(404).json({ valid: false, error: 'certificate_not_found' })
  const user = get('SELECT full_name FROM users WHERE id = ?', [certificate.user_id])
  res.json({
    valid: certificate.status === 'issued',
    certificate: {
      code: certificate.code,
      studentName: certificate.student_name,
      courseTitle: certificate.course_title,
      grade: certificate.grade,
      issuedAt: certificate.issued_at,
      status: certificate.status,
      signatory: getSetting('certificate_signatory', 'Global Digital School Academic Office'),
      note: getSetting('certificate_note', ''),
      holder: user?.full_name || certificate.student_name,
      platform: getSetting('platform_name', 'Global Digital School')
    }
  })
})

export default router
