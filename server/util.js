import { get, getSetting, nowIso, run } from './db.js'

export const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'it', name: 'Italian', native: 'Italiano' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'pt', name: 'Portuguese', native: 'Português' }
]

export const LANGUAGE_CODES = LANGUAGES.map((language) => language.code)

export const LEVELS = ['beginner', 'intermediate', 'advanced']
export const TIERS = ['free', 'professional', 'premium']

export function enabledLanguages() {
  const raw = getSetting('enabled_languages', 'en,it,fr,es,pt') || 'en,it,fr,es,pt'
  const codes = raw
    .split(',')
    .map((code) => code.trim())
    .filter((code) => LANGUAGE_CODES.includes(code))
  return codes.length ? codes : ['en']
}

export function platformSettings() {
  return {
    platformName: getSetting('platform_name', 'Global Digital School'),
    platformSubtitle: getSetting('platform_subtitle', 'AI Technology & Professional Academy'),
    defaultLanguage: getSetting('default_language', 'en'),
    languages: LANGUAGES.filter((language) => enabledLanguages().includes(language.code)),
    paymentsEnabled: (getSetting('payments_enabled', '0') || '0') === '1',
    registrationOpen: (getSetting('registration_open', '1') || '1') === '1',
    certificateSignatory: getSetting('certificate_signatory', 'Global Digital School Academic Office'),
    certificateNote: getSetting('certificate_note', '')
  }
}

export function slugify(value) {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function uniqueSlug(table, base) {
  const root = slugify(base) || 'item'
  let candidate = root
  let counter = 2
  while (get(`SELECT id FROM ${table} WHERE slug = ?`, [candidate])) {
    candidate = `${root}-${counter}`
    counter += 1
  }
  return candidate
}

export function badRequest(res, message, extra = {}) {
  return res.status(400).json({ error: message, ...extra })
}

export function notFound(res, message = 'not_found') {
  return res.status(404).json({ error: message })
}

export function certificateCode() {
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  const year = new Date().getUTCFullYear()
  const seq = String(Date.now()).slice(-5)
  return `GDS-${year}-${seq}-${random}`
}

export function issueCertificate({ userId, courseId, studentName, courseTitle, grade, issuedBy }) {
  const existing = get(
    `SELECT * FROM certificates WHERE user_id = ? AND course_id = ? AND status = 'issued'`,
    [userId, courseId]
  )
  if (existing) return existing
  const code = certificateCode()
  const { lastInsertRowid } = run(
    `INSERT INTO certificates (code, user_id, course_id, student_name, course_title, grade, issued_at, issued_by, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'issued')`,
    [code, userId, courseId, studentName, courseTitle, grade || null, nowIso(), issuedBy || null]
  )
  return get('SELECT * FROM certificates WHERE id = ?', [lastInsertRowid])
}

// --- Simple in-memory rate limiting (per process, enough for launch) --------
const buckets = new Map()

export function rateLimit(key, max = 20, windowMs = 60_000) {
  const now = Date.now()
  const entry = buckets.get(key)
  if (!entry || entry.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs })
    return { allowed: true }
  }
  entry.count += 1
  if (entry.count > max) return { allowed: false, retryAfter: Math.ceil((entry.reset - now) / 1000) }
  return { allowed: true }
}

export function isEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}
