export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body === undefined ? undefined : JSON.stringify(body)
  })

  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    throw new ApiError(data?.error || `request_failed_${response.status}`, response.status, data)
  }
  return data
}

export const get = (path) => api(path)
export const post = (path, body) => api(path, { method: 'POST', body: body ?? {} })
export const patch = (path, body) => api(path, { method: 'PATCH', body: body ?? {} })
export const del = (path) => api(path, { method: 'DELETE' })

export function errorMessage(error, t) {
  if (!error) return ''
  const key = `error.${error.message}`
  const translated = t?.(key)
  if (translated && translated !== key) return translated
  return error.message || 'request_failed'
}
