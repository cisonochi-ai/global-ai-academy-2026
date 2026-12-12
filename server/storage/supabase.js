/**
 * Minimal Supabase client (Storage + PostgREST) over global fetch.
 *
 * No SDK: the academy only needs a handful of HTTPS calls, which keeps the
 * production image small and avoids a dependency that would have to be
 * patched on its own schedule. The service role key is only ever read on the
 * server and is never included in a response.
 */
import { storageConfig, supabaseConfigured } from './config.js'

export class StorageError extends Error {
  constructor(message, status, body) {
    super(message)
    this.name = 'StorageError'
    this.status = status
    this.body = body
  }
}

function authHeaders(extra = {}) {
  return {
    apikey: storageConfig.serviceKey,
    Authorization: `Bearer ${storageConfig.serviceKey}`,
    ...extra
  }
}

async function request(path, { method = 'GET', headers = {}, body, timeoutMs = 20000 } = {}) {
  if (!supabaseConfigured()) throw new StorageError('supabase_not_configured', 0)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${storageConfig.url}${path}`, {
      method,
      headers: authHeaders(headers),
      body,
      signal: controller.signal
    })
    const text = await response.text()
    let payload = null
    if (text) {
      try {
        payload = JSON.parse(text)
      } catch {
        payload = text
      }
    }
    if (!response.ok) {
      const message = (payload && (payload.message || payload.error)) || text || `http_${response.status}`
      throw new StorageError(String(message).slice(0, 300), response.status, payload)
    }
    return payload
  } catch (error) {
    if (error instanceof StorageError) throw error
    if (error.name === 'AbortError') throw new StorageError('supabase_timeout', 0)
    throw new StorageError(error.message || 'supabase_unreachable', 0)
  } finally {
    clearTimeout(timer)
  }
}

function encodePath(path) {
  return String(path)
    .split('/')
    .filter((part) => part.length > 0)
    .map(encodeURIComponent)
    .join('/')
}

/** Create a private bucket if it does not exist yet. Idempotent. */
export async function ensureBucket(bucket) {
  try {
    await request(`/storage/v1/bucket/${encodeURIComponent(bucket)}`)
    return { created: false, bucket }
  } catch (error) {
    if (error.status !== 404 && error.status !== 400) throw error
  }
  try {
    await request('/storage/v1/bucket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: 52428800 })
    })
    return { created: true, bucket }
  } catch (error) {
    // A concurrent boot may have created it; treat "already exists" as success.
    if (error.status === 400 || error.status === 409) return { created: false, bucket }
    throw error
  }
}

export async function uploadObject(bucket, objectPath, data, contentType = 'application/octet-stream') {
  const body = Buffer.isBuffer(data) ? data : Buffer.from(data)
  await request(`/storage/v1/object/${encodeURIComponent(bucket)}/${encodePath(objectPath)}`, {
    method: 'POST',
    headers: { 'Content-Type': contentType, 'x-upsert': 'true', 'Cache-Control': 'no-store' },
    body
  })
  return { bucket, path: objectPath, size: body.length }
}

export async function downloadObject(bucket, objectPath) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)
  try {
    const response = await fetch(`${storageConfig.url}/storage/v1/object/${encodeURIComponent(bucket)}/${encodePath(objectPath)}`, {
      headers: authHeaders({ 'Cache-Control': 'no-store' }),
      signal: controller.signal
    })
    if (!response.ok) {
      const text = await response.text().catch(() => '')
      throw new StorageError(`download_failed_${response.status}`, response.status, text.slice(0, 200))
    }
    return Buffer.from(await response.arrayBuffer())
  } catch (error) {
    if (error instanceof StorageError) throw error
    if (error.name === 'AbortError') throw new StorageError('supabase_timeout', 0)
    throw new StorageError(error.message || 'supabase_unreachable', 0)
  } finally {
    clearTimeout(timer)
  }
}

export async function objectExists(bucket, objectPath) {
  try {
    const listing = await listObjects(bucket, { prefix: objectPath, limit: 1 })
    return listing.some((entry) => entry.name === objectPath.split('/').pop())
  } catch (error) {
    if (error.status === 404) return false
    throw error
  }
}

export async function signedUrl(bucket, objectPath, expiresIn = 120) {
  const payload = await request(`/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodePath(objectPath)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn })
  })
  const relative = payload?.signedURL || payload?.signedUrl
  if (!relative) throw new StorageError('signed_url_unavailable', 0)
  return relative.startsWith('http') ? relative : `${storageConfig.url}/storage/v1${relative}`
}

export async function removeObject(bucket, objectPath) {
  await request(`/storage/v1/object/${encodeURIComponent(bucket)}/${encodePath(objectPath)}`, { method: 'DELETE' })
  return { removed: true }
}

export async function listObjects(bucket, { prefix = '', limit = 100, sortDesc = true } = {}) {
  const payload = await request(`/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prefix,
      limit,
      offset: 0,
      sortBy: { column: 'created_at', order: sortDesc ? 'desc' : 'asc' }
    })
  })
  return Array.isArray(payload) ? payload : []
}

/** Row-level access to a mirrored table (used only when PostgREST is the driver). */
export async function restUpsert(table, rows, conflictColumn = '_rowid') {
  if (!rows.length) return
  await request(`/rest/v1/${encodeURIComponent(table)}?on_conflict=${encodeURIComponent(conflictColumn)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows)
  })
}

export async function restDelete(table, column, value) {
  await request(`/rest/v1/${encodeURIComponent(table)}?${encodeURIComponent(column)}=eq.${encodeURIComponent(String(value))}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' }
  })
}

export async function restSelect(table, { limit = 1000, offset = 0 } = {}) {
  return request(
    `/rest/v1/${encodeURIComponent(table)}?select=*&order=_rowid.asc&limit=${limit}&offset=${offset}`,
    { headers: { Prefer: 'count=exact' } }
  )
}

export async function healthCheck() {
  if (!supabaseConfigured()) return { ok: false, reason: 'not_configured' }
  try {
    await request('/storage/v1/bucket', { timeoutMs: 8000 })
    return { ok: true }
  } catch (error) {
    return { ok: false, reason: error.message, status: error.status }
  }
}
