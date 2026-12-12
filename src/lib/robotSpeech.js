/**
 * Voice layer for the robot teacher.
 *
 * Both directions use the browser's own Web Speech API: no key, no cost, and
 * no audio ever leaves the student's device. Everything degrades to typed chat
 * when a browser does not support it.
 */

export const SPEECH_LANGS = {
  en: 'en-US',
  it: 'it-IT',
  fr: 'fr-FR',
  es: 'es-ES',
  pt: 'pt-PT'
}

export function speechLang(lang) {
  return SPEECH_LANGS[lang] || SPEECH_LANGS.en
}

function recognitionCtor() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

export function speechSupport() {
  return {
    recognition: !!recognitionCtor(),
    synthesis: typeof window !== 'undefined' && 'speechSynthesis' in window
  }
}

/* ------------------------------------------------------------------ speaking */

let activeUtterances = 0

export function stopSpeaking() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  activeUtterances = 0
  try {
    window.speechSynthesis.cancel()
  } catch {
    /* nothing to cancel */
  }
}

function pickVoice(lang) {
  if (!('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices?.() || []
  if (!voices.length) return null
  const target = speechLang(lang).toLowerCase()
  const prefix = target.split('-')[0]
  return (
    voices.find((voice) => voice.lang?.toLowerCase() === target) ||
    voices.find((voice) => voice.lang?.toLowerCase().startsWith(prefix)) ||
    null
  )
}

/**
 * Speak a reply. Long teaching answers are split into sentence-sized chunks so
 * browsers do not truncate them, and the robot's speaking animation is driven
 * by onStart/onEnd.
 */
export function speak(text, { lang = 'en', rate = 1, pitch = 1.02, onStart, onEnd } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.()
    return false
  }
  const clean = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_#>|`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) {
    onEnd?.()
    return false
  }

  stopSpeaking()
  const chunks = []
  let buffer = ''
  for (const sentence of clean.split(/(?<=[.!?;:])\s+/)) {
    if ((buffer + ' ' + sentence).length > 190) {
      if (buffer) chunks.push(buffer)
      buffer = sentence
    } else {
      buffer = buffer ? `${buffer} ${sentence}` : sentence
    }
  }
  if (buffer) chunks.push(buffer)

  const voice = pickVoice(lang)
  activeUtterances = chunks.length
  let started = false

  chunks.forEach((chunk, index) => {
    const utterance = new SpeechSynthesisUtterance(chunk)
    utterance.lang = speechLang(lang)
    utterance.rate = rate
    utterance.pitch = pitch
    if (voice) utterance.voice = voice
    utterance.onstart = () => {
      if (!started) {
        started = true
        onStart?.()
      }
    }
    utterance.onend = () => {
      activeUtterances -= 1
      if (activeUtterances <= 0 || index === chunks.length - 1) {
        activeUtterances = 0
        onEnd?.()
      }
    }
    utterance.onerror = () => {
      activeUtterances -= 1
      if (activeUtterances <= 0) {
        activeUtterances = 0
        onEnd?.()
      }
    }
    window.speechSynthesis.speak(utterance)
  })
  return true
}

/* ---------------------------------------------------------------- listening */

/**
 * Continuous single-shot recognition. Returns a controller with stop().
 */
export function listen({ lang = 'en', onStart, onInterim, onResult, onEnd, onError } = {}) {
  const Recognition = recognitionCtor()
  if (!Recognition) {
    onError?.('unsupported')
    return { stop() {}, supported: false }
  }

  const recognition = new Recognition()
  recognition.lang = speechLang(lang)
  recognition.interimResults = true
  recognition.continuous = false
  recognition.maxAlternatives = 1

  let finished = false

  recognition.onstart = () => onStart?.()
  recognition.onresult = (event) => {
    let interim = ''
    let final = ''
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index]
      if (result.isFinal) final += result[0].transcript
      else interim += result[0].transcript
    }
    if (interim) onInterim?.(interim)
    if (final) {
      finished = true
      onResult?.(final.trim())
    }
  }
  recognition.onerror = (event) => {
    const code = event?.error || 'error'
    if (code === 'aborted' || code === 'no-speech') onEnd?.()
    else onError?.(code)
  }
  recognition.onend = () => {
    if (!finished) onEnd?.()
  }

  try {
    recognition.start()
  } catch (error) {
    onError?.(error.message || 'start_failed')
  }

  return {
    supported: true,
    stop() {
      try {
        recognition.stop()
      } catch {
        /* already stopped */
      }
    }
  }
}
