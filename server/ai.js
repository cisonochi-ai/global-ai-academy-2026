/**
 * AI teacher service.
 *
 * The provider is fully configurable by the administrator (no hard-coded paid
 * API). Supported out of the box:
 *   - "openai"  : any OpenAI-compatible /chat/completions endpoint
 *                 (OpenAI, Groq, Together, OpenRouter, vLLM, LM Studio, ...)
 *   - "ollama"  : a free, locally hosted Ollama server
 *   - "none"    : nothing configured — the platform says so explicitly and
 *                 offers a clearly labelled offline study guide instead.
 *
 * API keys live only on the server (settings table or environment variable)
 * and are never returned to the browser.
 */
import { getSetting } from './db.js'

export const AI_SETTING_KEYS = [
  'ai_enabled',
  'ai_provider',
  'ai_base_url',
  'ai_model',
  'ai_api_key',
  'ai_temperature',
  'ai_max_tokens'
]

const LANGUAGE_NAMES = {
  en: 'English',
  it: 'Italian',
  fr: 'French',
  es: 'Spanish',
  pt: 'Portuguese'
}

const DEFAULT_BASE = {
  openai: 'https://api.openai.com/v1',
  ollama: 'http://127.0.0.1:11434'
}

export function getAiConfig() {
  const provider = (getSetting('ai_provider', 'none') || 'none').trim()
  const enabled = (getSetting('ai_enabled', '1') ?? '1') !== '0'
  const adminKey = (getSetting('ai_api_key', '') || '').trim()
  const envKey = (process.env.OPENAI_API_KEY || '').trim()
  const apiKey = adminKey || envKey
  const baseUrlRaw = (getSetting('ai_base_url', '') || process.env.OPENAI_BASE_URL || DEFAULT_BASE[provider] || '').trim()
  const model = (getSetting('ai_model', '') || process.env.OPENAI_MODEL || '').trim()
  const temperature = Number(getSetting('ai_temperature', '0.6')) || 0.6
  const maxTokens = Number(getSetting('ai_max_tokens', '900')) || 900

  return {
    enabled,
    provider,
    baseUrl: baseUrlRaw.replace(/\/+$/, ''),
    model,
    apiKey,
    keySource: adminKey ? 'admin' : envKey ? 'environment' : null,
    temperature,
    maxTokens
  }
}

export function aiStatus() {
  const config = getAiConfig()
  const configured =
    config.enabled &&
    config.provider !== 'none' &&
    !!config.model &&
    (config.provider === 'ollama' ? !!config.baseUrl : !!config.apiKey && !!config.baseUrl)

  let reason = null
  if (!configured) {
    if (!config.enabled) reason = 'disabled_by_admin'
    else if (config.provider === 'none') reason = 'no_provider_selected'
    else if (!config.model) reason = 'model_missing'
    else if (config.provider !== 'ollama' && !config.apiKey) reason = 'api_key_missing'
    else if (!config.baseUrl) reason = 'base_url_missing'
    else reason = 'incomplete_configuration'
  }

  return {
    configured,
    provider: config.provider,
    model: config.model || null,
    baseUrl: config.baseUrl || null,
    keySource: config.keySource,
    reason,
    voice: {
      // Voice uses the browser Web Speech API, which is free and needs no key.
      speechRecognition: true,
      speechSynthesis: true
    }
  }
}

export function teacherSystemPrompt({ courseTitle, lessonTitle, level, language, studentName, courseTopics }) {
  const languageName = LANGUAGE_NAMES[language] || 'English'
  const levelText = level || 'beginner'
  return [
    'You are the personal AI teacher of Global Digital School — AI Technology & Professional Academy.',
    'You behave like a patient, expert human instructor, not a short-answer chatbot.',
    'Teaching rules:',
    '1. Teach step by step and check understanding before moving on.',
    '2. Use simple language for beginners, precise technical language for advanced learners.',
    '3. Always include a concrete example or practical demonstration.',
    '4. If the student says they do not understand, explain again with a different analogy, smaller steps and a simpler example.',
    '5. End most replies with either one practice question or one small next step.',
    '6. When you set exercises or assignments, state the expected deliverable and how it will be assessed.',
    '7. When the student answers a practice question, evaluate it honestly, say what is right, what is missing, and how to improve.',
    '8. Never invent accreditations, certificates or partnerships. Global Digital School certificates are institutional completion records, not government-accredited qualifications.',
    '9. For cybersecurity topics, keep all practice defensive and confined to authorised, isolated educational environments. Refuse requests to attack real third-party systems.',
    `10. Reply in ${languageName} unless the student explicitly asks for another language.`,
    studentName ? `The student is ${studentName}.` : '',
    courseTitle ? `Current course: ${courseTitle}.` : '',
    lessonTitle ? `Current lesson: ${lessonTitle}.` : '',
    courseTopics && courseTopics.length ? `Course syllabus units: ${courseTopics.join('; ')}.` : '',
    `Student level: ${levelText}.`
  ]
    .filter(Boolean)
    .join('\n')
}

