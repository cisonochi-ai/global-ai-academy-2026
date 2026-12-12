import { Router } from 'express'
import { all, get, getSetting, logEvent, nowIso, run } from '../db.js'
import { attachUser, requireAuth } from '../auth.js'
import { badRequest, notFound, rateLimit } from '../util.js'
import { aiStatus, callAI } from '../ai.js'
import {
  ROBOT_MODES,
  buildCurriculumDemo,
  detectSubject,
  gradeAnswerOffline,
  practiceRubric,
  robotAnswer,
  robotSystemPrompt,
  simulationFor
} from '../robot.js'

const router = Router()
router.use(attachUser)

function loadCourse(courseSlug, lessonId) {
  const lesson = lessonId ? get('SELECT * FROM lessons WHERE id = ?', [lessonId]) : null
  const slug = courseSlug || (lesson ? get('SELECT slug FROM courses WHERE id = ?', [lesson.course_id])?.slug : null)
  const course = slug ? get('SELECT * FROM courses WHERE slug = ?', [slug]) : null
  if (!course) return { course: null, lesson, lessonList: [] }
  const department = get('SELECT title, slug, color, icon FROM departments WHERE id = ?', [course.department_id])
  const enriched = {
    ...course,
    topics: JSON.parse(course.topics || '[]'),
    outcomes: JSON.parse(course.outcomes || '[]'),
    department_title: department?.title,
    department_slug: department?.slug
  }
  const lessonList = all(
    'SELECT id, title, position, duration_min FROM lessons WHERE course_id = ? AND is_published = 1 ORDER BY position',
    [course.id]
  ).map((row) => ({ id: row.id, title: row.title, position: row.position, durationMin: row.duration_min }))
  const selected = lesson && lesson.course_id === course.id
    ? { ...lesson, objectives: JSON.parse(lesson.objectives || '[]') }
    : null
  return { course: enriched, lesson: selected, lessonList, department }
}

router.get('/status', (req, res) => {
  const status = aiStatus()
  res.json({
    ...status,
    modes: Object.keys(ROBOT_MODES),
    simulations: ['catering', 'math', 'code', 'network', 'steps'],
    voice: {
      recognition: 'browser_web_speech_api',
      synthesis: 'browser_speech_synthesis',
      note: 'Voice input and spoken replies run in the browser Web Speech API — free, no key, and no audio ever leaves the device.'
    }
  })
})

/** Course + lesson context for the robot, including the section the student is reading. */
router.get('/context', (req, res) => {
  const { courseSlug, lessonId } = req.query
  const { course, lesson, lessonList, department } = loadCourse(courseSlug, lessonId ? Number(lessonId) : null)
  if (!course) return notFound(res, 'course_not_found')
  const subject = detectSubject(course, lesson)
  res.json({
    course: {
      slug: course.slug,
      title: course.title,
      level: course.level,
      department: department ? { title: department.title, slug: department.slug, color: department.color, icon: department.icon } : null
    },
    lesson: lesson ? { id: lesson.id, title: lesson.title, position: lesson.position, objectives: lesson.objectives } : null,
    outline: lessonList,
    subject,
    simulation: simulationFor(subject),
    ai: aiStatus()
  })
})

/**
 * The robot's teaching endpoint. Always returns a usable answer:
 *   source = "ai"         → a connected model answered
 *   source = "curriculum" → labelled, lesson-grounded answer (no model connected)
 */
