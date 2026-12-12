/**
 * Durable storage configuration.
 *
 * The academy keeps sql.js as its query engine (so every existing route keeps
 * working unchanged) and gains permanence from Supabase:
 *
 *   SUPABASE_URL                project URL, e.g. https://abcd.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY   service_role key — server only, never shipped
 *   SUPABASE_DB_URL             optional Postgres connection string (session
 *                               pooler). Enables the relational mirror with
 *                               automatic table creation.
 *
 * With only URL + service role key the academy still persists durably: the
 * database file is stored in a private Storage bucket and restored on boot.
 */

function clean(value) {
  return String(value || '').trim().replace(/\/+$/, '')
}

const url = clean(process.env.SUPABASE_URL || process.env.SUPABASE_PROJECT_URL)
const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || '').trim()
const anonKey = String(process.env.SUPABASE_ANON_KEY || '').trim()
const dbUrl = String(process.env.SUPABASE_DB_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim()

export const storageConfig = {
  url,
  serviceKey,
  anonKey,
  dbUrl,
  filesBucket: String(process.env.SUPABASE_FILES_BUCKET || 'academy-files').trim(),
  dbBucket: String(process.env.SUPABASE_DB_BUCKET || 'academy-db').trim(),
  backupRetention: Math.max(1, Number(process.env.SUPABASE_BACKUP_RETENTION) || 14),
  maxUploadBytes: Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 25) * 1024 * 1024,
  // Automatic saving cadence (milliseconds).
  flushDelay: Math.max(200, Number(process.env.STORAGE_FLUSH_MS) || 1200),
  snapshotInterval: Math.max(5000, Number(process.env.STORAGE_SNAPSHOT_MS) || 30000),
  backupInterval: Math.max(60000, Number(process.env.STORAGE_BACKUP_MS) || 6 * 60 * 60 * 1000)
}

export function supabaseConfigured() {
  return Boolean(storageConfig.url && storageConfig.serviceKey)
}

export function mirrorConfigured() {
  return Boolean(storageConfig.dbUrl)
}

/** Human-readable explanation shown in the admin storage panel. */
export function configurationReport() {
  const missing = []
  if (!storageConfig.url) missing.push('SUPABASE_URL')
  if (!storageConfig.serviceKey) missing.push('SUPABASE_SERVICE_ROLE_KEY')
  return {
    supabase: supabaseConfigured(),
    mirror: mirrorConfigured(),
    missing,
    buckets: { files: storageConfig.filesBucket, database: storageConfig.dbBucket },
    instructions: supabaseConfigured()
      ? []
      : [
          'Open your Supabase project, then Project Settings → API.',
          'Copy the Project URL into SUPABASE_URL and the service_role secret into SUPABASE_SERVICE_ROLE_KEY.',
          'Add both in AppJet Settings → Environment variables (or use Connect Supabase), then redeploy.',
          'Optional: add SUPABASE_DB_URL (Project Settings → Database → Connection string, session pooler) to mirror every table into Postgres.'
        ]
  }
}
