/**
 * Durable storage engine.
 *
 * sql.js remains the query engine so every existing route keeps working, while
 * this module makes the data permanent in Supabase:
 *
 *  1. Relational mirror — every row change is captured by SQLite triggers into
 *     `_mirror_queue` and drained into `academy_<table>` Postgres tables. On a
 *     cold start the mirror is the preferred source of truth.
 *  2. Snapshot durability — the whole database file is uploaded to a private
 *     Storage bucket on a debounce, with timestamped backups and retention.
 *     This path needs only SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.
 *
 * Both are optional at runtime: with no configuration the academy behaves
 * exactly as before (local file), and the status endpoint says so plainly.
 */
import { storageConfig, supabaseConfigured, mirrorConfigured, configurationReport } from './config.js'
import * as sb from './supabase.js'
import { all, get, run, exportDbBytes, importDbBytes, isFreshDb, setWriteListener, dbPath } from '../db.js'

const SNAPSHOT_CURRENT = 'current/academy.db'
const SNAPSHOT_BACKUP_PREFIX = 'backups/'
const LOCAL_ONLY_TABLES = new Set(['_mirror_queue', 'sqlite_sequence'])
const SQLITE_HEADER = 'SQLite format 3'

const state = {
  mirror: { status: mirrorConfigured() ? 'pending' : 'off', lastAt: null, error: null, tables: 0, rows: 0 },
  snapshot: { status: supabaseConfigured() ? 'pending' : 'off', lastAt: null, error: null, bytes: 0, backups: 0, lastBackupAt: null },
  hydrated: null,
  queue: 0,
  lastFlushAt: null,
  lastFlushReason: null,
  lastError: null,
  bucketsReady: false
}

let driver = null
let flushTimer = null
let intervalTimer = null
let backupTimer = null
let flushPromise = null
let needsFlush = false
let started = false

const quoteIdent = (name) => `"${String(name).replace(/"/g, '""')}"`

export function storageTables() {
  return all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .map((row) => row.name)
    .filter((name) => !LOCAL_ONLY_TABLES.has(name))
}

export function tableColumns(table) {
  return all(`PRAGMA table_info(${quoteIdent(table)})`).map((row) => row.name)
}

/* ------------------------------------------------------------------ triggers */

export function installChangeCapture() {
  let created = 0
  for (const table of storageTables()) {
    const t = quoteIdent(table)
    for (const [suffix, event, ref] of [
      ['ai', 'INSERT', 'NEW.rowid'],
      ['au', 'UPDATE', 'NEW.rowid'],
      ['ad', 'DELETE', 'OLD.rowid']
    ]) {
      const op = suffix === 'ai' ? 'I' : suffix === 'au' ? 'U' : 'D'
      run(
        `CREATE TRIGGER IF NOT EXISTS ${quoteIdent(`_cap_${suffix}_${table}`)} AFTER ${event} ON ${t}
         BEGIN
           INSERT INTO _mirror_queue (tbl, op, rid, at) VALUES ('${table.replace(/'/g, "''")}', '${op}', ${ref}, datetime('now'));
         END`
      )
      created += 1
    }
  }
  return created
}

function removeChangeCapture() {
  for (const row of all("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE '\\_cap\\_%' ESCAPE '\\'")) {
    run(`DROP TRIGGER IF EXISTS ${quoteIdent(row.name)}`)
  }
}

export function queueDepth() {
  const row = get('SELECT COUNT(*) AS c FROM _mirror_queue')
  return Number(row?.c || 0)
}

/* ------------------------------------------------------------------- helpers */

