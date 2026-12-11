import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../lib/api.js'

/* ------------------------------------------------------------------ icons */
const paths = {
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z',
  brain: 'M9 4a3 3 0 00-3 3 3 3 0 00-1 5.8V16a3 3 0 003 3h1v1h2v-1h2v1h2v-1h1a3 3 0 003-3v-3.2A3 3 0 0018 7a3 3 0 00-3-3h-1V3h-2v1H9z',
  code: 'M9 18l-6-6 6-6M15 6l6 6-6 6',
  cloud: 'M7 18a4 4 0 01-.6-7.96A5.5 5.5 0 0117.4 10A3.5 3.5 0 0117 18H7z',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  palette: 'M12 3a9 9 0 100 18h1.5a2 2 0 001.6-3.2 2 2 0 011.6-3.2H19a3 3 0 003-3A9 9 0 0012 3z',
  briefcase: 'M3 8h18v11a2 2 0 01-2 2H5a2 2 0 01-2-2V8zm6 0V6a2 2 0 012-2h2a2 2 0 012 2v2',
  monitor: 'M3 4h18v11H3zM8 20h8M12 15v5',
  sparkles: 'M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  check: 'M4 12l5 5L20 6',
  clock: 'M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z',
  book: 'M4 5a2 2 0 012-2h13v18H6a2 2 0 01-2-2V5zm3 0v14',
  users: 'M16 19v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1M9 10a3 3 0 100-6 3 3 0 000 6zm13 9v-1a4 4 0 00-3-3.9M16 4.1a3 3 0 010 5.8',
  cert: 'M6 3h12v12H6zM9 7h6M9 10h6M12 15v6l-3-2-3 2v-6',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18',
  play: 'M6 4l14 8-14 8V4z',
  mic: 'M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3zm-7-3a7 7 0 0014 0M12 19v3',
  speaker: 'M11 5L6 9H3v6h3l5 4V5zm5 3a6 6 0 010 8m3-11a10 10 0 010 14',
  send: 'M4 12l16-8-6 16-2-6-8-2z',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zm10 3l-6-6',
  logout: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  trash: 'M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 016 0v3',
  star: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.1L12 17l-5.6 3 1.2-6.1L3 9.6l6.3-.8L12 3z',
  flask: 'M9 3h6M10 3v6L5 19a2 2 0 002 2h10a2 2 0 002-2l-5-10V3',
  terminal: 'M4 5h16v14H4zM8 10l2 2-2 2M13 14h4'
}

export function Icon({ name, className = 'h-5 w-5', strokeWidth = 1.8 }) {
  const d = paths[name] || paths.book
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/* ------------------------------------------------------------------- bits */
export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
      role="status"
      aria-label="loading"
    />
  )
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
      <Spinner className="h-5 w-5 text-brand-600" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  )
}

export function ErrorNote({ children, onRetry }) {
  if (!children) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <span>{children}</span>
      {onRetry && (
        <button type="button" className="btn-outline !py-1.5 text-xs" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}

export function Badge({ children, tone = 'slate', className = '' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    brand: 'bg-brand-50 text-brand-700',
    accent: 'bg-sky-50 text-sky-700',
    amber: 'bg-amber-50 text-amber-800',
    rose: 'bg-rose-50 text-rose-700',
    ink: 'bg-ink-900 text-white',
    green: 'bg-emerald-50 text-emerald-700'
  }
  return <span className={`badge ${tones[tone] || tones.slate} ${className}`}>{children}</span>
}

export function Progress({ value = 0, className = '', tone = 'brand' }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-200 ${className}`}>
      <div
        className={`h-full rounded-full ${tone === 'ink' ? 'bg-ink-800' : 'bg-brand-500'}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

export function EmptyState({ icon = 'book', title, children, action }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon name={icon} />
      </span>
      <h3 className="text-base font-bold">{title}</h3>
      {children && <p className="max-w-md text-sm text-slate-600">{children}</p>}
      {action}
    </div>
  )
}

export function SectionHeading({ eyebrow, title, children, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{eyebrow}</p>}
        <h2 className="mt-1 text-2xl font-bold sm:text-3xl">{title}</h2>
        {children && <p className="mt-2 max-w-2xl text-sm text-slate-600">{children}</p>}
      </div>
      {action}
    </div>
  )
}

export function Stat({ label, value, icon = 'chart' }) {
  return (
    <div className="card flex items-center gap-4 px-5 py-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div>
        <p className="text-2xl font-bold leading-tight text-ink-900">{value}</p>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      </div>
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return
    const onKey = (event) => event.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/50 p-4 py-10">
      <div className={`card w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} p-0`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <button type="button" className="btn-ghost !p-2" onClick={onClose} aria-label="Close">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

/* ------------------------------------------------------- tiny markdown */
export function RichText({ text, className = '' }) {
  if (!text) return null
  const blocks = String(text).split(/\n{2,}/)
  return (
    <div className={`space-y-3 text-sm leading-relaxed text-slate-700 ${className}`}>
      {blocks.map((block, index) => {
        const lines = block.split('\n')
        const isList = lines.every((line) => /^\s*[-*•]\s+/.test(line) || !line.trim())
        if (isList && lines.some((line) => line.trim())) {
          return (
            <ul key={index} className="list-disc space-y-1.5 pl-5">
              {lines
                .filter((line) => line.trim())
                .map((line, i) => (
                  <li key={i}>{inline(line.replace(/^\s*[-*•]\s+/, ''))}</li>
                ))}
            </ul>
          )
        }
        if (/^#{1,4}\s/.test(block)) {
          return (
            <h3 key={index} className="pt-1 text-base font-bold text-ink-900">
              {block.replace(/^#{1,4}\s/, '')}
            </h3>
          )
        }
        return (
          <p key={index} className="whitespace-pre-wrap">
            {inline(block)}
          </p>
        )
      })}
    </div>
  )
}

function inline(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, index) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return (
        <strong key={index} className="font-semibold text-ink-900">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (/^`[^`]+`$/.test(part)) {
      return (
        <code key={index} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-ink-800">
          {part.slice(1, -1)}
        </code>
      )
    }
    return part
  })
}

/* ---------------------------------------------------------------- hooks */
export function useApi(path, { skip = false } = {}) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(!skip)
  const [error, setError] = useState(null)
  const mounted = useRef(true)

  const load = useCallback(
    async (silent = false) => {
      if (!path) return null
      if (!silent) setLoading(true)
      try {
        const result = await api(path)
        if (mounted.current) {
          setData(result)
          setError(null)
        }
        return result
      } catch (err) {
        if (mounted.current) setError(err instanceof ApiError ? err.message : 'Request failed')
        return null
      } finally {
        if (mounted.current) setLoading(false)
      }
    },
    [path]
  )

  useEffect(() => {
    mounted.current = true
    if (!skip) load()
    return () => {
      mounted.current = false
    }
  }, [load, skip])

  return { data, loading, error, reload: load, setData }
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Global Digital School` : 'Global Digital School — AI Technology & Professional Academy'
  }, [title])
}

export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function levelTone(level) {
  return level === 'advanced' ? 'rose' : level === 'intermediate' ? 'amber' : 'brand'
}

export function tierTone(tier) {
  return tier === 'premium' ? 'ink' : tier === 'professional' ? 'accent' : 'green'
}
