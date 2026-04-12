import React, { createContext, useContext, useState, useEffect } from 'react'
import i18n from '../i18n'

const SettingsContext = createContext({})

export const useSettings = () => useContext(SettingsContext)

export function SettingsProvider({ children }) {
  // Try to load from localStorage first for immediate render
  const [language, setLanguage] = useState(() => localStorage.getItem('moni_lang') || 'es')
  const [currency, setCurrency] = useState(() => localStorage.getItem('app_curr') || 'USD')
  
  const initialRates = JSON.parse(localStorage.getItem('moni_rates')) || { USD: 1, EUR: 0.92, GBP: 0.79, MXN: 17.05, COP: 3900, DOP: 58.5 }
  const [exchangeRates, setExchangeRates] = useState(initialRates)

  // Initialize translation engine
  useEffect(() => {
    i18n.changeLanguage(language)
    localStorage.setItem('moni_lang', language)
  }, [language])

  // Fetch real-time exchange rates (Base: USD) only if not cached
  useEffect(() => {
    async function fetchRates() {
      if (localStorage.getItem('moni_rates')) return // avoid fluctuating historical records
      try {
        const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD')
        const data = await response.json()
        setExchangeRates(data.rates)
        localStorage.setItem('moni_rates', JSON.stringify(data.rates))
      } catch (error) {
        console.error("Error fetching exchange rates:", error)
      }
    }
    fetchRates()
  }, [])

  // Persist currency choice
  useEffect(() => {
    localStorage.setItem('app_curr', currency)
  }, [currency])

  /**
   * Converts a USD amount to the user's selected currency.
   * Format: formatCurrency(100) -> "$100" (if USD) or "€92" (if EUR)
   */
  const formatCurrency = (amountInUSD) => {
    const rate = exchangeRates[currency] || 1
    const convertedAmount = amountInUSD * rate

    // The user specifically asked to remove decimals for history precision logic
    const preciseAmount = Math.round(convertedAmount)

    return new Intl.NumberFormat(language === 'es' ? 'es-419' : 'en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(preciseAmount)
  }

  // Helper to convert USD value to currently active currency (for input fields)
  const convertFromUSD = (amountInUSD) => {
    const rate = exchangeRates[currency] || 1
    const localAmount = amountInUSD * rate
    return Math.round(localAmount)
  }

  // Helper to convert local currency value BACK to USD (before saving to Database)
  const convertToUSD = (localAmount) => {
    const rate = exchangeRates[currency] || 1
    return Number((localAmount / rate).toFixed(6))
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
      supportedCurrencies: Object.keys(exchangeRates).length > 1 ? Object.keys(exchangeRates) : ['USD', 'EUR', 'GBP', 'MXN', 'COP']
    }}>
      {children}
    </SettingsContext.Provider>
  )
}
