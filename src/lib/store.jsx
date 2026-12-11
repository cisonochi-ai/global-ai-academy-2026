import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from './api.js'

const AuthContext = createContext(null)

const DEFAULT_SETTINGS = {
  platformName: 'Global Digital School',
  platformSubtitle: 'AI Technology & Professional Academy',
  defaultLanguage: 'en',
  languages: [],
  paymentsEnabled: false,
  registrationOpen: true,
  certificateSignatory: 'Academic Director',
  certificateNote: '',
  ai: { configured: false, provider: null, model: null, keySource: null, reason: 'unknown', voice: {} }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [ready, setReady] = useState(false)

  const loadSettings = useCallback(async () => {
    try {
      const data = await api('/public/settings')
      setSettings({ ...DEFAULT_SETTINGS, ...data })
      return data
    } catch {
      return null
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      const [me] = await Promise.all([api('/auth/me').catch(() => null), loadSettings()])
      if (!active) return
      if (me?.user) setUser(me.user)
      setReady(true)
    })()
    return () => {
      active = false
    }
  }, [loadSettings])

  const login = useCallback(async (credentials) => {
    const data = await api('/auth/login', { method: 'POST', body: credentials })
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (payload) => {
    const data = await api('/auth/register', { method: 'POST', body: payload })
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } finally {
      setUser(null)
    }
  }, [])

  const refresh = useCallback(async () => {
    const me = await api('/auth/me').catch(() => null)
    if (me?.user) setUser(me.user)
    return me?.user ?? null
  }, [])

  const value = useMemo(
    () => ({ user, setUser, settings, loadSettings, ready, login, register, logout, refresh }),
    [user, settings, loadSettings, ready, login, register, logout, refresh]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
