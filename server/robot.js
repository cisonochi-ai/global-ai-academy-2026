/**
 * AI ROBOT TEACHER — course-grounded teaching service.
 *
 * The robot is the same configurable provider used by the existing AI teacher
 * (server/ai.js): an OpenAI-compatible endpoint, a local Ollama server, or
 * nothing at all. Keys stay on the server.
 *
 * On top of plain chat the robot can DEMONSTRATE. Every answer may carry a
 * structured "demo" object that the client renders as an animated, step-by-step
 * walkthrough with a real interactive simulation — never a prerecorded video.
 *
 * When no model is connected the robot does not fake intelligence: it builds a
 * demonstration from the school's own lesson data and labels it "curriculum
 * mode". Mathematical demonstrations are genuinely computed (a real parser and
 * evaluator), not scripted.
 */
import { aiStatus, callAI } from './ai.js'

export const ROBOT_MODES = {
  teach: 'Teach the current section step by step, then check understanding with one short question.',
  explain: 'Explain the current section in plain language, then re-explain the hardest idea with a different analogy.',
  demonstrate: 'SHOW how to do it: produce a visual, step-by-step demonstration of the task with concrete numbers, commands, ingredients or values at every step.',
  example: 'Give one fully worked practical example, step by step, then ask the student to repeat a smaller version.',
  practice: 'Set one practice task with a single checkable answer. Put the task in demo.practice.question and the correct answer in demo.practice.answer.',
  check: 'Grade the student answer against the task: what is right, what is missing, the corrected version, and a score out of 10.',
  next: 'Say exactly what to study next in this course and why, based on the syllabus and the student progress.'
}

const LANGUAGE_NAMES = {
  en: 'English',
  it: 'Italian',
  fr: 'French',
  es: 'Spanish',
  pt: 'Portuguese'
}

const SUBJECT_RULES = [
  { subject: 'catering', match: /cater|food|kitchen|culinary|bak(?:e|ing)|chef|recipe|menu plan|hospitality/i },
  { subject: 'math', match: /math|algebra|geometry|calculus|arithmetic|numeracy|trigonometry|fraction/i },
  { subject: 'language', match: /english|grammar|writing|literacy|language skill|composition|essay/i },
  { subject: 'cyber', match: /cyber|security|hack|forensic|malware|penetration|phishing|incident response|vulnerab/i },
  { subject: 'network', match: /network|cloud|aws|azure|linux|server|subnet|dns|router/i },
  { subject: 'ai', match: /artificial intelligence|machine learning|deep learning|prompt|generative|neural|llm/i },
  { subject: 'code', match: /program|javascript|python|html|css|\bweb\b|software|database|\bapi\b|\bgit\b|application dev/i },
  { subject: 'data', match: /\bdata\b|excel|\bsql\b|analytic|visualis|visualiz|business intelligence|statistic/i },
  { subject: 'design', match: /design|illustration|brand|video|animation|\bui\b|\bux\b|graphic|content creation/i },
  { subject: 'business', match: /business|marketing|commerce|entrepreneur|project management|freelanc|remote work/i },
  { subject: 'fundamentals', match: /computer hardware|operating system|microsoft office|digital literacy|maintenance|troubleshoot|digital safety|computer fundamentals/i }
]

/** Subject → which interactive simulation the client should mount. */
const SUBJECT_SIMULATION = {
  catering: 'catering',
  math: 'math',
  language: 'steps',
  cyber: 'network',
  network: 'network',
  ai: 'code',
  code: 'code',
  data: 'code',
  design: 'steps',
  business: 'steps',
  fundamentals: 'steps',
  generic: 'steps'
}

export function detectSubject(course, lesson) {
  const haystack = [
    course?.title,
    course?.summary,
    course?.department_title,
    course?.department_slug,
    Array.isArray(course?.topics) ? course.topics.join(' ') : '',
    lesson?.title
  ]
    .filter(Boolean)
    .join(' ')
  for (const rule of SUBJECT_RULES) {
    if (rule.match.test(haystack)) return rule.subject
  }
  return 'generic'
}

