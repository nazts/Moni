import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const intervalRef = useRef(null)

  const fetchProfile = useCallback(async (userId) => {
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
          return null
        }
        setProfile(data)
        return data
      }
    } catch {
      // profiles table may not exist yet — graceful fallback
      setProfile(null)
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
    supabase.auth.getSession().then(({ data: { session } }) => {
      const u = session?.user ?? null
      setUser(u)
      if (u) fetchProfile(u.id)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null
      setUser(u)
      if (u) {
        fetchProfile(u.id)
      } else {
        setProfile(null)
      }
    })

    return () => subscription.unsubscribe()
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
    await supabase.auth.signOut()
    setProfile(null)
  }

  // Debug: Force admin for this email locally to bypass Supabase DB requirement for now
  const isAdmin = profile?.is_admin === true || user?.email === 'adminmoni@moni.app'

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAdmin, signUp, signIn, signOut, fetchProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
