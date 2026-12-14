import { formatMoney } from './money'

function locale(language) {
  return language === 'tl' ? 'fil-PH' : 'en-PH'
}

export function money(value, currency = 'PHP') {
  return formatMoney(value, currency)
}

export function shortDate(value, language) {
  if (!value) {
    return '—'
  }
  const date = typeof value === 'string' && value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat(locale(language), { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export function dateTime(value, language) {
  if (!value) {
    return '—'
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat(locale(language), { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date)
}

// "2026-12" becomes "Dis 2026" or "Dec 2026".
export function monthLabel(value, language, { withYear = false } = {}) {
  const [year, month] = String(value).split('-').map(Number)
  if (!year || !month) {
    return value
  }
  const options = withYear ? { month: 'short', year: 'numeric' } : { month: 'short' }
  return new Intl.DateTimeFormat(locale(language), options).format(new Date(year, month - 1, 1))
}

export function numberText(value, language) {
  return new Intl.NumberFormat(locale(language)).format(Number(value || 0))
}

// Turns rows into a CSV file and saves it. Values are quoted so commas and quotes stay safe,
// and a value that starts like a formula is prefixed so spreadsheets do not run it.
export function downloadCsv(filename, headers, rows) {
  const escape = (value) => {
    let text = value === null || value === undefined ? '' : String(value)
    if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) {
      text = `'${text}`
    }
    return `"${text.replace(/"/g, '""')}"`
  }
  const lines = [headers.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))]
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

// Today's date as "YYYY-MM-DD" in the user's own time zone (toISOString would use UTC).
export function localIsoDate(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

export function currentMonthKey() {
  return localIsoDate().slice(0, 7)
}

// Moves a "YYYY-MM" key by a number of months.
export function shiftMonth(key, amount) {
  const [year, month] = String(key).split('-').map(Number)
  const date = new Date(year, month - 1 + amount, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

// First and last day of a "YYYY-MM" month, as "YYYY-MM-DD".
export function monthRange(key) {
  const [year, month] = String(key).split('-').map(Number)
  const last = new Date(year, month, 0).getDate()
  const pad = (value) => String(value).padStart(2, '0')
  return { start: `${year}-${pad(month)}-01`, end: `${year}-${pad(month)}-${pad(last)}` }
}

// Whole days from today to an ISO date: 0 today, negative when it has passed.
export function daysUntil(isoDate) {
  if (!isoDate) {
    return null
  }
  const today = new Date(`${localIsoDate()}T00:00:00`)
  const target = new Date(`${isoDate}T00:00:00`)
  return Math.round((target - today) / 86400000)
}

export function longMonthLabel(key, language) {
  const [year, month] = String(key).split('-').map(Number)
  if (!year || !month) {
    return key
  }
  return new Intl.DateTimeFormat(language === 'tl' ? 'fil-PH' : 'en-PH', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1))
}
