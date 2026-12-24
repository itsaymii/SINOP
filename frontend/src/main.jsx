import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { LanguageProvider } from './i18n/LanguageContext'
import { applyTheme, isDarkMode } from './lib/theme'

// Open in the look the user picked last time, before anything is drawn.
applyTheme(isDarkMode() && !window.location.pathname.startsWith('/admin'))

// Makes the app installable and lets it open without internet. Only in the built app,
// because a service worker would keep old files around while developing.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </LanguageProvider>
  </StrictMode>,
)