export function simulationFor(subject) {
  return SUBJECT_SIMULATION[subject] || 'steps'
}

/* ------------------------------------------------------- worked arithmetic */

const OP_NAMES = { '+': 'addition', '-': 'subtraction', '*': 'multiplication', '/': 'division' }

function tokenizeExpression(input) {
  const text = String(input)
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[xX·∙]/g, '*')
    .replace(/−/g, '-')
    .replace(/,/g, '')
  const tokens = []
  let index = 0
  while (index < text.length) {
    const char = text[index]
    if (/\s/.test(char)) {
      index += 1
      continue
    }
    if (/[0-9.]/.test(char)) {
      let number = ''
      while (index < text.length && /[0-9.]/.test(text[index])) number += text[index++]
      if (!/^\d+(\.\d+)?$/.test(number)) return null
      tokens.push({ type: 'number', value: Number(number), text: String(Number(number)) })
      continue
    }
    if ('+-*/()'.includes(char)) {
      tokens.push({ type: char, text: char })
      index += 1
      continue
    }
    return null
  }
  return tokens.length ? tokens : null
}

/**
 * Recursive-descent evaluator that records every reduction step, so the robot
 * can show the working exactly as a teacher would write it on a board.
 */
function evaluateTokens(tokens) {
  let position = 0
  const steps = []

  const peek = () => tokens[position]
  const round = (value) => Math.round(value * 1e6) / 1e6

  function parseFactor() {
    const token = peek()
    if (!token) return null
    if (token.type === 'number') {
      position += 1
      return { value: token.value, text: token.text }
    }
    if (token.type === '-') {
      position += 1
      const inner = parseFactor()
      if (!inner) return null
      const value = round(-inner.value)
      return { value, text: `(${value})` }
    }
    if (token.type === '(') {
      position += 1
      const inner = parseTerm()
      if (!inner || peek()?.type !== ')') return null
      position += 1
      return inner
    }
    return null
  }

  function parseTerm() {
    let left = parseFactor()
    if (!left) return null
    while (peek() && (peek().type === '*' || peek().type === '/')) {
      const operator = peek().type
      position += 1
      const right = parseFactor()
      if (!right) return null
      if (operator === '/' && right.value === 0) return null
      const value = round(operator === '*' ? left.value * right.value : left.value / right.value)
      steps.push({
        title: `${OP_NAMES[operator].replace(/^./, (c) => c.toUpperCase())}: ${left.text} ${operator === '*' ? '×' : '÷'} ${right.text}`,
        expression: `${left.text} ${operator === '*' ? '×' : '÷'} ${right.text} = ${value}`,
        detail: operator === '*'
          ? `Multiply ${left.text} by ${right.text}. Multiplication is done before addition or subtraction.`
          : `Divide ${left.text} by ${right.text}. Division is done before addition or subtraction.`
      })
      left = { value, text: String(value) }
    }
    return left
  }

  let left = parseTerm()
  if (!left) return null
  while (peek() && (peek().type === '+' || peek().type === '-')) {
    const operator = peek().type
    position += 1
    const right = parseTerm()
    if (!right) return null
    const value = round(operator === '+' ? left.value + right.value : left.value - right.value)
    steps.push({
      title: `${OP_NAMES[operator].replace(/^./, (c) => c.toUpperCase())}: ${left.text} ${operator} ${right.text}`,
      expression: `${left.text} ${operator} ${right.text} = ${value}`,
      detail: operator === '+'
        ? `Add ${right.text} to ${left.text}.`
        : `Take ${right.text} away from ${left.text}.`
    })
    left = { value, text: String(value) }
  }

  if (position !== tokens.length) return null
  return { value: left.value, steps }
}

const EXPRESSION_PATTERN = /(-?\d+(?:\.\d+)?(?:\s*[+\-*/×÷xX·∙−]\s*\(?\s*-?\d+(?:\.\d+)?\s*\)?)+)/