function textValue(value) {
  if (value === null || value === undefined) return null
  if (typeof value === 'number' || typeof value === 'bigint') return String(value)
  if (typeof value === 'boolean') return value ? '1' : '0'
  if (value instanceof Uint8Array) return Buffer.from(value).toString('base64')
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function sqliteValue(value, type) {
  if (value === null || value === undefined) return null
  const declared = String(type || '').toUpperCase()
  if (/INT|REAL|NUM|FLOA|DOUB|DEC/.test(declared) && value !== '' && !Number.isNaN(Number(value))) return Number(value)
  return value
}

/* -------------------------------------------------------------- pg mirror */

async function createDriver() {
  const { default: pg } = await import('pg')
  const client = new pg.Client({
    connectionString: storageConfig.dbUrl,
    ssl: /localhost|127\.0\.0\.1/.test(storageConfig.dbUrl) ? undefined : { rejectUnauthorized: false },
    connectionTimeoutMillis: 12000
  })
  await client.connect()
  const meta = storageTables().map((table) => ({
    table,
    columns: all(`PRAGMA table_info(${quoteIdent(table)})`).map((c) => ({ name: c.name, type: c.type }))
  }))

  return {
    kind: 'postgres',
    meta,
    async ensureSchema() {
      for (const { table, columns } of meta) {
        const cols = columns.map((c) => `${quoteIdent(c.name)} text`).join(', ')
        await client.query(
          `create table if not exists ${quoteIdent(`academy_${table}`)} (
             _rowid bigint primary key,
             _updated_at timestamptz not null default now()
             ${cols ? `, ${cols}` : ''}
           )`
        )
        await client.query(`alter table ${quoteIdent(`academy_${table}`)} enable row level security`)
      }
    },
    async upsert(table, rows) {
      if (!rows.length) return 0
      const columns = meta.find((m) => m.table === table)?.columns.map((c) => c.name) || []
      const names = ['_rowid', ...columns]
      const params = []
      const tuples = rows.map((row) => {
        const placeholders = names.map((name) => {
          params.push(name === '_rowid' ? row._rowid : textValue(row[name]))
          return `$${params.length}`
        })
        return `(${placeholders[0]}, now(), ${placeholders.slice(1).join(', ')})`
      })
      const assignments = columns.map((c) => `${quoteIdent(c)} = excluded.${quoteIdent(c)}`).join(', ')
      const sql = `insert into ${quoteIdent(`academy_${table}`)} (${names.map(quoteIdent).join(', ')}, _updated_at)
        values ${tuples.join(', ')}
        on conflict (_rowid) do update set _updated_at = now()${assignments ? `, ${assignments}` : ''}`
      await client.query(sql, params)
      return rows.length
    },
    async remove(table, rowid) {
      await client.query(`delete from ${quoteIdent(`academy_${table}`)} where _rowid = $1`, [rowid])
    },
    async selectAll(table, offset, limit) {
      const result = await client.query(
        `select * from ${quoteIdent(`academy_${table}`)} order by _rowid asc limit $1 offset $2`,
        [limit, offset]
      )
      return result.rows
    },
    async countRows(table) {
      const result = await client.query(`select count(*)::int as c from ${quoteIdent(`academy_${table}`)}`)
      return Number(result.rows[0]?.c || 0)
    },
    async close() {
      await client.end().catch(() => {})
    }
  }
}

async function getDriver({ create = false } = {}) {
  if (driver) return driver
  if (!mirrorConfigured()) return null
  if (!create) return null
  try {
    driver = await createDriver()
    await driver.ensureSchema()
    state.mirror.status = 'ready'
    state.mirror.error = null
    state.mirror.tables = driver.meta.length
    return driver
  } catch (error) {
    state.mirror.status = 'degraded'
    state.mirror.error = error.message
    console.error('[storage] mirror unavailable:', error.message)
    return null
  }
}

async function drainMirror() {
  const active = await getDriver({ create: true })
  if (!active) return { skipped: 'mirror_not_configured' }
  let drained = 0
  const maxBatches = 20
  for (let batch = 0; batch < maxBatches; batch += 1) {
    const entries = all('SELECT id, tbl, op, rid FROM _mirror_queue ORDER BY id ASC LIMIT 400')
    if (!entries.length) break
    const byTable = new Map()
    for (const entry of entries) {
      if (!byTable.has(entry.tbl)) byTable.set(entry.tbl, [])
      byTable.get(entry.tbl).push(entry)
    }
    for (const [table, items] of byTable) {
      if (LOCAL_ONLY_TABLES.has(table)) continue
      const upserts = []
      for (const item of items) {
        if (item.op === 'D') {
          await active.remove(table, Number(item.rid))
        } else {
          const row = get(`SELECT rowid AS _rowid, * FROM ${quoteIdent(table)} WHERE rowid = ?`, [Number(item.rid)])
          if (row) upserts.push(row)
        }
      }
      if (upserts.length) await active.upsert(table, upserts)
    }
    const ids = entries.map((entry) => Number(entry.id))
    run(`DELETE FROM _mirror_queue WHERE id IN (${ids.join(',')})`)
    drained += entries.length
  }
  state.mirror.lastAt = new Date().toISOString()
  state.mirror.rows += drained
  state.mirror.status = 'ready'
  state.mirror.error = null
  return { drained }
}

async function hydrateFromMirror(active) {
  if (!active) return null
  const restored = []
  for (const table of storageTables()) {
    const columns = all(`PRAGMA table_info(${quoteIdent(table)})`)
    const names = columns.map((c) => c.name)
    let offset = 0
    let inserted = 0
    let first = true
    for (;;) {
      const rows = await active.selectAll(table, offset, 1000)
      if (!rows.length) break
      if (first) {
        run(`DELETE FROM ${quoteIdent(table)}`)
        first = false
      }
      for (const row of rows) {
        const placeholders = names.map(() => '?').join(', ')
        const values = columns.map((c) => sqliteValue(row[c.name], c.type))
        run(
          `INSERT OR REPLACE INTO ${quoteIdent(table)} (rowid${names.length ? `, ${names.map(quoteIdent).join(', ')}` : ''})
           VALUES (?${placeholders ? `, ${placeholders}` : ''})`,
          [Number(row._rowid), ...values]
        )
        inserted += 1
      }
      offset += rows.length
      if (rows.length < 1000) break
    }
    if (inserted) restored.push({ table, rows: inserted })
  }
  return restored
}

/* ---------------------------------------------------------------- snapshots */

function looksLikeSqlite(buffer) {
  return Boolean(buffer && buffer.length > 100 && buffer.subarray(0, 15).toString('utf8') === SQLITE_HEADER)
}

async function saveSnapshot({ backup = false, reason = 'auto' } = {}) {
  if (!supabaseConfigured()) return { skipped: 'supabase_not_configured' }
  const bytes = exportDbBytes()
  await sb.uploadObject(storageConfig.dbBucket, SNAPSHOT_CURRENT, bytes, 'application/vnd.sqlite3')
  state.snapshot.lastAt = new Date().toISOString()
  state.snapshot.bytes = bytes.length
  state.snapshot.status = 'ready'
  state.snapshot.error = null
  if (backup) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    await sb.uploadObject(storageConfig.dbBucket, `${SNAPSHOT_BACKUP_PREFIX}${stamp}.db`, bytes, 'application/vnd.sqlite3')
    state.snapshot.lastBackupAt = state.snapshot.lastAt
    state.snapshot.backups = await pruneBackups()
  }
  return { saved: true, bytes: bytes.length, reason }
}

