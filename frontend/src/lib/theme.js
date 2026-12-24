// Light or dark look. Saved in the browser so the page opens in the right look at once,
// and in Settings on the server so it follows the user to other devices.
const STORAGE_KEY = 'sinop-theme'

function readStored() {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function isDarkMode() {
  return readStored() === 'dark'
}

export function applyTheme(dark) {
  document.documentElement.classList.toggle('dark', Boolean(dark))
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1220' : '#f4f8fb')
  try {
    window.localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light')
  } catch {
    // The look still changes for this visit.
  }
}