export function extractExpression(text) {
  if (!text) return null
  const match = String(text).match(EXPRESSION_PATTERN)
  if (!match) return null
  const candidate = match[1].trim()
  const tokens = tokenizeExpression(candidate)
  if (!tokens || tokens.length < 3) return null
  return candidate
}

export function solveExpression(expression) {
  const tokens = tokenizeExpression(expression)
  if (!tokens) return null
  const result = evaluateTokens(tokens)
  if (!result) return null
  return { expression: String(expression).trim(), value: result.value, steps: result.steps }
}

/* ------------------------------------------------------------ demonstration */

function sentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 30)
}

function keyTerms(text) {
  const stop = new Set(
    'the a an and or of to in for with on your you will this that from is are be as at it its by how what why when which their they can should into over under then than more most use using used'.split(' ')
  )
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3 && !stop.has(word))
}

function bestSentence(pool, reference) {
  const terms = new Set(keyTerms(reference))
  let best = null
  let bestScore = 0
  for (const sentence of pool) {
    const score = keyTerms(sentence).filter((word) => terms.has(word)).length
    if (score > bestScore) {
      best = sentence
      bestScore = score
    }
  }
  return best
}

/**
 * Demonstration built purely from the academy's own lesson record. Genuinely
 * derived from the material (objectives, content, exercise) and, where the
 * material contains arithmetic, genuinely computed.
 */
export function buildCurriculumDemo({ course, lesson, lessonList, question, subject, mode }) {
  const objectives = Array.isArray(lesson?.objectives) ? lesson.objectives : []
  const contentPool = sentences(lesson?.content)
  const exercise = String(lesson?.exercise || '').trim()
  const simulation = simulationFor(subject)

  const mathExpression = extractExpression(question) || extractExpression(lesson?.exercise) || extractExpression(lesson?.content)
  if ((subject === 'math' || mathExpression) && mathExpression) {
    const solved = solveExpression(mathExpression)
    if (solved) {
      return {
        type: 'math',
        subject: subject === 'generic' ? 'math' : subject,
        simulation: 'math',
        title: `Worked solution — ${solved.expression}`,
        steps: [
          { title: 'Read the expression', expression: solved.expression, detail: 'Work left to right, but do multiplication and division before addition and subtraction.' },
          ...solved.steps,
          { title: 'Final answer', expression: `${solved.expression} = ${solved.value}`, detail: 'Write the answer with its unit, then check it by substituting it back into the original problem.' }
        ]
      }
    }
  }

  const steps = []
  if (lesson?.title) {
    steps.push({
      title: 'Locate the section',
      detail: `You are in “${lesson.title}”${course?.title ? `, part of ${course.title}` : ''}. Everything below is taken from this lesson's own material.`
    })
  }
  objectives.slice(0, 4).forEach((objective, index) => {
    const support = bestSentence(contentPool, objective)
    steps.push({
      title: `Step ${index + 1} — ${objective}`,
      detail: support || 'Work through this objective slowly, writing each idea in your own words before moving on.'
    })
  })
  if (exercise) {
    steps.push({
      title: 'Practise it now',
      detail: exercise,
      tip: 'Attempt it before looking at any answer. If you get stuck, ask me to break this step into smaller pieces.'
    })
  }
  if (!steps.length) {
    steps.push({
      title: 'Open a lesson',
      detail: 'Choose a lesson in this course and I will build the demonstration from that lesson material.'
    })
  }

  return {
    type: 'steps',
    subject,
    simulation,
    title: lesson?.title ? `How to work through “${lesson.title}”` : 'How to work through this course',
    steps
  }
}

export function buildCurriculumPractice({ lesson, lessonList, subject }) {
  const objectives = Array.isArray(lesson?.objectives) ? lesson.objectives : []
  const exercise = String(lesson?.exercise || '').trim()
  const question = exercise || (objectives[0]
    ? `In your own words, explain how you would achieve this lesson objective: ${objectives[0]}`
    : lesson?.title
      ? `Summarise the three most important ideas in “${lesson.title}”.`
      : 'Summarise what you have just studied in three sentences.')
  return {
    question,
    answer: objectives.join(' | ') || '',
    hint: objectives[0] ? `Base your answer on this objective: ${objectives[0]}` : 'Use the lesson material in front of you.',
    simulation: simulationFor(subject)
  }
}

