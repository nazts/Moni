import React, { createContext, useContext, useState, useEffect } from 'react'
import i18n from '../i18n'

const SettingsContext = createContext({})

export const useSettings = () => useContext(SettingsContext)

export function SettingsProvider({ children }) {
  // Try to load from localStorage first for immediate render
  const [language, setLanguage] = useState(() => localStorage.getItem('moni_lang') || 'es')
  const [currency, setCurrency] = useState(() => localStorage.getItem('app_curr') || 'USD')
  const [exchangeRates, setExchangeRates] = useState({ USD: 1 })

  // Initialize translation engine
  useEffect(() => {
    i18n.changeLanguage(language)
    localStorage.setItem('moni_lang', language)
  }, [language])

  // Fetch real-time exchange rates (Base: USD)
  useEffect(() => {
    async function fetchRates() {
      try {
        const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD')
        const data = await response.json()
        setExchangeRates(data.rates)
      } catch (error) {
        console.error("Error fetching exchange rates:", error)
        // Fallback static rates if offline
        setExchangeRates({ USD: 1, EUR: 0.92, GBP: 0.79, MXN: 17.05, COP: 3900 })
      }
    }
    fetchRates()
  }, [])

  // Persist currency choice
  useEffect(() => {
    localStorage.setItem('app_curr', currency)
  }, [currency])

  /**
   * Converts a USD amount to the user's selected currency in real-time.
   * Format: formatCurrency(100) -> "$100.00" (if USD) or "€92.00" (if EUR)
   */
  const formatCurrency = (amountInUSD) => {
    const rate = exchangeRates[currency] || 1
    const convertedAmount = amountInUSD * rate

    // If it's something like 25999.9999 or 26000.0001 due to precision, round it to nearest cent first
    const preciseAmount = Math.round(convertedAmount * 100) / 100

    return new Intl.NumberFormat(language === 'es' ? 'es-ES' : 'en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: preciseAmount % 1 === 0 ? 0 : 2, // remove .00 if it's a clean round number
      maximumFractionDigits: 2
    }).format(preciseAmount)
  }

  // Helper to convert USD value to currently active currency (for input fields)
  // We use Math.round to fix 25999.99999 back to 26000
  const convertFromUSD = (amountInUSD) => {
    const rate = exchangeRates[currency] || 1
    const localAmount = amountInUSD * rate
    return Number((Math.round(localAmount * 100) / 100).toString())
  }

  // Helper to convert local currency value BACK to USD (before saving to Database)
  // We use 6 decimals of precision to avoid losing values due to exact exchange rate division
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
