import crypto from 'node:crypto'
import { get, run, nowIso } from './db.js'

const SESSION_DAYS = 30
const COOKIE_NAME = 'gds_session'

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `scrypt:${salt}:${hash}`
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false
  const [scheme, salt, hash] = stored.split(':')
  if (scheme !== 'scrypt' || !salt || !hash) return false
  const candidate = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  if (candidate.length !== expected.length) return false
  return crypto.timingSafeEqual(candidate, expected)
}

export function parseCookies(header) {
  const out = {}
  if (!header) return out
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    const value = part.slice(idx + 1).trim()
    if (key) out[key] = decodeURIComponent(value)
  }
  return out
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex')
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
  run('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', [
    token,
    userId,
    nowIso(),
    expires.toISOString()
  ])
  return { token, expires }
}

export function destroySession(token) {
  if (token) run('DELETE FROM sessions WHERE token = ?', [token])
}

export function sessionCookie(req, token, expires) {
  const secure = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https'
  const parts = [
    `${COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Expires=${expires.toUTCString()}`
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function clearCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
}

export function userFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie)
  const token = cookies[COOKIE_NAME]
  if (!token) return null
  const row = get(
    `SELECT s.token, s.expires_at, u.* FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    [token]
  )
  if (!row) return null
  if (new Date(row.expires_at).getTime() < Date.now()) {
    destroySession(token)
    return null
  }
  if (row.status !== 'active') return null
  return row
}

export function attachUser(req, _res, next) {
  req.user = userFromRequest(req)
  req.sessionToken = parseCookies(req.headers.cookie)[COOKIE_NAME] || null
  next()
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'authentication_required' })
  next()
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'authentication_required' })
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'forbidden' })
    next()
  }
}

export function isStaff(user) {
  return !!user && (user.role === 'admin' || user.role === 'instructor')
}

export function publicUser(row) {
  if (!row) return null
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    fullName: row.full_name,
    country: row.country,
    language: row.language,
    avatarColor: row.avatar_color,
    bio: row.bio,
    status: row.status,
    createdAt: row.created_at
  }
}
