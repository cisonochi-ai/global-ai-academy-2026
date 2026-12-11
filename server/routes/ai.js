import { Router } from 'express'
import { all, get, getSetting, logEvent, nowIso, run } from '../db.js'
import { attachUser, requireAuth } from '../auth.js'
import { badRequest, notFound, rateLimit } from '../util.js'
import { aiStatus, callAI, offlineStudyGuide, teacherSystemPrompt } from '../ai.js'

const router = Router()
router.use(attachUser)

const MODES = {
  teach: 'Teach the current topic step by step, with an example and a comprehension check.',
  explain: 'Re-explain the same idea in a simpler way, with a different analogy and smaller steps.',
  example: 'Give one worked practical example, then ask the student to reproduce a smaller version.',
  practice: 'Generate 3 practice questions of increasing difficulty. Do not give the answers yet.',
  evaluate: 'Evaluate the student answer honestly: what is correct, what is missing, what to improve, and a score out of 10.',
  next: 'Recommend the next lesson or skill to study and explain why, based on the progress information.'
}

router.get('/status', (req, res) => {
  res.json({ ...aiStatus(), modes: Object.keys(MODES) })
})

router.get('/conversations', requireAuth, (req, res) => {
  const rows = all(
    `SELECT c.*, co.title AS course_title, co.slug AS course_slug, l.title AS lesson_title,
       (SELECT COUNT(*) FROM ai_messages m WHERE m.conversation_id = c.id) AS message_count
     FROM ai_conversations c
     LEFT JOIN courses co ON co.id = c.course_id
     LEFT JOIN lessons l ON l.id = c.lesson_id
     WHERE c.user_id = ? ORDER BY c.updated_at DESC LIMIT 40`,
    [req.user.id]
  )
  res.json({
    conversations: rows.map((row) => ({
      id: row.id,
      title: row.title,
      courseSlug: row.course_slug,
      courseTitle: row.course_title,
      lessonTitle: row.lesson_title,
      messageCount: Number(row.message_count || 0),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }))
  })
})

router.get('/conversations/:id', requireAuth, (req, res) => {
  const conversation = get('SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?', [
    req.params.id,
    req.user.id
  ])
  if (!conversation) return notFound(res, 'conversation_not_found')
  const messages = all('SELECT id, role, content, source, created_at FROM ai_messages WHERE conversation_id = ? ORDER BY id', [
    conversation.id
  ])
  const course = conversation.course_id ? get('SELECT title, slug FROM courses WHERE id = ?', [conversation.course_id]) : null
  res.json({
    conversation: {
      id: conversation.id,
      title: conversation.title,
      courseTitle: course?.title ?? null,
      courseSlug: course?.slug ?? null,
      messages: messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        source: message.source,
        createdAt: message.created_at
      }))
    }
  })
})

router.delete('/conversations/:id', requireAuth, (req, res) => {
  const conversation = get('SELECT id FROM ai_conversations WHERE id = ? AND user_id = ?', [
    req.params.id,
    req.user.id
  ])
  if (!conversation) return notFound(res, 'conversation_not_found')
  run('DELETE FROM ai_messages WHERE conversation_id = ?', [conversation.id])
  run('DELETE FROM ai_conversations WHERE id = ?', [conversation.id])
  res.json({ ok: true })
})

/**
 * Main teaching endpoint. When no model is connected it returns HTTP 503 with
 * a curriculum-based study guide explicitly labelled as NOT AI output, so the
 * platform never pretends AI is available.
 */
