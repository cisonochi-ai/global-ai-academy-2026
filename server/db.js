/**
 * Database layer — SQLite compiled to WebAssembly (sql.js).
 *
 * Why: zero native build steps (works identically in the sandbox and in the
 * Alpine production image), real SQL schema that maps 1:1 onto PostgreSQL
 * when the school connects a managed database, and no paid service required
 * to launch. All access goes through this module so the storage engine can be
 * swapped later (see README "Scaling the database").
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import initSqlJs from 'sql.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(__dirname, '..')
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data')
const DB_FILE = path.join(DATA_DIR, 'academy.db')

let db = null
let sqlJs = null
let saveTimer = null
let dirty = false
let writeListener = null

/**
 * The durable storage engine subscribes here so every mutation is captured
 * for mirroring and snapshotting without changing a single route. Keeping it a
 * listener (instead of an import) avoids a circular module dependency.
 */
export function setWriteListener(fn) {
  writeListener = typeof fn === 'function' ? fn : null
}

function notifyWrite() {
  if (!writeListener) return
  try {
    writeListener()
  } catch (error) {
    console.error('[db] write listener failed:', error.message)
  }
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    full_name TEXT NOT NULL,
    country TEXT,
    language TEXT NOT NULL DEFAULT 'en',
    avatar_color TEXT NOT NULL DEFAULT '#14b88a',
    bio TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    code TEXT,
    title TEXT NOT NULL,
    tagline TEXT,
    description TEXT,
    icon TEXT,
    color TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    department_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'beginner',
    tier TEXT NOT NULL DEFAULT 'free',
    summary TEXT,
    duration_hours INTEGER NOT NULL DEFAULT 12,
    outcomes TEXT,
    topics TEXT,
    instructor_id INTEGER,
    is_published INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 1,
    duration_min INTEGER NOT NULL DEFAULT 25,
    objectives TEXT,
    content TEXT,
    exercise TEXT,
    is_published INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    enrolled_at TEXT NOT NULL,
    last_lesson_id INTEGER,
    UNIQUE (user_id, course_id)
  )`,
  `CREATE TABLE IF NOT EXISTS lesson_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    lesson_id INTEGER NOT NULL,
    completed_at TEXT NOT NULL,
    UNIQUE (user_id, lesson_id)
  )`,
  `CREATE TABLE IF NOT EXISTS exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL UNIQUE,
    title TEXT NOT NULL,
    instructions TEXT,
    pass_score INTEGER NOT NULL DEFAULT 70,
    duration_min INTEGER NOT NULL DEFAULT 30,
    is_published INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS exam_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 1,
    type TEXT NOT NULL DEFAULT 'mcq',
    prompt TEXT NOT NULL,
    options TEXT,
    correct TEXT,
    keywords TEXT,
    explanation TEXT,
    points INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS exam_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    started_at TEXT NOT NULL,
    submitted_at TEXT,
    score REAL NOT NULL DEFAULT 0,
    max_score REAL NOT NULL DEFAULT 0,
    passed INTEGER NOT NULL DEFAULT 0,
    answers TEXT,
    feedback TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS certificates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    student_name TEXT NOT NULL,
    course_title TEXT NOT NULL,
    grade TEXT,
    issued_at TEXT NOT NULL,
    issued_by TEXT,
    status TEXT NOT NULL DEFAULT 'issued'
  )`,
  `CREATE TABLE IF NOT EXISTS ai_conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    course_id INTEGER,
    title TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ai_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    provider TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    course_id INTEGER,
    title TEXT NOT NULL,
    prompt TEXT NOT NULL,
    plan TEXT,
    status TEXT NOT NULL DEFAULT 'planning',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    audience TEXT NOT NULL DEFAULT 'all',
    author_id INTEGER,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS lab_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    lab TEXT NOT NULL,
    exercise TEXT NOT NULL,
    answer TEXT,
    score REAL NOT NULL DEFAULT 0,
    feedback TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS usage_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    event TEXT NOT NULL,
    meta TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS robot_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    course_id INTEGER,
    lesson_id INTEGER,
    level TEXT,
    language TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS robot_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    source TEXT,
    demo TEXT,
    created_at TEXT NOT NULL
  )`,
  // --- durable storage (see server/storage) ---------------------------------
  `CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    course_id INTEGER,
    lesson_id INTEGER,
    kind TEXT NOT NULL DEFAULT 'material',
    title TEXT NOT NULL,
    filename TEXT NOT NULL,
    content_type TEXT NOT NULL,
    size INTEGER NOT NULL DEFAULT 0,
    storage TEXT NOT NULL DEFAULT 'local',
    object_path TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS assignment_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    lesson_id INTEGER,
    title TEXT NOT NULL,
    notes TEXT,
    file_id INTEGER,
    status TEXT NOT NULL DEFAULT 'submitted',
    score REAL,
    feedback TEXT,
    reviewed_by INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS _mirror_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tbl TEXT NOT NULL,
    op TEXT NOT NULL,
    rid INTEGER,
    at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_robot_messages ON robot_messages (session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_courses_dept ON courses (department_id)`,
  `CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons (course_id, position)`,
  `CREATE INDEX IF NOT EXISTS idx_progress_user ON lesson_progress (user_id, course_id)`,
  `CREATE INDEX IF NOT EXISTS idx_attempts_user ON exam_attempts (user_id, exam_id)`,
  `CREATE INDEX IF NOT EXISTS idx_questions_exam ON exam_questions (exam_id, position)`,
  `CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates (user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_conv ON ai_messages (conversation_id)`,
  `CREATE INDEX IF NOT EXISTS idx_files_course ON files (course_id, kind)`,
  `CREATE INDEX IF NOT EXISTS idx_files_user ON files (user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_submissions_user ON assignment_submissions (user_id, course_id)`
]

export function nowIso() {
  return new Date().toISOString()
}

export async function initDb() {
  if (db) return db
  const wasmPath = path.join(ROOT, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
  const SQL = await initSqlJs({ locateFile: () => wasmPath })
  sqlJs = SQL
  fs.mkdirSync(DATA_DIR, { recursive: true })
  if (fs.existsSync(DB_FILE)) {
    db = new SQL.Database(new Uint8Array(fs.readFileSync(DB_FILE)))
  } else {
    db = new SQL.Database()
  }
  for (const statement of SCHEMA) db.run(statement)
  persistNow()
  return db
}

export function persistNow() {
  if (!db) return
  try {
    const data = Buffer.from(db.export())
    const tmp = `${DB_FILE}.tmp`
    fs.writeFileSync(tmp, data)
    fs.renameSync(tmp, DB_FILE)
    dirty = false
  } catch (error) {
    console.error('[db] failed to persist database:', error.message)
  }
}

function schedulePersist() {
  dirty = true
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    if (dirty) persistNow()
  }, 200)
}

/** Run a statement. Returns { changes, lastInsertRowid }. */
export function run(sql, params = []) {
  // sql.js refuses `undefined`; SQL NULL is the correct equivalent.
  const safeParams = params.map((value) => {
    if (value === undefined) {
      console.warn('[db] undefined parameter coerced to NULL for:', sql.slice(0, 70).replace(/\s+/g, ' '))
      return null
    }
    if (typeof value === 'boolean') return value ? 1 : 0
    return value
  })
  const stmt = db.prepare(sql)
  try {
    stmt.bind(safeParams)
    stmt.step()
  } finally {
    stmt.free()
  }
  const changes = db.getRowsModified()
  const idRow = db.exec('SELECT last_insert_rowid() AS id')
  const lastInsertRowid = idRow.length ? Number(idRow[0].values[0][0]) : null
  schedulePersist()
  notifyWrite()
  return { changes, lastInsertRowid }
}

/** Query returning an array of plain objects. */
export function all(sql, params = []) {
  const stmt = db.prepare(sql)
  const rows = []
  try {
    stmt.bind(params)
    while (stmt.step()) rows.push(stmt.getAsObject())
  } finally {
    stmt.free()
  }
  return rows
}

/** Query returning the first row or null. */
export function get(sql, params = []) {
  const rows = all(sql, params)
  return rows.length ? rows[0] : null
}

export function getSetting(key, fallback = null) {
  const row = get('SELECT value FROM settings WHERE key = ?', [key])
  if (!row || row.value === null || row.value === undefined) return fallback
  return row.value
}

export function setSetting(key, value) {
  const existing = get('SELECT key FROM settings WHERE key = ?', [key])
  if (existing) run('UPDATE settings SET value = ? WHERE key = ?', [value === null ? null : String(value), key])
  else run('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value === null ? null : String(value)])
}

export function getSettingsObject(keys) {
  const out = {}
  for (const key of keys) out[key] = getSetting(key, null)
  return out
}

export function logEvent(userId, event, meta = null) {
  try {
    run('INSERT INTO usage_events (user_id, event, meta, created_at) VALUES (?, ?, ?, ?)', [
      userId ?? null,
      event,
      meta ? JSON.stringify(meta) : null,
      nowIso()
    ])
  } catch (error) {
    console.error('[db] logEvent failed:', error.message)
  }
}

export function parseJson(value, fallback) {
  if (!value) return fallback
  if (typeof value === 'object') return value
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

export function dbPath() {
  return DB_FILE
}

/** Raw bytes of the live database, used for durable snapshots. */
export function exportDbBytes() {
  if (!db) throw new Error('database_not_initialised')
  return Buffer.from(db.export())
}

/**
 * Replace the live database with the bytes of a stored snapshot. The schema is
 * re-applied afterwards so a snapshot taken by an older release gains any new
 * tables instead of failing on them.
 */
export function importDbBytes(buffer) {
  if (!sqlJs) throw new Error('database_not_initialised')
  if (!buffer || buffer.length < 100) throw new Error('snapshot_empty')
  const next = new sqlJs.Database(new Uint8Array(buffer))
  for (const statement of SCHEMA) next.run(statement)
  const previous = db
  db = next
  try {
    previous?.close()
  } catch {
    /* the previous handle is no longer needed */
  }
  persistNow()
  return db
}

/** True when the academy has no accounts yet — i.e. nothing to lose on boot. */
export function isFreshDb() {
  const row = get('SELECT COUNT(*) AS c FROM users')
  return Number(row?.c || 0) === 0
}

export function closeDb() {
  if (saveTimer) clearTimeout(saveTimer)
  persistNow()
}
