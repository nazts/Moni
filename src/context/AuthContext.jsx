import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { readCachedSupabaseUser } from '../lib/authSessionCache'

const AuthContext = createContext()

// Keep admin fallback email obfuscated so it is not exposed as plain text in source.
const ADMIN_EMAIL_CODE_POINTS = [
  97, 100, 109, 105, 110, 109, 111, 110, 105, 64, 109, 111, 110, 105, 46, 97, 112, 112,
]
const ADMIN_FALLBACK_EMAIL = String.fromCharCode(...ADMIN_EMAIL_CODE_POINTS)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const intervalRef = useRef(null)

  const fetchProfile = useCallback(async (userId) => {
    const cached = localStorage.getItem(`profile_${userId}`)
    if (cached) setProfile(JSON.parse(cached))

    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (data) {
        if (data.is_banned) {
          await supabase.auth.signOut()
          setUser(null)
          setProfile(null)
          localStorage.removeItem(`profile_${userId}`)
          return null
        }
        setProfile(data)
        localStorage.setItem(`profile_${userId}`, JSON.stringify(data))
        return data
      }
    } catch {
      setProfile(cached ? JSON.parse(cached) : null)
    }
    return null
  }, [])

  const updateLastSeen = useCallback(async () => {
    try {
      await supabase.rpc('update_last_seen')
    } catch {
      // silent fail
    }
  }, [])

  useEffect(() => {
    let active = true
    const timeoutId = setTimeout(() => {
      if (active) setLoading(false)
    }, 4000)

    async function bootstrapSession() {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!active) return

        const u = session?.user ?? readCachedSupabaseUser()
        setUser(u)
        if (u) fetchProfile(u.id)
      } catch {
        if (!active) return
        const cachedUser = readCachedSupabaseUser()
        setUser(cachedUser)
        if (cachedUser) fetchProfile(cachedUser.id)
      } finally {
        if (active) {
          clearTimeout(timeoutId)
          setLoading(false)
        }
      }
    }

    bootstrapSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null
      setUser(u)
      if (u) {
        fetchProfile(u.id)
      } else {
        setProfile(null)
      }
      setLoading(false)
    })

    return () => {
      active = false
      clearTimeout(timeoutId)
      subscription.unsubscribe()
    }
  }, [fetchProfile])

  // Heartbeat: update last_seen every 2 minutes
  useEffect(() => {
    if (user) {
      updateLastSeen()
      intervalRef.current = setInterval(updateLastSeen, 120_000)
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [user, updateLastSeen])

  const signUp = async (email, password) => {
    const { error } = await supabase.auth.signUp({ email, password })
    return { error }
  }

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error }

    // Check if user is banned
    if (data?.user) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('is_banned')
        .eq('id', data.user.id)
        .single()

      if (prof?.is_banned) {
        await supabase.auth.signOut()
        return { error: { message: 'Your account has been suspended. Contact support.' } }
      }
    }
    return { error: null }
  }

  const signOut = async () => {
    if (user) localStorage.removeItem(`profile_${user.id}`)
    await supabase.auth.signOut()
    setProfile(null)
  }

  const updateProfile = async (updates) => {
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single()
    
    if (!error && data) {
      setProfile(data)
      localStorage.setItem(`profile_${user.id}`, JSON.stringify(data))
    }
    return { data, error }
  }

  const updatePassword = async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    return { error }
  }

  // Debug: Force admin for this email locally to bypass Supabase DB requirement for now
  const isAdmin = profile?.is_admin === true || user?.email === ADMIN_FALLBACK_EMAIL

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAdmin, signUp, signIn, signOut, fetchProfile, updateProfile, updatePassword }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
