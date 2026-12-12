/**
 * Durable storage API: health/status, backups, file uploads and assignment
 * submissions. Mounted at /api/storage by server/index.js.
 */
import express from 'express'
import fs from 'node:fs'
import { all, get, run, nowIso } from '../db.js'
import { requireAuth, requireRole, isStaff } from '../auth.js'
import { storageConfig } from '../storage/config.js'
import { flushNow, backupNow, storageStatus } from '../storage/engine.js'
import {
  saveFile,
  getFile,
  canAccessFile,
  visibleFiles,
  fileUrl,
  localFilePath,
  deleteFile,
  publicFile,
  storageMode
} from '../storage/files.js'

const router = express.Router()

router.get('/status', requireAuth, (req, res) => {
  const status = storageStatus()
  if (!isStaff(req.user)) {
    return res.json({
      durable: status.durable,
      mode: status.mode,
      savedAt: status.snapshot.lastAt,
      pending: status.queue,
      files: storageMode()
    })
  }
  res.json(status)
})

router.post('/flush', requireRole('admin'), async (_req, res, next) => {
  try {
    res.json({ ok: true, result: await flushNow('manual'), status: storageStatus() })
  } catch (error) {
    next(error)
  }
})

router.post('/backup', requireRole('admin'), async (_req, res, next) => {
  try {
    const result = await backupNow()
    res.json({ ok: !result.skipped, result, status: storageStatus() })
  } catch (error) {
    next(error)
  }
})

/* ------------------------------------------------------------------- files */

router.get('/files', requireAuth, (req, res) => {
  const rows = visibleFiles(req.user, {
    courseId: req.query.courseId || null,
    kind: req.query.kind || null
  })
  res.json({ files: rows.map(publicFile), storage: storageMode() })
})

router.post(
  '/files/upload',
  requireAuth,
  express.raw({ type: () => true, limit: storageConfig.maxUploadBytes }),
  async (req, res, next) => {
    try {
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
      const file = await saveFile({
        user: req.user,
        buffer,
        filename: req.query.filename || req.get('x-file-name') || 'upload',
        contentType: req.query.contentType || req.get('content-type'),
        title: req.query.title,
        kind: req.query.kind || 'material',
        courseId: req.query.courseId || null,
        lessonId: req.query.lessonId || null
      })
      res.status(201).json({ file: publicFile(file) })
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message })
      next(error)
    }
  }
)

router.get('/files/:id/url', requireAuth, async (req, res, next) => {
  try {
    const file = getFile(req.params.id)
    if (!file) return res.status(404).json({ error: 'not_found' })
    if (!canAccessFile(req.user, file)) return res.status(403).json({ error: 'forbidden' })
    res.json({ file: publicFile(file), ...(await fileUrl(file)) })
  } catch (error) {
    next(error)
  }
})

router.get('/files/:id/content', requireAuth, (req, res) => {
  const file = getFile(req.params.id)
  if (!file) return res.status(404).json({ error: 'not_found' })
  if (!canAccessFile(req.user, file)) return res.status(403).json({ error: 'forbidden' })
  if (file.storage !== 'local') return res.status(409).json({ error: 'use_signed_url' })
  const target = localFilePath(file)
  if (!fs.existsSync(target)) return res.status(410).json({ error: 'object_missing' })
  res.setHeader('Content-Type', file.content_type)
  res.setHeader('Content-Disposition', `inline; filename="${file.filename}"`)
  res.setHeader('Cache-Control', 'private, max-age=60')
  fs.createReadStream(target).pipe(res)
})

router.delete('/files/:id', requireAuth, async (req, res, next) => {
  try {
    const file = getFile(req.params.id)
    if (!file) return res.status(404).json({ error: 'not_found' })
    const owner = Number(file.user_id) === Number(req.user.id)
    if (!owner && !isStaff(req.user)) return res.status(403).json({ error: 'forbidden' })
    await deleteFile(file)
    res.json({ ok: true })
  } catch (error) {
    next(error)
  }
})

/* ------------------------------------------------------------- submissions */

const publicSubmission = (row) => ({
  id: row.id,
  userId: row.user_id,
  studentName: row.student_name || null,
  courseId: row.course_id,
  lessonId: row.lesson_id,
  title: row.title,
  notes: row.notes,
  fileId: row.file_id,
  status: row.status,
  score: row.score,
  feedback: row.feedback,
  createdAt: row.created_at,
  updatedAt: row.updated_at
})

router.get('/submissions', requireAuth, (req, res) => {
  const staff = isStaff(req.user)
  const params = []
  const filters = []
  if (!staff) {
    filters.push('s.user_id = ?')
    params.push(req.user.id)
  }
  if (req.query.courseId) {
    filters.push('s.course_id = ?')
    params.push(Number(req.query.courseId))
  }
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : ''
  const rows = all(
    `SELECT s.*, u.full_name AS student_name
       FROM assignment_submissions s
       JOIN users u ON u.id = s.user_id
       ${where}
      ORDER BY s.created_at DESC
      LIMIT 200`,
    params
  )
  res.json({ submissions: rows.map(publicSubmission) })
})

router.post('/submissions', requireAuth, (req, res) => {
  const { courseId, lessonId = null, title, notes = '', fileId = null } = req.body || {}
  if (!courseId || !title) return res.status(400).json({ error: 'course_and_title_required' })
  const enrolled = get('SELECT 1 AS ok FROM enrollments WHERE user_id = ? AND course_id = ?', [req.user.id, Number(courseId)])
  if (!enrolled && !isStaff(req.user)) return res.status(403).json({ error: 'not_enrolled' })
  let file = null
  if (fileId) {
    file = getFile(fileId)
    if (!file) return res.status(404).json({ error: 'file_not_found' })
    if (Number(file.user_id) !== Number(req.user.id) && !isStaff(req.user)) {
      return res.status(403).json({ error: 'forbidden' })
    }
  }
  const now = nowIso()
  const result = run(
    `INSERT INTO assignment_submissions (user_id, course_id, lesson_id, title, notes, file_id, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'submitted', ?, ?)`,
    [req.user.id, Number(courseId), lessonId ? Number(lessonId) : null, String(title).slice(0, 200), String(notes).slice(0, 5000), file ? file.id : null, now, now]
  )
  const row = get(
    `SELECT s.*, u.full_name AS student_name FROM assignment_submissions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    [Number(result.lastInsertRowid)]
  )
  res.status(201).json({ submission: publicSubmission(row) })
})

router.patch('/submissions/:id', requireRole('admin', 'instructor'), (req, res) => {
  const row = get('SELECT * FROM assignment_submissions WHERE id = ?', [Number(req.params.id)])
  if (!row) return res.status(404).json({ error: 'not_found' })
  const { status, score, feedback } = req.body || {}
  run(
    'UPDATE assignment_submissions SET status = ?, score = ?, feedback = ?, reviewed_by = ?, updated_at = ? WHERE id = ?',
    [
      status || row.status,
      score === undefined || score === null || score === '' ? row.score : Number(score),
      feedback === undefined ? row.feedback : String(feedback).slice(0, 4000),
      req.user.id,
      nowIso(),
      row.id
    ]
  )
  const updated = get(
    `SELECT s.*, u.full_name AS student_name FROM assignment_submissions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    [row.id]
  )
  res.json({ submission: publicSubmission(updated) })
})

export default router