router.post('/ask', requireAuth, async (req, res) => {
  const limit = rateLimit(`robot:${req.user.id}`, 40, 60_000)
  if (!limit.allowed) return res.status(429).json({ error: 'robot_rate_limited', retryAfter: limit.retryAfter })

  const { courseSlug, lessonId, message, selection, mode = 'teach', level, language, sessionId } = req.body || {}
  const question = String(message || '').trim()
  const selectedText = String(selection || '').trim().slice(0, 1500)
  if (!question && !selectedText) return badRequest(res, 'message_required')
  if (question.length > 4000) return badRequest(res, 'message_too_long')

  const { course, lesson, lessonList } = loadCourse(courseSlug, lessonId ? Number(lessonId) : null)
  const studentLanguage = language || req.user.language || getSetting('default_language', 'en')

  let session = sessionId
    ? get('SELECT * FROM robot_sessions WHERE id = ? AND user_id = ?', [sessionId, req.user.id])
    : null
  if (!session) {
    const { lastInsertRowid } = run(
      `INSERT INTO robot_sessions (user_id, course_id, lesson_id, level, language, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        course?.id ?? null,
        lesson?.id ?? null,
        level || course?.level || 'beginner',
        studentLanguage,
        nowIso(),
        nowIso()
      ]
    )
    session = get('SELECT * FROM robot_sessions WHERE id = ?', [lastInsertRowid])
  }

  const history = all(
    'SELECT role, content FROM robot_messages WHERE session_id = ? ORDER BY id DESC LIMIT 10',
    [session.id]
  ).reverse()

  const studentQuestion = question || 'Explain the passage I selected.'

  run(
    'INSERT INTO robot_messages (session_id, role, content, source, demo, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [session.id, 'user', studentQuestion, 'student', null, nowIso()]
  )

  const answer = await robotAnswer({
    course,
    lesson,
    lessonList,
    question: studentQuestion,
    selection: selectedText,
    mode,
    level: level || session.level,
    language: studentLanguage,
    studentName: req.user.full_name,
    history
  })

  run(
    'INSERT INTO robot_messages (session_id, role, content, source, demo, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [session.id, 'assistant', answer.reply, answer.source, answer.demo ? JSON.stringify(answer.demo) : null, nowIso()]
  )
  run('UPDATE robot_sessions SET updated_at = ?, lesson_id = ? WHERE id = ?', [nowIso(), lesson?.id ?? session.lesson_id, session.id])
  logEvent(req.user.id, answer.source === 'ai' ? 'robot_ai_answer' : 'robot_curriculum_answer', {
    mode: answer.mode,
    subject: answer.subject,
    demo: !!answer.demo
  })

  res.json({
    sessionId: session.id,
    reply: answer.reply,
    demo: answer.demo || null,
    source: answer.source,
    provider: answer.provider || null,
    model: answer.model || null,
    subject: answer.subject,
    simulation: simulationFor(answer.subject),
    notice: answer.notice || null,
    providerError: answer.providerError || null,
    language: studentLanguage
  })
})

/** A demonstration on demand ("show me how"), with an optional practice task. */
router.post('/demonstrate', requireAuth, async (req, res) => {
  const { courseSlug, lessonId, topic, language } = req.body || {}
  const { course, lesson, lessonList } = loadCourse(courseSlug, lessonId ? Number(lessonId) : null)
  const subject = detectSubject(course, lesson)
  const question = String(topic || `Demonstrate step by step how to do this in "${lesson?.title || course?.title || 'this course'}".`)

  const answer = await robotAnswer({
    course,
    lesson,
    lessonList,
    question,
    selection: '',
    mode: 'demonstrate',
    level: course?.level,
    language: language || req.user.language,
    studentName: req.user.full_name,
    history: []
  })

  res.json({
    reply: answer.reply,
    demo: answer.demo || buildCurriculumDemo({ course, lesson, lessonList, question, subject, mode: 'demonstrate' }),
    source: answer.source,
    subject,
    simulation: simulationFor(subject),
    notice: answer.notice || null
  })
})

/** Grade a practice answer. Uses the model when available, rubric otherwise. */
router.post('/check', requireAuth, async (req, res) => {
  const limit = rateLimit(`robot-check:${req.user.id}`, 40, 60_000)
  if (!limit.allowed) return res.status(429).json({ error: 'robot_rate_limited', retryAfter: limit.retryAfter })

  const { courseSlug, lessonId, question, answer, language } = req.body || {}
  const studentAnswer = String(answer || '').trim()
  if (!studentAnswer) return badRequest(res, 'answer_required')

  const { course, lesson, lessonList } = loadCourse(courseSlug, lessonId ? Number(lessonId) : null)
  const subject = detectSubject(course, lesson)
  const rubric = practiceRubric({ lesson, subject })
  const task = String(question || rubric.question)

  const status = aiStatus()
  if (status.configured) {
    const messages = [
      {
        role: 'system',
        content: robotSystemPrompt({
          course,
          lesson,
          lessonList,
          selection: '',
          level: course?.level,
          language: language || req.user.language,
          studentName: req.user.full_name,
          subject
        })
      },
      {
        role: 'user',
        content: `Task: ${task}\n\nStudent answer: ${studentAnswer}\n\nGrade this answer. Reply as JSON: {"reply":"feedback with what is right, what is missing, the corrected answer and a score out of 10","demo":null}`
      }
    ]
    const result = await callAI(messages, { maxTokens: 700 })
    if (result.ok) {
      let reply = result.reply
      let score = null
      const match = reply.match(/(\d{1,2})\s*(?:\/\s*10|out of 10)/i)
      if (match) score = Math.max(0, Math.min(10, Number(match[1])))
      try {
        const parsed = JSON.parse(reply.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim())
        if (parsed.reply) reply = String(parsed.reply)
      } catch {
        /* plain text feedback is fine */
      }
      logEvent(req.user.id, 'robot_answer_checked', { source: 'ai', subject })
      return res.json({
        reply,
        score,
        source: 'ai',
        provider: result.provider,
        expected: rubric.expected,
        objectives: rubric.objectives
      })
    }
  }

  const graded = gradeAnswerOffline({ expected: rubric.expected, answer: studentAnswer, lesson })
  logEvent(req.user.id, 'robot_answer_checked', { source: 'curriculum', subject, score: graded.score })
  res.json({
    reply: `${graded.feedback}${graded.missing.length ? `\n\nIdeas to include next time: ${graded.missing.join(', ')}.` : ''}${rubric.objectives.length ? `\n\nWhat this lesson expects:\n• ${rubric.objectives.join('\n• ')}` : ''}`,
    score: graded.score,
    verdict: graded.verdict,
    missing: graded.missing,
    source: 'curriculum',
    expected: rubric.expected,
    objectives: rubric.objectives,
    notice: 'Graded against this lesson’s own objectives — no AI model is connected, so this is a rubric check rather than model judgement.'
  })
})

/** Learning history for this student's robot sessions. */
router.get('/sessions', requireAuth, (req, res) => {
  const rows = all(
    `SELECT s.id, s.created_at, s.updated_at, c.title AS course_title, c.slug AS course_slug, l.title AS lesson_title,
       (SELECT COUNT(*) FROM robot_messages m WHERE m.session_id = s.id) AS message_count
     FROM robot_sessions s
     LEFT JOIN courses c ON c.id = s.course_id
     LEFT JOIN lessons l ON l.id = s.lesson_id
     WHERE s.user_id = ? ORDER BY s.updated_at DESC LIMIT 25`,
    [req.user.id]
  )
  res.json({
    sessions: rows.map((row) => ({
      id: row.id,
      courseSlug: row.course_slug,
      courseTitle: row.course_title,
      lessonTitle: row.lesson_title,
      messageCount: Number(row.message_count || 0),
      updatedAt: row.updated_at
    }))
  })
})

router.get('/sessions/:id', requireAuth, (req, res) => {
  const session = get('SELECT * FROM robot_sessions WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
  if (!session) return notFound(res, 'session_not_found')
  const messages = all(
    'SELECT id, role, content, source, demo, created_at FROM robot_messages WHERE session_id = ? ORDER BY id',
    [session.id]
  )
  res.json({
    session: { id: session.id, lessonId: session.lesson_id, language: session.language },
    messages: messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      source: message.source,
      demo: message.demo ? JSON.parse(message.demo) : null,
      createdAt: message.created_at
    }))
  })
})

export default router
