/**
 * File storage for course materials, educational resources and assignment
 * documents.
 *
 * Objects live in a private Supabase Storage bucket when Supabase is
 * configured. Without credentials the same API stores files on the local disk,
 * so the feature is usable before the administrator connects the project — the
 * storage mode is reported honestly in the status endpoint instead of being
 * pretended.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { all, get, run, nowIso, dbPath } from '../db.js'
import { storageConfig, supabaseConfigured } from './config.js'
import * as sb from './supabase.js'

const ALLOWED = new Map([
  ['application/pdf', 'pdf'],
  ['image/png', 'png'],
  ['image/jpeg', 'jpg'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
  ['image/svg+xml', 'svg'],
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov'],
  ['text/plain', 'txt'],
  ['text/markdown', 'md'],
  ['text/csv', 'csv'],
  ['application/msword', 'doc'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx'],
  ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'pptx'],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'xlsx'],
  ['application/zip', 'zip']
])

const EXTENSION_FALLBACK = new Map([
  ['pdf', 'application/pdf'],
  ['png', 'image/png'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['webp', 'image/webp'],
  ['gif', 'image/gif'],
  ['svg', 'image/svg+xml'],
  ['mp4', 'video/mp4'],
  ['webm', 'video/webm'],
  ['mov', 'video/quicktime'],
  ['txt', 'text/plain'],
  ['md', 'text/markdown'],
  ['csv', 'text/csv'],
  ['doc', 'application/msword'],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['zip', 'application/zip']
])

export const FILE_KINDS = new Set(['material', 'resource', 'submission', 'avatar'])

function uploadsDir() {
  const dir = path.join(path.dirname(dbPath()), 'uploads')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

export function resolveContentType(filename, declared) {
  const clean = String(declared || '').split(';')[0].trim().toLowerCase()
  if (ALLOWED.has(clean)) return clean
  const ext = String(filename || '').split('.').pop().toLowerCase()
  return EXTENSION_FALLBACK.get(ext) || null
}

function safeFilename(name) {
  const base = path.basename(String(name || 'file'))
  return base.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120) || 'file'
}

export function storageMode() {
  return supabaseConfigured() ? 'supabase' : 'local'
}

/**
 * Persist an uploaded buffer. Returns the created `files` row.
 */
export async function saveFile({ user, buffer, filename, contentType, title, kind = 'material', courseId = null, lessonId = null }) {
  if (!user) throw Object.assign(new Error('authentication_required'), { status: 401 })
  if (!FILE_KINDS.has(kind)) throw Object.assign(new Error('invalid_kind'), { status: 400 })
  if (!buffer || !buffer.length) throw Object.assign(new Error('empty_file'), { status: 400 })
  if (buffer.length > storageConfig.maxUploadBytes) {
    throw Object.assign(new Error('file_too_large'), { status: 413 })
  }
  const resolvedType = resolveContentType(filename, contentType)
  if (!resolvedType) throw Object.assign(new Error('unsupported_file_type'), { status: 415 })

  const staff = user.role === 'admin' || user.role === 'instructor'
  if (kind !== 'submission' && !staff) throw Object.assign(new Error('forbidden'), { status: 403 })
  if (kind === 'submission' && !courseId) throw Object.assign(new Error('course_required'), { status: 400 })

  const cleanName = safeFilename(filename)
  const ext = resolvedType === 'application/pdf' ? 'pdf' : ALLOWED.get(resolvedType) || 'bin'
  const objectPath = `${kind}/${courseId || 'general'}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`
  let storage = 'local'

  if (supabaseConfigured()) {
    try {
      await sb.uploadObject(storageConfig.filesBucket, objectPath, buffer, resolvedType)
      storage = 'supabase'
    } catch (error) {
      console.error('[files] supabase upload failed, keeping local copy:', error.message)
      storage = 'local'
    }
  }

  if (storage === 'local') {
    const target = path.join(uploadsDir(), path.basename(objectPath))
    fs.writeFileSync(target, buffer)
  }

  const result = run(
    `INSERT INTO files (user_id, course_id, lesson_id, kind, title, filename, content_type, size, storage, object_path, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.id,
      courseId ? Number(courseId) : null,
      lessonId ? Number(lessonId) : null,
      kind,
      String(title || cleanName).slice(0, 200),
      cleanName,
      resolvedType,
      buffer.length,
      storage,
      objectPath,
      nowIso()
    ]
  )
  return getFile(Number(result.lastInsertRowid))
}

export function getFile(id) {
  return get('SELECT * FROM files WHERE id = ?', [Number(id)])
}

function isEnrolled(userId, courseId) {
  if (!courseId) return false
  return Boolean(get('SELECT 1 AS ok FROM enrollments WHERE user_id = ? AND course_id = ?', [Number(userId), Number(courseId)]))
}

/**
 * Access rules: staff see everything; students see their own uploads, course
 * materials for courses they are enrolled in, and open educational resources.
 */
export function canAccessFile(user, file) {
  if (!user || !file) return false
  if (user.role === 'admin' || user.role === 'instructor') return true
  if (Number(file.user_id) === Number(user.id)) return true
  if (file.kind === 'resource') return true
  if (file.kind === 'material' && file.course_id) return isEnrolled(user.id, file.course_id)
  return false
}

export function visibleFiles(user, { courseId = null, kind = null } = {}) {
  if (!user) return []
  const staff = user.role === 'admin' || user.role === 'instructor'
  const filters = []
  const params = []
  if (courseId) {
    filters.push('course_id = ?')
    params.push(Number(courseId))
  }
  if (kind) {
    filters.push('kind = ?')
    params.push(kind)
  }
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : ''
  const rows = all(`SELECT * FROM files ${where} ORDER BY created_at DESC LIMIT 300`, params)
  return rows.filter((row) => canAccessFile(user, row))
}

export async function fileUrl(file, { expiresIn = 300 } = {}) {
  if (file.storage === 'supabase') {
    return { url: await sb.signedUrl(storageConfig.filesBucket, file.object_path, expiresIn), expiresIn, mode: 'supabase' }
  }
  return { url: `/api/storage/files/${file.id}/content`, expiresIn: 0, mode: 'local' }
}

export function localFilePath(file) {
  return path.join(uploadsDir(), path.basename(file.object_path || ''))
}

export async function deleteFile(file) {
  try {
    if (file.storage === 'supabase') {
      await sb.removeObject(storageConfig.filesBucket, file.object_path)
    } else {
      const target = localFilePath(file)
      if (fs.existsSync(target)) fs.unlinkSync(target)
    }
  } catch (error) {
    console.warn('[files] object removal failed:', error.message)
  }
  run('DELETE FROM files WHERE id = ?', [file.id])
}

export function publicFile(row) {
  if (!row) return null
  return {
    id: row.id,
    title: row.title,
    filename: row.filename,
    contentType: row.content_type,
    size: row.size,
    kind: row.kind,
    courseId: row.course_id,
    lessonId: row.lesson_id,
    storage: row.storage,
    uploadedBy: row.user_id,
    createdAt: row.created_at
  }
}
