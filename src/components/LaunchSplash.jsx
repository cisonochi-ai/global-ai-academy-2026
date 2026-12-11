import { useEffect, useState } from 'react'

const MIN_VISIBLE_MS = 1600
const FADE_MS = 480

/**
 * Launch splash for the installed application (and the browser on first paint).
 * Shows the circular academy logo, the official name and the tagline, then fades
 * away without blocking interaction. It is rendered once per full page load.
 */
export default function LaunchSplash() {
  const [phase, setPhase] = useState('visible')

  useEffect(() => {
    let hideTimer
    let removeTimer
    const started = Date.now()

    const begin = () => {
      const wait = Math.max(0, MIN_VISIBLE_MS - (Date.now() - started))
      hideTimer = setTimeout(() => {
        setPhase('hiding')
        removeTimer = setTimeout(() => setPhase('gone'), FADE_MS)
      }, wait)
    }

    if (document.readyState === 'complete') begin()
    else window.addEventListener('load', begin, { once: true })

    // Safety net: never leave the splash on screen if 'load' is delayed.
    const guard = setTimeout(begin, 3000)

    return () => {
      window.removeEventListener('load', begin)
      clearTimeout(guard)
      clearTimeout(hideTimer)
      clearTimeout(removeTimer)
    }
  }, [])

  if (phase === 'gone') return null

  return (
    <div
      className={`launch-splash${phase === 'hiding' ? ' launch-splash--hiding' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="GLOBAL AI ACADEMY is starting"
    >
      <div className="launch-splash__inner">
        <img
          className="launch-splash__logo"
          src="/icons/icon-512.png"
          alt="GLOBAL AI ACADEMY circular logo"
          width="140"
          height="140"
          decoding="async"
        />
        <h1 className="launch-splash__name">GLOBAL AI ACADEMY</h1>
        <div className="launch-splash__rule" aria-hidden="true" />
        <p className="launch-splash__tagline">Learn • Grow • Achieve</p>
      </div>
      <p className="launch-splash__foot">GLOBAL DIGITAL SCHOOL</p>
    </div>
  )
}
