// Today's date in the user's own time zone, as YYYY-MM-DD.
// toISOString alone gives the UTC date, which is still yesterday in the Philippines before 8 AM.
export function todayIso() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

// Lets people type money the way they write it, for example "1,250.50" or "₱1,250".
export function cleanAmount(value) {
  return String(value ?? '').replace(/PHP|[₱$€,\s]/gi, '')
}

const TRANSLATED_ERRORS = [
  'amount_not_positive',
  'amount_negative',
  'category_type_mismatch',
  'duplicate_category',
  'duplicate_budget',
  'receipt_invalid',
  'receipt_too_large',
  'wrong_password',
  'admin_cannot_delete',
  'paid_over_total',
  'members_too_few',
  'members_too_many',
  'members_invalid',
  'position_invalid',
  'nothing_due',
  'round_invalid',
  'too_many_accounts',
]

// Shows a known backend error in the chosen language, and any other error as the backend wrote it.
export function errorText(error, t) {
  return TRANSLATED_ERRORS.includes(error.code) ? t(`app.error.${error.code}`) : error.message
}
