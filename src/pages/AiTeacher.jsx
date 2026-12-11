import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { UI_LANGUAGES, useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { Badge, ErrorNote, Icon, Loading, RichText, Spinner, formatDate, useApi, useDocumentTitle } from '../components/ui.jsx'

const SpeechRecognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

function Message({ message, onSpeak, speaking }) {
  const isUser = message.role === 'user'
  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <span
        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          isUser ? 'bg-ink-900 text-white' : 'bg-brand-100 text-brand-700'
        }`}
      >
        {isUser ? 'ME' : <Icon name="spark" className="h-4 w-4" />}
      </span>
      <div className={`min-w-0 max-w-[85%] rounded-2xl px-4 py-3 ${isUser ? 'bg-ink-900 text-white' : 'bg-white ring-1 ring-slate-200'}`}>
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
        ) : (
          <RichText text={message.content} />
        )}
        {!isUser && (
          <div className="mt-2 flex items-center gap-3 border-t border-slate-100 pt-2">
            {message.source === 'curriculum' && (
              <span className="text-[10px] font-bold uppercase tracking-wide text-amber-600">curriculum guide</span>
            )}
            {onSpeak && (
              <button
                type="button"
                onClick={() => onSpeak(message.content)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline"
              >
                <Icon name="speaker" className="h-3.5 w-3.5" />
                {speaking ? '…' : 'listen'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function AiTeacher() {
  const { t, language } = useI18n()
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const courseSlug = searchParams.get('course') || ''
  const lessonId = searchParams.get('lesson') || ''

  const { data: status } = useApi('/ai/status')
  const { data: courseData } = useApi('/public/courses')
  const [conversations, setConversations] = useState([])
  const [conversationId, setConversationId] = useState(null)
  const [messages, setMessages] = useState([])
  const [mode, setMode] = useState('teach')
  const [selectedCourse, setSelectedCourse] = useState(courseSlug)
  const [voiceLang, setVoiceLang] = useState(language || 'en')
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [loadingConversation, setLoadingConversation] = useState(false)
  const recognitionRef = useRef(null)
  const scrollRef = useRef(null)
  useDocumentTitle(t('nav.ai'))

  const courses = courseData?.courses || []
  const modes = status?.modes?.length ? status.modes : ['teach', 'explain', 'example', 'practice', 'evaluate', 'next']
  const supportsSpeechOutput = typeof window !== 'undefined' && 'speechSynthesis' in window

  const loadConversations = useCallback(async () => {
    if (!user) return
    try {
      const data = await api('/ai/conversations')
      setConversations(data.conversations || [])
    } catch {
      setConversations([])
    }
  }, [user])

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  useEffect(() => {
    if (!selectedCourse) return
    const match = courses.find((course) => course.slug === selectedCourse)
    if (match) setSelectedCourse(match.slug)
  }, [courses, selectedCourse])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, busy])

  useEffect(() => {
    return () => {
      if (recognitionRef.current) recognitionRef.current.stop()
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [])

  const speak = useCallback(
    (text) => {
      if (!supportsSpeechOutput) return
      const synth = window.speechSynthesis
      synth.cancel()
      const utterance = new SpeechSynthesisUtterance(String(text).replace(/[*#_`]/g, '').slice(0, 1200))
      utterance.lang = (UI_LANGUAGES.find((item) => item.code === voiceLang)?.speech) || voiceLang
      utterance.rate = 0.98
      utterance.onstart = () => setSpeaking(true)
      utterance.onend = () => setSpeaking(false)
      utterance.onerror = () => setSpeaking(false)
      synth.speak(utterance)
    },
    [supportsSpeechOutput, voiceLang]
  )

  const openConversation = async (id) => {
    setLoadingConversation(true)
    setError('')
    try {
      const data = await api(`/ai/conversations/${id}`)
      setConversationId(id)
      setMessages(
        (data.conversation.messages || []).map((message) => ({
          role: message.role,
          content: message.content,
          source: message.source
        }))
      )
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    } finally {
      setLoadingConversation(false)
    }
  }

  const startNew = () => {
    setConversationId(null)
    setMessages([])
    setNotice('')
    setError('')
  }

  const removeConversation = async (id) => {
    try {
      await api(`/ai/conversations/${id}`, { method: 'DELETE' })
      setConversations((prev) => prev.filter((conversation) => conversation.id !== id))
      if (conversationId === id) startNew()
    } catch (err) {
      setError(t(`error.${err.message}`) || err.message)
    }
  }

  const send = async (event) => {
    event?.preventDefault?.()
    const text = input.trim()
    if (!text || busy) return
    setInput('')
    setError('')
    setNotice('')
    setMessages((prev) => [...prev, { role: 'user', content: text }])
    setBusy(true)
    try {
      const data = await api('/ai/chat', {
        method: 'POST',
        body: {
          message: text,
          courseSlug: selectedCourse || undefined,
          lessonId: lessonId || undefined,
          conversationId: conversationId || undefined,
          mode,
          language: voiceLang
        }
      })
      setConversationId(data.conversationId)
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply, source: data.source }])
      if (data.notice) setNotice(data.notice)
      loadConversations()
      if (supportsSpeechOutput && data.reply) speak(data.reply)
    } catch (err) {
      const fallback = err?.data
      if (fallback?.reply) {
        setConversationId(fallback.conversationId ?? conversationId)
        setMessages((prev) => [...prev, { role: 'assistant', content: fallback.reply, source: fallback.source || 'curriculum' }])
        setNotice(fallback.notice || t('ai.notConnectedNotice'))
        loadConversations()
      } else {
        setError(t(`error.${err.message}`) || err.message)
      }
    } finally {
      setBusy(false)
    }
  }

  const toggleListening = () => {
    if (!SpeechRecognition) {
      setNotice(t('ai.voiceUnsupported'))
      return
    }
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = (UI_LANGUAGES.find((item) => item.code === voiceLang)?.speech) || voiceLang
    recognition.interimResults = true
    recognition.continuous = false
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(' ')
      setInput(transcript)
    }
    recognition.onerror = () => {
      setListening(false)
      setNotice(t('ai.voiceError'))
    }
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
    recognition.start()
    setListening(true)
  }

  const starterPrompts = useMemo(
    () => [t('ai.prompt1'), t('ai.prompt2'), t('ai.prompt3'), t('ai.prompt4')],
    [t]
  )

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">{t('ai.eyebrow')}</p>
          <h1 className="mt-1 text-3xl font-extrabold">{t('ai.title')}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">{t('ai.lead')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={status?.configured ? 'green' : 'amber'}>
            {status?.configured ? t('ai.connected') : t('ai.notConnected')}
          </Badge>
          {status?.model && <span className="hidden font-mono text-xs text-slate-500 sm:inline">{status.model}</span>}
        </div>
      </div>

      {!status?.configured && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">{t('ai.notConnectedTitle')}</p>
          <p className="mt-1 text-[13px] leading-relaxed">{t('ai.notConnectedBody')}</p>
          {status?.reason && <p className="mt-1 font-mono text-[11px] text-amber-700">{status.reason}</p>}
        </div>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-3">
          <div className="card p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('ai.history')}</p>
              <button type="button" onClick={startNew} className="text-xs font-semibold text-brand-700 hover:underline">
                {t('action.newChat')}
              </button>
            </div>
            <div className="mt-3 max-h-64 space-y-1 overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="text-xs text-slate-500">{t('ai.noHistory')}</p>
              ) : (
                conversations.map((conversation) => (
                  <div key={conversation.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openConversation(conversation.id)}
                      className={`min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left text-xs ${
                        conversationId === conversation.id ? 'bg-brand-50 font-semibold text-brand-800' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className="block truncate">{conversation.title || t('ai.untitled')}</span>
                      <span className="text-[10px] text-slate-400">{formatDate(conversation.updatedAt)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeConversation(conversation.id)}
                      aria-label={t('action.delete')}
                      className="rounded p-1 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:text-rose-600"
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card space-y-3 p-4">
            <label className="block text-xs font-semibold text-slate-600">
              {t('label.course')}
              <select className="input mt-1 text-sm" value={selectedCourse} onChange={(event) => setSelectedCourse(event.target.value)}>
                <option value="">{t('ai.anyCourse')}</option>
                {courses.map((course) => (
                  <option key={course.slug} value={course.slug}>{course.title}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              {t('ai.language')}
              <select className="input mt-1 text-sm" value={voiceLang} onChange={(event) => setVoiceLang(event.target.value)}>
                {UI_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>{item.label}</option>
                ))}
              </select>
            </label>
            <div>
              <p className="text-xs font-semibold text-slate-600">{t('ai.mode')}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {modes.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setMode(item)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      mode === item ? 'bg-ink-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t(`ai.mode.${item}`)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        <section className="card flex min-h-[520px] flex-col p-0">
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 && !loadingConversation ? (
              <div className="mx-auto max-w-lg py-8 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                  <Icon name="spark" className="h-6 w-6" />
                </span>
                <h2 className="mt-3 text-lg font-bold">{t('ai.emptyTitle')}</h2>
                <p className="mt-1 text-sm text-slate-600">{t('ai.emptyLead')}</p>
                <div className="mt-4 grid gap-2 text-left">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setInput(prompt)}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : loadingConversation ? (
              <Loading />
            ) : (
              messages.map((message, index) => (
                <Message key={`${index}-${message.role}`} message={message} onSpeak={supportsSpeechOutput ? speak : null} speaking={speaking} />
              ))
            )}
            {busy && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Spinner className="h-4 w-4" />
                {t('ai.thinking')}
              </div>
            )}
          </div>

          {(error || notice) && (
            <div className="px-5">
              {error && <ErrorNote>{error}</ErrorNote>}
              {notice && !error && (
                <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{notice}</p>
              )}
            </div>
          )}

          <form onSubmit={send} className="border-t border-slate-200 p-3">
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={toggleListening}
                aria-label={t('action.speak')}
                className={`btn-icon ${listening ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                <Icon name="mic" className="h-5 w-5" />
              </button>
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) send(event)
                }}
                rows={2}
                placeholder={t('ai.placeholder')}
                className="input max-h-32 min-h-[52px] flex-1 resize-none text-sm"
              />
              <button type="submit" className="btn-primary h-[52px] px-4" disabled={busy || !input.trim()}>
                <Icon name="send" className="h-5 w-5" />
                <span className="hidden sm:inline">{t('action.send')}</span>
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">{t('ai.voiceHint')}</p>
          </form>
        </section>
      </div>

      {!user && (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          <Link to="/login" className="font-semibold text-brand-700 hover:underline">{t('nav.login')}</Link>{' '}
          {t('ai.loginToSave')}
        </div>
      )}
    </div>
  )
}
