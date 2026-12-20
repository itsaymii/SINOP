import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import { translations } from './translations'

// eslint-disable-next-line react-refresh/only-export-components
export const LANGUAGES = [
  { code: 'tl', label: 'Tagalog', htmlLang: 'fil' },
  { code: 'en', label: 'English', htmlLang: 'en' },
]

const DEFAULT_LANGUAGE = 'tl'
const STORAGE_KEY = 'sinop-language'

const LanguageContext = createContext(null)

function readStoredLanguage() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return LANGUAGES.some((language) => language.code === stored) ? stored : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

function interpolate(text, values) {
  if (!values) {
    return text
  }

  return text.replace(/\{(\w+)\}/g, (match, name) => (values[name] ?? match))
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readStoredLanguage)

  useEffect(() => {
    const current = LANGUAGES.find((item) => item.code === language)
    document.documentElement.lang = current?.htmlLang || 'fil'
  }, [language])

  const setLanguage = useCallback((code) => {
    if (!LANGUAGES.some((item) => item.code === code)) {
      return
    }

    setLanguageState(code)

    try {
      window.localStorage.setItem(STORAGE_KEY, code)
    } catch {
      // The choice still applies for this visit if storage is unavailable.
    }
  }, [])

  const t = useCallback(
    (key, values) => {
      const text = translations[language]?.[key] ?? translations.en[key] ?? key
      return interpolate(text, values)
    },
    [language]
  )

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  const context = useContext(LanguageContext)

  if (!context) {
    throw new Error('useLanguage must be used inside LanguageProvider')
  }

  return context
}