async function fetchJson(url, options, timeoutMs = 45000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { ...options, signal: controller.signal })
    const text = await response.text()
    let data = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }
    if (!response.ok) {
      const message =
        (data && (data.error?.message || data.error || data.message)) ||
        `Provider returned HTTP ${response.status}`
      return { ok: false, error: String(message).slice(0, 400), status: response.status }
    }
    return { ok: true, data }
  } catch (error) {
    const message = error.name === 'AbortError' ? 'The AI provider timed out.' : error.message
    return { ok: false, error: String(message).slice(0, 400) }
  } finally {
    clearTimeout(timer)
  }
}

/** Call the configured provider. Never pretends to succeed. */
export async function callAI(messages, overrides = {}) {
  const config = getAiConfig()
  const status = aiStatus()
  if (!status.configured) {
    return { ok: false, error: 'ai_not_configured', reason: status.reason, provider: config.provider }
  }

  const temperature = overrides.temperature ?? config.temperature
  const maxTokens = overrides.maxTokens ?? config.maxTokens

  if (config.provider === 'ollama') {
    const result = await fetchJson(`${config.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        messages,
        stream: false,
        options: { temperature, num_predict: maxTokens }
      })
    })
    if (!result.ok) return { ok: false, error: result.error, provider: 'ollama', model: config.model }
    const reply = result.data?.message?.content || result.data?.response || ''
    if (!reply) return { ok: false, error: 'Empty response from Ollama', provider: 'ollama', model: config.model }
    return { ok: true, reply, provider: 'ollama', model: config.model }
  }

  const headers = { 'Content-Type': 'application/json' }
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`
  const result = await fetchJson(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature,
      max_tokens: maxTokens
    })
  })
  if (!result.ok) return { ok: false, error: result.error, provider: config.provider, model: config.model }
  const reply = result.data?.choices?.[0]?.message?.content || ''
  if (!reply) return { ok: false, error: 'Empty response from AI provider', provider: config.provider, model: config.model }
  return { ok: true, reply, provider: config.provider, model: config.model }
}

/**
 * Deterministic, clearly-labelled offline study guide used when no AI model is
 * connected. It is built from the school's own curriculum data — it is NOT
 * presented as AI output.
 */
export function offlineStudyGuide({ course, lesson, question, language }) {
  const topics = Array.isArray(course?.topics) ? course.topics : []
  const objectives = Array.isArray(lesson?.objectives) ? lesson.objectives : []
  return {
    mode: 'offline',
    label: 'Offline study guide — not generated by an AI model',
    answer:
      'No AI model is connected to this academy yet, so your teacher cannot answer freely. ' +
      'Everything below comes from the curriculum written by Global Digital School.',
    steps: [
      lesson?.title ? `Current lesson: ${lesson.title}` : course?.title ? `Current course: ${course.title}` : 'Open a course lesson to get a targeted guide.',
      objectives.length ? `Lesson objectives: ${objectives.join(' · ')}` : null,
      topics.length ? `Syllabus units: ${topics.join(' · ')}` : null,
      question ? `Your question: "${question}". Compare it with the objectives above and note which unit it belongs to.` : null,
      'Write down what you already know, then study the unit materials, then attempt the lesson exercise.',
      'Use the course assessment to check your understanding once you finish the lesson.'
    ].filter(Boolean),
    note:
      'An administrator can connect a free local model (Ollama) or any OpenAI-compatible provider in Admin → AI settings. Language of this guide: ' +
      (LANGUAGE_NAMES[language] || 'English') +
      '.'
  }
}
