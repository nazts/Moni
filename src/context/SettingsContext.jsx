import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import i18n from '../i18n'
import { supabase } from '../lib/supabase'

const SettingsContext = createContext({})
const DEFAULT_CURRENCY = 'DOP'
const SUPPORTED_CURRENCIES = ['DOP', 'USD', 'EUR', 'MXN', 'COP', 'GBP']

export const useSettings = () => useContext(SettingsContext)

export function SettingsProvider({ children }) {
  // Try to load from localStorage first for immediate render
  const [language, setLanguage] = useState(() => localStorage.getItem('moni_lang') || 'es')
  const [currency, setCurrencyState] = useState(() => localStorage.getItem('app_curr') || DEFAULT_CURRENCY)

  const setCurrency = (nextCurrency) => {
    const normalized = String(nextCurrency || '').toUpperCase()
    if (!SUPPORTED_CURRENCIES.includes(normalized)) return
    setCurrencyState(normalized)
  }

  const remoteReadyRef = useRef(false)

  const mergeRemotePreferences = async (partialPreferences) => {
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

      const appPreferences = {
        ...(currentFinancialProfile.app_preferences || {}),
        ...partialPreferences,
      }

      await supabase
        .from('profiles')
        .update({
          financial_profile: {
            ...currentFinancialProfile,
            app_preferences: appPreferences,
          },
        })
        .eq('id', userId)
    } catch {
      // Silent fallback to local preferences when offline/unavailable.
    }
  }

  useEffect(() => {
    let mounted = true

    async function loadRemotePreferences() {
      try {
        const { data: authData } = await supabase.auth.getUser()
        const userId = authData?.user?.id
        if (!userId) return

        const { data: profileData } = await supabase
          .from('profiles')
          .select('financial_profile')
          .eq('id', userId)
          .single()

        const appPreferences = profileData?.financial_profile?.app_preferences || {}
        if (!mounted) return

        if (appPreferences.language) setLanguage(appPreferences.language)
        if (appPreferences.currency && SUPPORTED_CURRENCIES.includes(String(appPreferences.currency).toUpperCase())) {
          setCurrencyState(String(appPreferences.currency).toUpperCase())
        }

        if (appPreferences.theme) {
          localStorage.setItem('theme', appPreferences.theme)
          window.dispatchEvent(new CustomEvent('moni-theme-sync', { detail: { theme: appPreferences.theme } }))
        }
      } catch {
        // Keep local preferences when remote profile is unavailable.
      } finally {
        if (mounted) remoteReadyRef.current = true
      }
    }

    loadRemotePreferences()
    return () => { mounted = false }
  }, [])

  // Initialize translation engine
  useEffect(() => {
    i18n.changeLanguage(language)
    localStorage.setItem('moni_lang', language)
  }, [language])

  // Persist currency choice
  useEffect(() => {
    localStorage.setItem('app_curr', currency)
  }, [currency])

  useEffect(() => {
    if (!remoteReadyRef.current) return

    const timeoutId = setTimeout(() => {
      mergeRemotePreferences({ language, currency })
    }, 350)

    return () => clearTimeout(timeoutId)
  }, [language, currency])

  // Amounts are persisted directly; currency only changes formatting per user preference.
  const formatCurrency = (amount) => {
    const preciseAmount = Math.round(Number(amount) || 0)

    return new Intl.NumberFormat(language === 'es' ? 'es-419' : 'en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(preciseAmount)
  }

  // Kept for compatibility with existing callers.
  const convertFromUSD = (amount) => {
    return Number(amount) || 0
  }

  // Kept for compatibility with existing callers.
  const convertToUSD = (amount) => {
    return Number(amount) || 0
  }

  return (
    <SettingsContext.Provider value={{
      language,
      setLanguage,
      currency,
      setCurrency,
      formatCurrency,
      convertFromUSD,
      convertToUSD,
      supportedCurrencies: SUPPORTED_CURRENCIES
    }}>
      {children}
    </SettingsContext.Provider>
  )
}
