import { useEffect, useState } from 'react'

import { fetchSettings } from './finance'

// The user's currency from Settings, shared by every page. Settings announces a
// change with the 'sinop:currency' event so open pages update at once.
let cachedCurrency = null
let cachedToken = null

export function announceCurrency(currency) {
  cachedCurrency = currency
  window.dispatchEvent(new CustomEvent('sinop:currency', { detail: currency }))
}

export function useCurrency(authToken) {
  const [currency, setCurrency] = useState(() => (cachedToken === authToken && cachedCurrency) || 'PHP')

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!authToken || (cachedToken === authToken && cachedCurrency)) {
        return
      }
      try {
        const data = await fetchSettings(authToken)
        cachedToken = authToken
        cachedCurrency = data?.settings?.currency || 'PHP'
        if (!cancelled) {
          setCurrency(cachedCurrency)
        }
      } catch {
        // Keep the default currency if settings cannot be read.
      }
    }

    function handleChange(event) {
      setCurrency(event.detail || 'PHP')
    }

    load()
    window.addEventListener('sinop:currency', handleChange)
    return () => {
      cancelled = true
      window.removeEventListener('sinop:currency', handleChange)
    }
  }, [authToken])

  return currency
}
