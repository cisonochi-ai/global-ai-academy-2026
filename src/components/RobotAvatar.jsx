import { useId } from 'react'

/**
 * The robot teacher character.
 *
 * Pure SVG so it stays crisp at any size and can animate with CSS: it blinks,
 * bobs while idle, pulses while listening, thinks while the model responds and
 * moves its mouth while speaking. `state` drives the expression.
 */
export default function RobotAvatar({
  state = 'idle',
  accent = '#35cda3',
  size = 'md',
  className = '',
  title = 'AI robot teacher'
}) {
  const uid = useId().replace(/[:]/g, '')
  const headId = `rt-head-${uid}`
  const bodyId = `rt-body-${uid}`
  const visorId = `rt-visor-${uid}`
  const sizeClass = size === 'lg' ? 'rt-robot rt-robot--lg' : size === 'sm' ? 'rt-robot rt-robot--sm' : 'rt-robot'
  const happy = state === 'happy'

  return (
    <svg
      className={`${sizeClass} ${className}`.trim()}
      data-state={state}
      viewBox="0 0 100 104"
      role="img"
      aria-label={title}
      style={{ '--rt-accent': accent }}
    >
      <defs>
        <linearGradient id={headId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#e2ecf8" />
          <stop offset="100%" stopColor="#b9cde4" />
        </linearGradient>
        <linearGradient id={bodyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#eef4fb" />
          <stop offset="100%" stopColor="#c3d4e6" />
        </linearGradient>
        <linearGradient id={visorId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0a1224" />
          <stop offset="100%" stopColor="#152744" />
        </linearGradient>
      </defs>

      {/* aura while listening */}
      <circle cx="50" cy="46" r="30" fill="none" stroke={accent} strokeWidth="1.4" opacity="0.28" className="rt-ring" />
      <circle cx="50" cy="46" r="30" fill="none" stroke={accent} strokeWidth="1" opacity="0.16" className="rt-ring" style={{ animationDelay: '0.8s' }} />

      {/* antenna */}
      <line x1="50" y1="11" x2="50" y2="21" stroke="#9fb3c8" strokeWidth="2" strokeLinecap="round" />
      <circle cx="50" cy="9" r="3.2" fill={accent} className="rt-antenna-ball" />

      {/* ears */}
      <rect x="20" y="33" width="6" height="15" rx="3" fill="#c8d8e8" />
      <rect x="74" y="33" width="6" height="15" rx="3" fill="#c8d8e8" />

      {/* head */}
      <rect x="26" y="20" width="48" height="41" rx="14" fill={`url(#${headId})`} stroke="#9fb3c8" strokeWidth="1" />

      {/* visor */}
      <rect x="32" y="28" width="36" height="23" rx="9" fill={`url(#${visorId})`} />

      {/* eyes */}
      {happy ? (
        <>
          <path d="M38.5 40.5c1.4-2.6 5.6-2.6 7 0" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M54.5 40.5c1.4-2.6 5.6-2.6 7 0" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="42" cy="38.5" r="4" fill={accent} className="rt-eye" />
          <circle cx="58" cy="38.5" r="4" fill={accent} className="rt-eye" />
          <circle cx="43.4" cy="37" r="1.2" fill="#ffffff" opacity="0.85" />
          <circle cx="59.4" cy="37" r="1.2" fill="#ffffff" opacity="0.85" />
        </>
      )}

      {/* mouth */}
      <g fill={accent} opacity="0.9">
        <rect className="rt-mouth-bar" x="45" y="45.5" width="2" height="4" rx="1" />
        <rect className="rt-mouth-bar" x="49" y="45.5" width="2" height="4" rx="1" />
        <rect className="rt-mouth-bar" x="53" y="45.5" width="2" height="4" rx="1" />
      </g>

      {/* neck + body */}
      <rect x="46" y="60" width="8" height="5" rx="2" fill="#b9cde4" />
      <rect x="30" y="64" width="40" height="27" rx="11" fill={`url(#${bodyId})`} stroke="#9fb3c8" strokeWidth="1" />
      <circle cx="50" cy="74" r="5" fill={accent} opacity="0.22" />
      <circle cx="50" cy="74" r="2.6" fill={accent} />

      {/* arms */}
      <rect x="23" y="67" width="6" height="17" rx="3" fill="#c8d8e8" />
      <rect className="rt-arm" x="71" y="67" width="6" height="17" rx="3" fill="#c8d8e8" />

      {/* feet */}
      <rect x="37" y="90" width="10" height="4" rx="2" fill="#b9cde4" />
      <rect x="53" y="90" width="10" height="4" rx="2" fill="#b9cde4" />

      {/* sparkles */}
      <g className="rt-sparkle" fill={accent}>
        <path d="M82 22l1.4 3.4L87 27l-3.6 1.6L82 32l-1.4-3.4L77 27l3.6-1.6z" />
      </g>
      <g className="rt-sparkle" fill="#d8b567" style={{ animationDelay: '1.3s' }}>
        <path d="M17 26l1 2.4L20.4 30 18 31l-1 2.4-1-2.4L13.6 30 16 28.4z" />
      </g>
    </svg>
  )
}
