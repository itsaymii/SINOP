import { formatMoney } from '../../lib/money'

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

export function currentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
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