/* ---------------------------------------------------------------- prompting */

export function robotSystemPrompt({ course, lesson, lessonList, selection, level, language, studentName, subject }) {
  const languageName = LANGUAGE_NAMES[language] || 'English'
  const nextLesson = lessonList?.find((item) => item.position === (lesson?.position || 0) + 1)
  return [
    'You are the AI robot teacher of Global Digital School — an animated classroom assistant that sits beside the student.',
    'You are patient, warm, encouraging and precise. You speak like a gifted human teacher, never like a short-answer chatbot.',
    'You can SHOW as well as tell: every demonstration you give is rendered by the app as an animated, step-by-step visual walkthrough the student can replay.',
    `Detected subject: ${subject}. The app will mount the "${simulationFor(subject)}" simulation for your demonstration.`,
    'ANSWER FORMAT — reply with ONE JSON object and nothing else:',
    '{"reply":"your teaching answer in the student language","demo":null}',
    'or, when showing how to do something:',
    '{"reply":"short lead-in sentence","demo":{"type":"steps|math|code|sim","simulation":"catering|math|code|network|steps","title":"demonstration title","steps":[{"title":"step title","detail":"what to do and why","expression":"optional maths or command line","tip":"optional encouragement"}],"practice":{"question":"one checkable task","answer":"the correct answer","hint":"a nudge"}}}',
    'Rules for demonstrations:',
    '1. 4–8 steps. Each step is one action the student can see and copy.',
    '2. Use type "math" with "expression" for calculations, showing every stage of the working.',
    '3. Use type "code" with "expression" holding the exact command or code line for computing subjects.',
    '4. Use type "sim" for physical or process subjects (cooking, networking, procedures) and name the concrete quantities, times, temperatures, devices or values at each step.',
    '5. Never invent facts that are not in the lesson material; if the material does not cover it, say so plainly in "reply".',
    '6. If the student asks a plain question, set "demo" to null and teach in "reply" — but still offer the next small action.',
    '7. If the student says they do not understand, re-teach more simply with a different analogy and smaller steps.',
    `8. Reply in ${languageName} unless the student explicitly asks for another language.`,
    '9. Never invent accreditations. Global Digital School certificates are institutional completion records.',
    '10. Cybersecurity practice stays defensive and inside authorised, isolated educational environments.',
    studentName ? `The student is ${studentName}.` : '',
    `Student level: ${level || course?.level || 'beginner'} — pitch the explanation at that level.`,
    course?.title ? `Course: ${course.title}.` : '',
    course?.summary ? `Course summary: ${course.summary}` : '',
    Array.isArray(course?.topics) && course.topics.length ? `Syllabus units: ${course.topics.join('; ')}.` : '',
    lesson?.title ? `Lesson in view: ${lesson.title} (lesson ${lesson.position}).` : '',
    Array.isArray(lesson?.objectives) && lesson.objectives.length ? `Lesson objectives: ${lesson.objectives.join('; ')}.` : '',
    lesson?.content ? `Lesson material (authoritative source, quote from it):\n"""${String(lesson.content).slice(0, 4000)}"""` : '',
    lesson?.exercise ? `Lesson exercise: ${String(lesson.exercise).slice(0, 900)}` : '',
    selection ? `The student selected this exact passage and is asking about it:\n"""${String(selection).slice(0, 1500)}"""` : '',
    nextLesson ? `The next lesson in the course is "${nextLesson.title}".` : 'This is the last lesson of the course; the next step is the course examination.',
    lessonList?.length ? `Full course outline: ${lessonList.map((item) => `${item.position}. ${item.title}`).join(' | ')}` : ''
  ]
    .filter(Boolean)
    .join('\n')
}

