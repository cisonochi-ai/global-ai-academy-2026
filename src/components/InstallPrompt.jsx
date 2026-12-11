import { useEffect, useState } from 'react'

const isStandalone = () =>
  (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches) ||
  (typeof navigator !== 'undefined' && navigator.standalone === true)

/**
 * Small install affordance for the footer. Android/desktop use the browser's
 * install prompt; iOS gets the Share → Add to Home Screen instruction because
 * Safari exposes no programmatic install API. Hidden once installed.
 */
export default function InstallPrompt() {
  const [deferred, setDeferred] = useState(null)
  const [installed, setInstalled] = useState(isStandalone)
  const [showIosHint, setShowIosHint] = useState(false)

  useEffect(() => {
    const onPrompt = (event) => {
      event.preventDefault()
      setDeferred(event)
    }
    const onInstalled = () => {
      setInstalled(true)
      setDeferred(null)
      setShowIosHint(false)
    }
    const media = window.matchMedia?.('(display-mode: standalone)')
    const onModeChange = () => setInstalled(isStandalone())

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    media?.addEventListener?.('change', onModeChange)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      media?.removeEventListener?.('change', onModeChange)
    }
  }, [])

  const isIos = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)
  if (installed || (!deferred && !isIos)) return null

  const install = async () => {
    if (!deferred) {
      setShowIosHint((value) => !value)
      return
    }
    deferred.prompt()
    try {
      await deferred.userChoice
    } catch {
      /* the user dismissed the prompt — nothing to do */
    }
    setDeferred(null)
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/40 px-3 py-1.5 text-[11px] font-semibold text-gold-200 transition hover:border-gold-300/80 hover:text-white"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M12 3v11m0 0l-4-4m4 4l4-4M5 17v2a2 2 0 002 2h10a2 2 0 002-2v-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Install app
      </button>
      {showIosHint && (
        <span className="text-[11px] text-slate-400">
          On iPhone or iPad: tap Share, then “Add to Home Screen”.
        </span>
      )}
    </span>
  )
}