async function pruneBackups() {
  try {
    const listing = await sb.listObjects(storageConfig.dbBucket, { prefix: SNAPSHOT_BACKUP_PREFIX, limit: 100 })
    const files = listing
      .filter((entry) => entry.name && entry.name.endsWith('.db'))
      .sort((a, b) => String(b.name).localeCompare(String(a.name)))
    const excess = files.slice(storageConfig.backupRetention)
    for (const entry of excess) await sb.removeObject(storageConfig.dbBucket, `${SNAPSHOT_BACKUP_PREFIX}${entry.name}`)
    return Math.min(files.length, storageConfig.backupRetention)
  } catch (error) {
    console.warn('[storage] backup retention failed:', error.message)
    return state.snapshot.backups
  }
}

async function restoreSnapshot() {
  if (!supabaseConfigured()) return { skipped: 'supabase_not_configured' }
  const bytes = await sb.downloadObject(storageConfig.dbBucket, SNAPSHOT_CURRENT)
  if (!looksLikeSqlite(bytes)) throw new Error('snapshot_not_sqlite')
  importDbBytes(bytes)
  state.snapshot.status = 'ready'
  state.snapshot.lastAt = new Date().toISOString()
  state.snapshot.bytes = bytes.length
  return { restored: true, bytes: bytes.length }
}

/* ------------------------------------------------------------------- flushing */

export async function flushNow(reason = 'manual') {
  if (!supabaseConfigured() && !mirrorConfigured()) {
    // Local-only mode: the SQLite file is still the durable store on this
    // server, so record a truthful save time instead of reporting nothing.
    state.queue = queueDepth()
    state.lastFlushAt = new Date().toISOString()
    state.lastFlushReason = reason
    return { skipped: 'storage_not_configured', local: true }
  }
  if (flushPromise) {
    needsFlush = true
    return flushPromise
  }
  flushPromise = (async () => {
    const result = { reason, mirror: null, snapshot: null }
    try {
      if (mirrorConfigured()) result.mirror = await drainMirror()
    } catch (error) {
      state.mirror.status = 'degraded'
      state.mirror.error = error.message
      state.lastError = error.message
      console.error('[storage] mirror flush failed:', error.message)
    }
    if (supabaseConfigured()) {
      const due = reason !== 'auto' || !state.snapshot.lastAt ||
        Date.now() - new Date(state.snapshot.lastAt).getTime() >= storageConfig.snapshotInterval
      if (due) {
        try {
          result.snapshot = await saveSnapshot({ backup: false, reason })
        } catch (error) {
          state.snapshot.status = 'degraded'
          state.snapshot.error = error.message
          state.lastError = error.message
          console.error('[storage] snapshot failed:', error.message)
        }
      }
    }
    state.queue = queueDepth()
    state.lastFlushAt = new Date().toISOString()
    state.lastFlushReason = reason
    needsFlush = false
    return result
  })()
  try {
    return await flushPromise
  } finally {
    flushPromise = null
  }
}

function scheduleFlush() {
  if (flushTimer) return
  flushTimer = setTimeout(() => {
    flushTimer = null
    if (needsFlush) flushNow('auto').catch(() => {})
  }, storageConfig.flushDelay)
  if (flushTimer.unref) flushTimer.unref()
}