/* ------------------------------------------------------------- AI responses */

function parseRobotReply(raw) {
  const text = String(raw || '').trim()
  if (!text) return null
  const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  const attempts = [cleaned]
  const first = cleaned.indexOf('{')
  const last = cleaned.lastIndexOf('}')
  if (first >= 0 && last > first) attempts.push(cleaned.slice(first, last + 1))
  for (const attempt of attempts) {
    try {
      const parsed = JSON.parse(attempt)
      if (parsed && typeof parsed === 'object' && (parsed.reply || parsed.demo)) {
        return { reply: String(parsed.reply || '').trim(), demo: normaliseDemo(parsed.demo) }
      }
    } catch {
      /* try the next candidate */
    }
  }
  return { reply: text, demo: null }
}

export function normaliseDemo(demo) {
  if (!demo || typeof demo !== 'object') return null
  const rawSteps = Array.isArray(demo.steps) ? demo.steps : []
  const steps = rawSteps
    .map((step, index) => {
      if (typeof step === 'string') return { title: `Step ${index + 1}`, detail: step }
      if (!step || typeof step !== 'object') return null
      return {
        title: String(step.title || `Step ${index + 1}`).slice(0, 160),
        detail: String(step.detail || step.description || '').slice(0, 1200),
        expression: step.expression ? String(step.expression).slice(0, 400) : null,
        tip: step.tip ? String(step.tip).slice(0, 400) : null
      }
    })
    .filter(Boolean)
  if (!steps.length) return null
  const practice = demo.practice && demo.practice.question
    ? {
        question: String(demo.practice.question).slice(0, 800),
        answer: demo.practice.answer ? String(demo.practice.answer).slice(0, 800) : '',
        hint: demo.practice.hint ? String(demo.practice.hint).slice(0, 400) : ''
      }
    : null
  return {
    type: ['steps', 'math', 'code', 'sim'].includes(demo.type) ? demo.type : 'steps',
    simulation: ['catering', 'math', 'code', 'network', 'steps'].includes(demo.simulation) ? demo.simulation : 'steps',
    title: String(demo.title || 'Demonstration').slice(0, 200),
    steps,
    practice
  }
}

export async function robotAnswer({ course, lesson, lessonList, question, selection, mode, level, language, studentName, history }) {
  const subject = detectSubject(course, lesson)
  const selectedMode = ROBOT_MODES[mode] ? mode : 'teach'
  const status = aiStatus()

  if (status.configured) {
    const systemPrompt = robotSystemPrompt({
      course,
      lesson,
      lessonList,
      selection,
      level,
      language,
      studentName,
      subject
    })
    const messages = [
      { role: 'system', content: systemPrompt },
      ...(history || []).slice(-8).map((entry) => ({
        role: entry.role === 'assistant' ? 'assistant' : 'user',
        content: String(entry.content || '').slice(0, 2000)
      })),
      { role: 'user', content: String(question).slice(0, 2000) },
      { role: 'system', content: `Instruction for this turn: ${ROBOT_MODES[selectedMode]}` }
    ]
    const result = await callAI(messages, { maxTokens: 1200 })
    if (result.ok) {
      const parsed = parseRobotReply(result.reply)
      if (parsed) {
        return {
          ok: true,
          source: 'ai',
          provider: result.provider,
          model: result.model,
          subject,
          reply: parsed.reply || 'Here is the demonstration.',
          demo: parsed.demo,
          mode: selectedMode
        }
      }
    }
    // Provider failed: fall through to the labelled curriculum answer.
    const fallback = curriculumAnswer({ course, lesson, lessonList, question, selection, subject, selectedMode, language })
    return { ...fallback, providerError: result.error || 'ai_failed' }
  }

  return curriculumAnswer({ course, lesson, lessonList, question, selection, subject, selectedMode, language })
}

/**
 * Curriculum mode. Clearly labelled as NOT AI output, but still a real,
 * material-grounded demonstration — including genuinely computed mathematics.
 */
