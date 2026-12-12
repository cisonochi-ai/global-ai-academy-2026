import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../lib/api.js'
import { useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { robotGreeting, robotIdentity } from '../lib/robotIdentity.js'
import { listen, speak, speechSupport, stopSpeaking } from '../lib/robotSpeech.js'
import RobotAvatar from './RobotAvatar.jsx'
import RobotDemo from './RobotDemo.jsx'
import '../robot.css'

/**
 * AI ROBOT TEACHER — the student's personal teacher for one course.
 *
 * Sits beside the material as a floating launcher that opens a side panel
 * (bottom sheet on phones), so the lesson never moves. It is grounded in the
 * course and the exact lesson being read, and it can SHOW how something is done
 * with an interactive demonstration instead of only describing it.
 */
export default function RobotTeacher({
  courseSlug,
  lessonId,
  courseTitle,
  lessonTitle,
  departmentTitle,
  departmentSlug,
  summary,
  defaultOpen = false
}) {
  const { user } = useAuth()
  const { lang } = useI18n()
  const identity = useMemo(
    () => robotIdentity({ courseTitle, departmentTitle, departmentSlug, summary }),
    [courseTitle, departmentTitle, departmentSlug, summary]
  )
  const support = useMemo(() => speechSupport(), [])

  const [open, setOpen] = useState(defaultOpen)
  const [view, setView] = useState('panel')
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sessionId, setSessionId] = useState(null)
  const [context, setContext] = useState(null)
  const [selection, setSelection] = useState('')
  const [voice, setVoice] = useState(() => {
    try {
      return localStorage.getItem('gds.robot.voice') === '1'
    } catch {
      return false
    }
  })
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [level, setLevel] = useState('beginner')
  const [practice, setPractice] = useState(null)
  const [practiceAnswer, setPracticeAnswer] = useState('')
  const [graded, setGraded] = useState(null)

  const bodyRef = useRef(null)
  const recognitionRef = useRef(null)
  const greeted = useRef(false)

  /* --------------------------------------------------------------- context */
  useEffect(() => {
    if (!open || context) return undefined
    let alive = true
    const query = `courseSlug=${encodeURIComponent(courseSlug || '')}${lessonId ? `&lessonId=${encodeURIComponent(lessonId)}` : ''}`
    api(`/robot/context?${query}`)
      .then((data) => {
        if (!alive) return
        setContext(data)
        if (data?.course?.level) setLevel(data.course.level)
      })
      .catch(() => {
        /* the robot still works without the context probe */
      })
    return () => {
      alive = false
    }
  }, [open, context, courseSlug, lessonId])

  /* -------------------------------------------------------------- greeting */
  useEffect(() => {
    if (!open || greeted.current) return
    greeted.current = true
    const text = robotGreeting(identity, lessonTitle)
    setMessages((prev) =>
      prev.length ? prev : [{ id: 'greeting', role: 'bot', text, source: null, demo: null, notice: null }]
    )
  }, [open, identity, lessonTitle])

  /* ------------------------------------------------ selected-text explaining */
  useEffect(() => {
    if (!open) return undefined
    const capture = () => {
      const selected = typeof window !== 'undefined' ? String(window.getSelection?.() || '').trim() : ''
      if (selected.length >= 12 && selected.length <= 1500) setSelection(selected)
    }
    document.addEventListener('mouseup', capture)
    document.addEventListener('touchend', capture)
    return () => {
      document.removeEventListener('mouseup', capture)
      document.removeEventListener('touchend', capture)
    }
  }, [open])

  /* ------------------------------------------------------------- behaviour */
  const narrate = useCallback(
    (text) => {
      if (!voice) return
      speak(text, {
        lang,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false)
      })
    },
    [voice, lang]
  )

  const send = useCallback(
    async (text, mode = 'teach') => {
      const question = String(text || '').trim()
      if (!question && !selection) return
      if (!user) {
        setError('Sign in to keep your robot teacher’s memory of your progress.')
        return
      }
      if (busy) return
      setBusy(true)
      setError('')
      const spokenQuestion = question || 'Explain the passage I selected.'
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text: spokenQuestion, source: null, demo: null, notice: null }
      ])
      setInput('')
      try {
        const data = await api('/robot/ask', {
          method: 'POST',
          body: {
            courseSlug,
            lessonId,
            message: spokenQuestion,
            selection: selection || undefined,
            mode,
            level,
            language: lang,
            sessionId
          }
        })
        setSessionId(data.sessionId)
        setSelection('')
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            role: 'bot',
            text: data.reply,
            demo: data.demo || null,
            source: data.source,
            notice: data.notice || (data.providerError ? `Model error: ${data.providerError}` : null)
          }
        ])
        if (data.demo?.practice?.question) {
          setPractice(data.demo.practice)
          setPracticeAnswer('')
          setGraded(null)
        }
        if (voice) narrate(data.reply)
      } catch (err) {
        setError(err.message || 'The robot could not answer just now. Please try again.')
      } finally {
        setBusy(false)
      }
    },
    [busy, courseSlug, lessonId, lang, level, narrate, selection, sessionId, user, voice]
  )

  const checkAnswer = useCallback(async () => {
    if (!practice || !practiceAnswer.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const data = await api('/robot/check', {
        method: 'POST',
        body: {
          courseSlug,
          lessonId,
          question: practice.question,
          answer: practiceAnswer,
          language: lang
        }
      })
      setGraded(data)
      setMessages((prev) => [
        ...prev,
        { id: `g-${Date.now()}`, role: 'bot', text: data.reply, source: data.source, demo: null, notice: data.notice }
      ])
      if (voice) narrate(data.reply)
    } catch (err) {
      setError(err.message || 'The answer could not be checked just now.')
    } finally {
      setBusy(false)
    }
  }, [busy, courseSlug, lessonId, lang, narrate, practice, practiceAnswer, voice])

  const toggleMic = useCallback(() => {
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    if (!support.recognition) {
      setError('This browser has no microphone input. Chrome, Edge and Safari support it — you can keep typing here.')
      return
    }
    stopSpeaking()
    setSpeaking(false)
    setError('')
    recognitionRef.current = listen({
      lang,
      onStart: () => setListening(true),
      onInterim: (text) => setInput(text),
      onResult: (text) => {
        setListening(false)
        setInput('')
        send(text)
      },
      onEnd: () => setListening(false),
      onError: (code) => {
        setListening(false)
        setError(
          code === 'not-allowed'
            ? 'Microphone permission was blocked. Allow the microphone in your browser settings, or type instead.'
            : `Voice input stopped (${code}). You can type your question instead.`
        )
      }
    })
  }, [lang, listening, send, support.recognition])

  const toggleVoice = () => {
    const next = !voice
    setVoice(next)
    try {
      localStorage.setItem('gds.robot.voice', next ? '1' : '0')
    } catch {
      /* storage unavailable */
    }
    if (!next) {
      stopSpeaking()
      setSpeaking(false)
    }
  }

  const close = () => {
    stopSpeaking()
    setSpeaking(false)
    recognitionRef.current?.stop?.()
    setListening(false)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    return () => {
      stopSpeaking()
      recognitionRef.current?.stop?.()
    }
  }, [])

  useEffect(() => {
    if (!bodyRef.current) return
    bodyRef.current.scrollTop = bodyRef.current.scrollHeight
  }, [messages, busy, practice, graded])

  const avatarState = listening ? 'listening' : speaking ? 'speaking' : busy ? 'thinking' : graded?.score >= 8 ? 'happy' : 'idle'

  if (!open) {
    return (
      <button
        type="button"
        className="rt-fab"
        style={{ '--rt-accent': identity.accent }}
        onClick={() => setOpen(true)}
        aria-label={`Open ${identity.name}, your AI robot teacher`}
      >
        <span className="rt-fab-dot" aria-hidden="true" />
        <RobotAvatar state="idle" accent={identity.accent} size="sm" title={`${identity.name} robot`} />
        <span className="rt-fab-copy">
          <span className="rt-fab-name">{identity.name}</span>
          <span className="rt-fab-sub">Ask your robot</span>
        </span>
      </button>
    )
  }

  return (
    <section
      className="rt-panel"
      data-view={view}
      style={{ '--rt-accent': identity.accent }}
      role="dialog"
      aria-label={`${identity.name} — AI robot teacher`}
    >
      <header className="rt-head">
        <RobotAvatar state={avatarState} accent={identity.accent} size="sm" title={`${identity.name} robot`} />
        <div className="rt-head-meta">
          <p className="rt-head-name">
            {identity.name}
            <span className="rt-badge" data-live={context?.ai?.configured ? 'true' : 'false'}>
              {context?.ai?.configured ? 'Live AI' : 'Lesson-grounded'}
            </span>
          </p>
          <p className="rt-head-sub">
            {identity.tagline} · {lessonTitle || courseTitle || 'your course'}
          </p>
        </div>
        <button
          type="button"
          className="rt-head-btn"
          aria-pressed={voice}
          onClick={toggleVoice}
          title={voice ? 'Spoken replies on' : 'Spoken replies off'}
          aria-label="Toggle spoken replies"
        >
          {voice ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M11 5L6 9H3v6h3l5 4z" />
              <path d="M15.5 8.5a5 5 0 010 7" />
              <path d="M18.5 5.5a9 9 0 010 13" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M11 5L6 9H3v6h3l5 4z" />
              <path d="M17 9l4 6M21 9l-4 6" />
            </svg>
          )}
        </button>
        <button
          type="button"
          className="rt-head-btn"
          onClick={() => setView(view === 'panel' ? 'full' : 'panel')}
          aria-label="Resize robot panel"
          title="Resize"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 10V4h6M20 14v6h-6" />
          </svg>
        </button>
        <button type="button" className="rt-head-btn" onClick={close} aria-label="Close robot teacher">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div className="rt-body" ref={bodyRef} aria-live="polite">
        {messages.map((message) => (
          <Bubble key={message.id} message={message} accent={identity.accent} narrate={voice ? narrate : undefined} />
        ))}

        {busy && (
          <div className="rt-msg rt-msg--bot" style={{ opacity: 0.7 }}>
            {identity.name} is working it out…
          </div>
        )}

        {practice && (
          <div className="rt-practice">
            <p className="rt-sim-label" style={{ color: '#ffe9b8' }}>
              <span>Practice with {identity.name}</span>
              <span>not marked as an exam</span>
            </p>
            <p style={{ marginTop: 4 }}>{practice.question}</p>
            {practice.hint && <p style={{ opacity: 0.8, fontSize: '0.66rem' }}>Hint: {practice.hint}</p>}
            <textarea
              value={practiceAnswer}
              onChange={(event) => setPracticeAnswer(event.target.value)}
              placeholder="Type your answer — I will check it and explain any mistakes."
              aria-label="Your practice answer"
            />
            <div className="rt-practice-actions">
              <button type="button" onClick={checkAnswer} disabled={busy || !practiceAnswer.trim()}>
                Check my answer
              </button>
              <button
                type="button"
                className="ghost"
                onClick={() => send('Give me another practice question on a different part of this lesson.', 'practice')}
                disabled={busy}
              >
                Another exercise
              </button>
            </div>
            {graded && (
              <p className="rt-score">
                Score <strong>{graded.score ?? '—'}</strong>/10
                {graded.verdict ? ` · ${graded.verdict}` : ''}
              </p>
            )}
          </div>
        )}

        {selection && (
          <div className="rt-selection">
            <p>“{selection.length > 140 ? `${selection.slice(0, 140)}…` : selection}”</p>
            <button type="button" onClick={() => send('Explain this passage in simple steps.', 'explain')} disabled={busy}>
              Explain
            </button>
          </div>
        )}

        {error && (
          <div className="rt-msg rt-msg--bot" style={{ borderColor: '#fca5a5', color: '#b91c1c' }}>
            {error}
          </div>
        )}

        <div className="rt-quick">
          <button type="button" onClick={() => send('Explain this section in simple steps.', 'explain')} disabled={busy}>
            Explain this
          </button>
          <button type="button" onClick={() => send('Show me how to do this step by step.', 'demonstrate')} disabled={busy}>
            Show me how
          </button>
          <button type="button" onClick={() => send('Give me a concrete example from this lesson.', 'teach')} disabled={busy}>
            Example
          </button>
          <button type="button" onClick={() => send('What should I do next in this course?', 'teach')} disabled={busy}>
            What next?
          </button>
          <button type="button" onClick={() => send('Practise with me — give me one exercise.', 'practice')} disabled={busy}>
            Practise
          </button>
        </div>
      </div>

      <footer className="rt-composer">
        <div className="rt-input-row">
          <button
            type="button"
            className="rt-icon-btn"
            data-active={listening}
            onClick={toggleMic}
            aria-label={listening ? 'Stop listening' : 'Speak to the robot'}
            title={support.recognition ? 'Speak to the robot' : 'Microphone not available in this browser'}
          >
            {listening ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <rect x="7" y="7" width="10" height="10" rx="2" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0014 0M12 18v3" />
              </svg>
            )}
          </button>
          <textarea
            className="rt-input"
            rows={1}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                send(input)
              }
            }}
            placeholder={`Ask ${identity.name} anything about this lesson…`}
            aria-label="Your message to the robot teacher"
          />
          <button
            type="button"
            className="rt-icon-btn rt-send"
            onClick={() => send(input)}
            disabled={busy || (!input.trim() && !selection)}
            aria-label="Send message"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12l16-8-6 16-2.5-6.5z" />
            </svg>
          </button>
        </div>
        <div className="rt-foot">
          <span>
            {support.recognition
              ? listening
                ? 'Listening… speak now'
                : 'Tap the mic to speak, or type'
              : 'Typing mode — this browser has no microphone'}
          </span>
          <label>
            Level{' '}
            <select value={level} onChange={(event) => setLevel(event.target.value)} aria-label="Explanation level">
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
        </div>
      </footer>
    </section>
  )
}

function Bubble({ message, accent, narrate }) {
  const isUser = message.role === 'user'
  return (
    <div className={`rt-msg ${isUser ? 'rt-msg--user' : 'rt-msg--bot'}`}>
      {!isUser && message.source && (
        <span className="rt-msg-src">
          {message.source === 'ai' ? '◆ AI teacher' : '◆ Course material'}
        </span>
      )}
      <div>{message.text}</div>
      {message.demo && <RobotDemo demo={message.demo} accent={accent} narrate={narrate} />}
      {message.notice && <p className="rt-msg-note">{message.notice}</p>}
    </div>
  )
}
