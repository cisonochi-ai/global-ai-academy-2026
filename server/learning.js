import { all, get, parseJson } from './db.js'

/** Normalises a stored option list. */
export function optionsOf(question) {
  return parseJson(question.options, []) || []
}

export function keywordsOf(question) {
  return parseJson(question.keywords, []) || []
}

/**
 * Grades a submitted attempt.
 * MCQ and true/false are graded exactly; written answers are graded on
 * keyword coverage (documented to students, and always reviewable by staff).
 */
export function gradeAttempt(questions, answers) {
  let score = 0
  let maxScore = 0
  const feedback = []

  for (const question of questions) {
    const points = Number(question.points) || 1
    maxScore += points
    const raw = answers?.[question.id] ?? answers?.[String(question.id)] ?? null

    if (question.type === 'written') {
      const text = String(raw ?? '').trim()
      const keywords = keywordsOf(question)
      const lower = text.toLowerCase()
      const matched = keywords.filter((keyword) => lower.includes(String(keyword).toLowerCase()))
      const ratio = keywords.length ? matched.length / keywords.length : text.length >= 120 ? 1 : 0
      let awarded = 0
      if (text.length >= 40) {
        if (ratio >= 0.6) awarded = points
        else if (ratio >= 0.3) awarded = Math.round(points * 0.5 * 2) / 2
      }
      score += awarded
      feedback.push({
        questionId: question.id,
        type: 'written',
        correct: awarded >= points,
        awarded,
        points,
        matchedKeywords: matched,
        missingKeywords: keywords.filter((keyword) => !matched.includes(keyword)),
        explanation: question.explanation,
        reviewNote: 'Written answers are graded on coverage of key concepts and can be reviewed by an instructor.'
      })
      continue
    }

    const expected = String(question.correct ?? '').trim()
    const given = String(raw ?? '').trim()
    const isCorrect = question.type === 'truefalse' ? given.toLowerCase() === expected.toLowerCase() : given === expected
    if (isCorrect) score += points
    feedback.push({
      questionId: question.id,
      type: question.type,
      correct: isCorrect,
      awarded: isCorrect ? points : 0,
      points,
      correctAnswer: question.type === 'truefalse' ? expected : optionsOf(question)[Number(expected)] ?? null,
      explanation: question.explanation || null
    })
  }

  const percentage = maxScore ? Math.round((score / maxScore) * 100) : 0
  return { score, maxScore, percentage, feedback }
}

export function courseProgress(userId, courseId) {
  const total = Number(
    get('SELECT COUNT(*) AS c FROM lessons WHERE course_id = ? AND is_published = 1', [courseId])?.c || 0
  )
  const done = userId
    ? Number(
        get(
          `SELECT COUNT(*) AS c FROM lesson_progress p
           JOIN lessons l ON l.id = p.lesson_id
           WHERE p.user_id = ? AND p.course_id = ? AND l.is_published = 1`,
          [userId, courseId]
        )?.c || 0
      )
    : 0
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0, complete: total > 0 && done >= total }
}

export function completedLessonIds(userId, courseId) {
  if (!userId) return []
  return all('SELECT lesson_id FROM lesson_progress WHERE user_id = ? AND course_id = ?', [userId, courseId]).map(
    (row) => row.lesson_id
  )
}

export function nextLessonFor(userId, courseId) {
  const lessons = all('SELECT id, title, position FROM lessons WHERE course_id = ? AND is_published = 1 ORDER BY position', [
    courseId
  ])
  const completed = new Set(completedLessonIds(userId, courseId))
  const next = lessons.find((lesson) => !completed.has(lesson.id))
  return next ? { id: next.id, title: next.title, position: next.position } : null
}

export function examForCourse(courseId) {
  return get('SELECT * FROM exams WHERE course_id = ? AND is_published = 1', [courseId])
}

export function examQuestions(examId) {
  return all('SELECT * FROM exam_questions WHERE exam_id = ? ORDER BY position', [examId])
}

/** Questions safe to send to a student before submission. */
export function publicQuestions(examId) {
  return examQuestions(examId).map((question) => ({
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    options: question.type === 'mcq' ? optionsOf(question) : null,
    points: question.points
  }))
}