/* ---------------------------------------------------------------------- boot */

export async function initStorage() {
  if (started) return storageStatus()
  started = true
  setWriteListener(() => {
    needsFlush = true
    state.queue = queueDepth()
    scheduleFlush()
  })

  const fresh = isFreshDb()
  state.hydrated = { attempted: fresh, source: 'local', tables: [] }

  if (supabaseConfigured()) {
    try {
      await sb.ensureBucket(storageConfig.dbBucket)
      await sb.ensureBucket(storageConfig.filesBucket)
      state.bucketsReady = true
    } catch (error) {
      state.snapshot.status = 'degraded'
      state.snapshot.error = `bucket_setup_failed: ${error.message}`
      console.error('[storage] bucket setup failed:', error.message)
    }
  }

  if (fresh && (supabaseConfigured() || mirrorConfigured())) {
    removeChangeCapture()
    let restored = null
    if (mirrorConfigured()) {
      try {
        const active = await getDriver({ create: true })
        if (active) {
          const tables = await hydrateFromMirror(active)
          const rows = tables ? tables.reduce((sum, t) => sum + t.rows, 0) : 0
          if (rows > 0) {
            restored = { source: 'postgres', tables, rows }
          }
        }
      } catch (error) {
        state.mirror.error = error.message
        console.error('[storage] postgres hydration failed:', error.message)
      }
    }
    if (!restored && supabaseConfigured()) {
      try {
        const result = await restoreSnapshot()
        if (result.restored) restored = { source: 'snapshot', tables: [], rows: null, bytes: result.bytes }
      } catch (error) {
        if (error.status !== 404 && !/not_found|does not exist/i.test(error.message)) {
          console.error('[storage] snapshot restore failed:', error.message)
        }
      }
    }
    state.hydrated = restored
      ? { attempted: true, source: restored.source, tables: restored.tables, rows: restored.rows, bytes: restored.bytes || null }
      : { attempted: true, source: 'empty', tables: [] }
    if (restored) console.log('[storage] restored academy data from', restored.source, JSON.stringify(restored.tables?.length || 0), 'tables')
  }

  if (supabaseConfigured() || mirrorConfigured()) installChangeCapture()
  run('DELETE FROM _mirror_queue')
  state.queue = 0

  if (supabaseConfigured()) {
    intervalTimer = setInterval(() => { if (needsFlush || queueDepth() > 0) flushNow('interval').catch(() => {}) }, storageConfig.snapshotInterval)
    backupTimer = setInterval(() => {
      saveSnapshot({ backup: true, reason: 'scheduled' }).catch((error) => console.error('[storage] scheduled backup failed:', error.message))
    }, storageConfig.backupInterval)
    if (intervalTimer.unref) intervalTimer.unref()
    if (backupTimer.unref) backupTimer.unref()
  }
  return storageStatus()
}

/** Called right after the academy seeds a brand-new database. */
export async function afterSeed() {
  if (!supabaseConfigured() && !mirrorConfigured()) return { skipped: 'storage_not_configured' }
  return flushNow('seed')
}

export async function backupNow() {
  if (!supabaseConfigured()) return { skipped: 'supabase_not_configured' }
  const saved = await saveSnapshot({ backup: true, reason: 'manual' })
  return { ...saved, backups: state.snapshot.backups }
}

export async function shutdownStorage() {
  if (flushTimer) clearTimeout(flushTimer)
  if (intervalTimer) clearInterval(intervalTimer)
  if (backupTimer) clearInterval(backupTimer)
  if (supabaseConfigured() || mirrorConfigured()) {
    try {
      await Promise.race([flushNow('shutdown'), new Promise((resolve) => setTimeout(resolve, 4000))])
    } catch (error) {
      console.error('[storage] shutdown flush failed:', error.message)
    }
  }
  if (driver) await driver.close()
  driver = null
}

export function storageStatus() {
  const report = configurationReport()
  return {
    configured: report.supabase,
    mode: report.mirror ? 'supabase_postgres_and_storage' : report.supabase ? 'supabase_storage' : 'local_only',
    durable: report.supabase || report.mirror,
    missing: report.missing,
    instructions: report.instructions,
    buckets: report.buckets,
    mirror: { ...state.mirror, configured: report.mirror },
    snapshot: { ...state.snapshot, configured: report.supabase },
    queue: state.queue,
    hydrated: state.hydrated,
    lastFlushAt: state.lastFlushAt,
    lastFlushReason: state.lastFlushReason,
    lastError: state.lastError,
    retention: storageConfig.backupRetention,
    maxUploadBytes: storageConfig.maxUploadBytes,
    localDatabase: dbPath(),
    tables: storageTables()
  }
}