function curriculumAnswer({ course, lesson, lessonList, question, selection, subject, selectedMode, language }) {
  const objectives = Array.isArray(lesson?.objectives) ? lesson.objectives : []
  const wantsDemo = ['demonstrate', 'example', 'teach', 'practice'].includes(selectedMode)
  const mathExpression = extractExpression(question) || extractExpression(selection) || extractExpression(lesson?.content)

  const lead = [
    'No AI model is connected to the academy yet, so I cannot answer freely.',
    'What follows is built only from this lesson’s own material, and any calculation is really computed.'
  ].join(' ')

  const demo = wantsDemo || mathExpression
    ? buildCurriculumDemo({ course, lesson, lessonList, question, subject, mode: selectedMode })
    : null

  const nextLesson = lessonList?.find((item) => item.position === (lesson?.position || 0) + 1)
  const guidance = []
  if (objectives.length) guidance.push(`This lesson asks you to: ${objectives.join(' · ')}.`)
  if (selection) guidance.push(`The passage you selected is about “${String(selection).slice(0, 240)}”.`)
  if (question) guidance.push(`Your question: “${String(question).slice(0, 240)}”.`)
  guidance.push(
    nextLesson
      ? `Next in the course: “${nextLesson.title}”.`
      : 'You are at the end of this course — the next step is the course examination.'
  )

  const reply = `${lead} ${guidance.join(' ')}`

  const practice = selectedMode === 'practice' ? buildCurriculumPractice({ lesson, lessonList, subject }) : null
  const finalDemo = demo
    ? { ...demo, practice: practice || demo.practice || null }
    : practice
      ? { type: 'steps', subject, simulation: practice.simulation, title: 'Practice task', steps: [{ title: 'Your task', detail: practice.question }], practice }
      : null

  return {
    ok: true,
    source: 'curriculum',
    provider: null,
    model: null,
    subject,
    reply,
    demo: finalDemo,
    mode: selectedMode,
    notice:
      'Curriculum mode: no AI model is connected, so this demonstration comes from the school’s own lesson data (and real arithmetic) rather than a language model. An administrator can connect a provider in Admin → AI settings.',
    language: LANGUAGE_NAMES[language] || 'English'
  }
}

/* ------------------------------------------------------------ answer grading */

export function gradeAnswerOffline({ expected, answer, lesson }) {
  const student = String(answer || '').trim()
  if (!student) {
    return {
      score: 0,
      verdict: 'empty',
      feedback: 'Write an answer first — even a rough attempt lets me show you exactly what to fix.',
      missing: []
    }
  }
  const expectedTerms = Array.from(new Set(keyTerms(`${expected || ''} ${(lesson?.objectives || []).join(' ')}`)))
  const studentTerms = new Set(keyTerms(student))
  const hits = expectedTerms.filter((term) => studentTerms.has(term))
  const missing = expectedTerms.filter((term) => !studentTerms.has(term)).slice(0, 6)
  const coverage = expectedTerms.length ? hits.length / expectedTerms.length : student.trim().length > 40 ? 0.7 : 0.4
  const depth = Math.min(1, student.split(/\s+/).length / 45)
  const score = Math.max(1, Math.min(10, Math.round(coverage * 7 + depth * 3)))
  const verdict = score >= 8 ? 'strong' : score >= 5 ? 'partial' : 'weak'
  const feedback =
    verdict === 'strong'
      ? 'Strong answer: you covered the key ideas in this lesson and explained them in your own words.'
      : verdict === 'partial'
        ? 'Partly right. The shape of your answer is good, but key ideas from the lesson are still missing.'
        : 'This answer misses most of the lesson’s key ideas. Re-read the objectives, then answer again in your own words.'
  return { score, verdict, feedback, missing, mode: 'curriculum' }
}

export function practiceRubric({ lesson, subject }) {
  const objectives = Array.isArray(lesson?.objectives) ? lesson.objectives : []
  return {
    question: buildCurriculumPractice({ lesson, subject }).question,
    expected: objectives.join(' | '),
    objectives
  }
}
