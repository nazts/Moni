import { Fragment, createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

const ThemeContext = createContext()
const THEME_WASH_MS = 2400

function buildRainDrops() {
  const width = window.innerWidth
  const height = window.innerHeight

  return Array.from({ length: 26 }, (_, i) => {
    const impactY = 70 + Math.random() * Math.max(120, height - 170)
    const startY = -(80 + Math.random() * 220)
    const duration = 520 + Math.random() * 520
    const delay = Math.random() * 1200
    const size = 2.2 + Math.random() * 1.9
    const splashSize = 16 + Math.random() * 22

    return {
      id: `${Date.now()}-${i}`,
      x: 12 + Math.random() * Math.max(40, width - 24),
      impactY,
      startY,
      duration,
      delay,
      size,
      splashSize,
    }
  })
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark')
  const [ripple, setRipple] = useState(null)
  const switchTimerRef = useRef(null)
  const clearTimerRef = useRef(null)
  const remoteReadyRef = useRef(false)

  const mergeRemoteThemePreference = async (nextTheme) => {
    try {
      const { data: authData } = await supabase.auth.getUser()
      const userId = authData?.user?.id
      if (!userId) return

      const { data: profileData } = await supabase
        .from('profiles')
        .select('financial_profile')
        .eq('id', userId)
        .single()

      const currentFinancialProfile = profileData?.financial_profile && typeof profileData.financial_profile === 'object'
        ? profileData.financial_profile
        : {}

      await supabase
        .from('profiles')
        .update({
          financial_profile: {
            ...currentFinancialProfile,
            app_preferences: {
              ...(currentFinancialProfile.app_preferences || {}),
              theme: nextTheme,
            },
          },
        })
        .eq('id', userId)
    } catch {
      // Keep local-only behavior when offline.
    }
  }

  useEffect(() => {
    let mounted = true

    async function loadRemoteTheme() {
      try {
        const { data: authData } = await supabase.auth.getUser()
        const userId = authData?.user?.id
        if (!userId) return

        const { data: profileData } = await supabase
          .from('profiles')
          .select('financial_profile')
          .eq('id', userId)
          .single()

        const remoteTheme = profileData?.financial_profile?.app_preferences?.theme
        if (mounted && (remoteTheme === 'dark' || remoteTheme === 'light')) {
          setTheme(remoteTheme)
        }
      } catch {
        // Keep current local theme.
      } finally {
        if (mounted) remoteReadyRef.current = true
      }
    }

    const handleThemeSync = (event) => {
      const nextTheme = event?.detail?.theme
      if (nextTheme === 'dark' || nextTheme === 'light') setTheme(nextTheme)
    }

    loadRemoteTheme()
    window.addEventListener('moni-theme-sync', handleThemeSync)
    return () => {
      mounted = false
      window.removeEventListener('moni-theme-sync', handleThemeSync)
    }
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('theme', theme)

    if (remoteReadyRef.current) {
      mergeRemoteThemePreference(theme)
    }
  }, [theme])

  useEffect(() => {
    return () => {
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current)
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current)
      document.documentElement.classList.remove('theme-transitioning')
    }
  }, [])

  const toggleTheme = (event) => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const nextTheme = theme === 'dark' ? 'light' : 'dark'

    if (prefersReducedMotion) {
      setTheme(nextTheme)
      return
    }

    const x = event?.clientX ?? window.innerWidth / 2
    const y = event?.clientY ?? window.innerHeight / 2

    document.documentElement.classList.add('theme-transitioning')

    setRipple({
      x,
      y,
      color: nextTheme === 'dark' ? '#121214' : '#F4F5F8',
      id: Date.now(),
      drops: buildRainDrops(),
    })

    if (switchTimerRef.current) clearTimeout(switchTimerRef.current)
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current)

    // Switch theme near the end of the wash so the change feels gradual.
    switchTimerRef.current = setTimeout(() => {
      setTheme(nextTheme)
    }, Math.round(THEME_WASH_MS * 0.72))

    clearTimerRef.current = setTimeout(() => {
      setRipple(null)
      document.documentElement.classList.remove('theme-transitioning')
    }, THEME_WASH_MS)
  }

  return (
    <>
      <ThemeContext.Provider value={{ theme, toggleTheme }}>
        {children}
      </ThemeContext.Provider>

      {ripple && (
        <div className="theme-ripple-layer" aria-hidden="true">
          <span className="theme-rain-tint" style={{ background: ripple.color }} />
          {ripple.drops.map((drop) => (
            <Fragment key={drop.id}>
              <span
                className="theme-rain-drop"
                style={{
                  left: `${drop.x}px`,
                  top: '0px',
                  width: `${drop.size}px`,
                  height: `${drop.size * 2.8}px`,
                  background: ripple.color,
                  '--drop-start-y': `${drop.startY}px`,
                  '--drop-end-y': `${drop.impactY}px`,
                  animationDelay: `${drop.delay}ms`,
                  animationDuration: `${drop.duration}ms`,
                }}
              />
              <span
                className="theme-rain-splash"
                style={{
                  left: `${drop.x}px`,
                  top: `${drop.impactY}px`,
                  width: `${drop.splashSize}px`,
                  height: `${drop.splashSize * 0.4}px`,
                  borderColor: ripple.color,
                  animationDelay: `${drop.delay + drop.duration - 80}ms`,
                }}
              />
              <span
                className="theme-rain-splash-dot"
                style={{
                  left: `${drop.x}px`,
                  top: `${drop.impactY}px`,
                  color: ripple.color,
                  animationDelay: `${drop.delay + drop.duration - 70}ms`,
                }}
              />
            </Fragment>
          ))}
        </div>
      )}
    </>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext)
