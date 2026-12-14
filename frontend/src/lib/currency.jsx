import { createContext, useContext, useEffect, useState } from 'react'

import { fetchSettings } from './finance'

// The currency the user picked in Settings, shared by every signed-in page.
const CurrencyContext = createContext('PHP')
const CURRENCY_EVENT = 'sinop:currency'

// Settings calls this after saving, so open pages switch at once.
// eslint-disable-next-line react-refresh/only-export-components
export function announceCurrency(currency) {
  window.dispatchEvent(new CustomEvent(CURRENCY_EVENT, { detail: currency }))
}

export function CurrencyProvider({ authToken, children }) {
  const [currency, setCurrency] = useState('PHP')

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!authToken) {
        return
      }
      try {
        const data = await fetchSettings(authToken)
        if (!cancelled) {
          setCurrency(data?.settings?.currency || 'PHP')
        }
      } catch {
        // Keep the default currency if settings cannot be read.
      }
    }

    function handleChange(event) {
      setCurrency(event.detail || 'PHP')
    }

    load()
    window.addEventListener(CURRENCY_EVENT, handleChange)
    return () => {
      cancelled = true
      window.removeEventListener(CURRENCY_EVENT, handleChange)
    }
  }, [authToken])

  return <CurrencyContext.Provider value={currency}>{children}</CurrencyContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCurrency() {
  return useContext(CurrencyContext)
}
