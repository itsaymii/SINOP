const LOCALE_BY_CURRENCY = {
  PHP: 'en-PH',
  USD: 'en-US',
  EUR: 'de-DE',
}

export function formatMoney(value, currency = 'PHP', { maximumFractionDigits = 2 } = {}) {
  const amount = Number(value || 0)
  const code = LOCALE_BY_CURRENCY[currency] ? currency : 'PHP'

  return new Intl.NumberFormat(LOCALE_BY_CURRENCY[code], {
    style: 'currency',
    currency: code,
    maximumFractionDigits,
  }).format(Number.isFinite(amount) ? amount : 0)
}