router.post('/chat', requireAuth, async (req, res) => {
  const limit = rateLimit(`ai:${req.user.id}`, 20, 60_000)
  if (!limit.allowed) return res.status(429).json({ error: 'ai_rate_limited', retryAfter: limit.retryAfter })

  const { message, courseSlug, lessonId, conversationId, mode = 'teach', language } = req.body || {}
  const text = String(message || '').trim()
  if (!text) return badRequest(res, 'message_required')
  if (text.length > 4000) return badRequest(res, 'message_too_long')
  const selectedMode = MODES[mode] ? mode : 'teach'

  const course = courseSlug ? get('SELECT * FROM courses WHERE slug = ?', [courseSlug]) : null
  const lesson = lessonId ? get('SELECT * FROM lessons WHERE id = ?', [lessonId]) : null
  const studentLanguage = language || req.user.language || getSetting('default_language', 'en')
  const progress = course
    ? {
        lessons: Number(get('SELECT COUNT(*) AS c FROM lessons WHERE course_id = ? AND is_published = 1', [course.id])?.c || 0),
        done: Number(
          get('SELECT COUNT(*) AS c FROM lesson_progress WHERE user_id = ? AND course_id = ?', [req.user.id, course.id])?.c || 0
        )
      }
    : null

  let conversation = conversationId
    ? get('SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?', [conversationId, req.user.id])
    : null
  if (!conversation) {
    const { lastInsertRowid } = run(
      'INSERT INTO ai_conversations (user_id, course_id, lesson_id, title, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        req.user.id,
        course?.id ?? null,
        lesson?.id ?? null,
        text.slice(0, 80),
        studentLanguage,
        nowIso(),
        nowIso()
      ]
    )
    conversation = get('SELECT * FROM ai_conversations WHERE id = ?', [lastInsertRowid])
  }

  run('INSERT INTO ai_messages (conversation_id, role, content, source, created_at) VALUES (?, ?, ?, ?, ?)', [
    conversation.id,
    'user',
    text,
    'student',
    nowIso()
  ])

  const history = all('SELECT role, content FROM ai_messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 12', [
    conversation.id
  ]).reverse()

  const systemPrompt = teacherSystemPrompt({
    courseTitle: course?.title,
    lessonTitle: lesson?.title,
    level: course?.level || 'beginner',
    language: studentLanguage,
    studentName: req.user.full_name,
    courseTopics: course ? JSON.parse(course.topics || '[]') : []
  })

  const messages = [
    { role: 'system', content: systemPrompt },
    ...(progress
      ? [
          {
            role: 'system',
            content: `Student progress in this course: ${progress.done} of ${progress.lessons} lessons completed.`
          }
        ]
      : []),
    ...history,
    { role: 'system', content: `Instruction for this turn: ${MODES[selectedMode]}` }
  ]

  const result = await callAI(messages)

  if (!result.ok) {
    const guide = offlineStudyGuide({
      course,
      lesson,
      question: text,
      language: studentLanguage
    })
    const notice = {
      role: 'assistant',
      content: guide.text,
      source: 'curriculum'
    }
    run('INSERT INTO ai_messages (conversation_id, role, content, source, created_at) VALUES (?, ?, ?, ?, ?)', [
      conversation.id,
      notice.role,
      notice.content,
      notice.source,
      nowIso()
    ])
    run('UPDATE ai_conversations SET updated_at = ? WHERE id = ?', [nowIso(), conversation.id])
    logEvent(req.user.id, 'ai_not_configured', { reason: result.reason || result.error })
    return res.status(503).json({
      error: result.error,
      reason: result.reason || null,
      provider: result.provider,
      conversationId: conversation.id,
      reply: notice.content,
      source: 'curriculum',
      notice:
        'No AI model is connected, so this is a curriculum study guide generated from the school’s own lesson data — not AI output. An administrator can connect a provider in the admin dashboard.',
      studyGuide: guide
    })
  }

  run('INSERT INTO ai_messages (conversation_id, role, content, source, created_at) VALUES (?, ?, ?, ?, ?)', [
    conversation.id,
    'assistant',
    result.reply,
    'ai',
    nowIso()
  ])
  run('UPDATE ai_conversations SET updated_at = ? WHERE id = ?', [nowIso(), conversation.id])
  logEvent(req.user.id, 'ai_chat', { provider: result.provider, mode: selectedMode })

  res.json({
    conversationId: conversation.id,
    reply: result.reply,
    source: 'ai',
    provider: result.provider,
    model: result.model
  })
})

/** Optional spoken explanation endpoint: returns text the browser can speak. */
router.post('/speak', requireAuth, (req, res) => {
  const text = String(req.body?.text || '').slice(0, 1200)
  if (!text) return badRequest(res, 'text_required')
  res.json({
    text,
    language: req.body?.language || req.user.language || 'en',
    note: 'Speech synthesis runs in the browser Web Speech API (free, no provider required).'
  })
})

export default router
