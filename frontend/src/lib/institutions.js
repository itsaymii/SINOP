// Ready-made accounts for common Philippine banks and e-wallets.
// Colors are only for the small badge beside an account name.
export const INSTITUTIONS = [
  { key: 'gcash', name: 'GCash', type: 'ewallet', color: '#005CEE' },
  { key: 'maya', name: 'Maya', type: 'ewallet', color: '#00A86B' },
  { key: 'gotyme', name: 'GoTyme', type: 'bank', color: '#00B2A9' },
  { key: 'seabank', name: 'SeaBank', type: 'bank', color: '#F26722' },
  { key: 'bdo', name: 'BDO', type: 'bank', color: '#003A8F' },
  { key: 'bpi', name: 'BPI', type: 'bank', color: '#B0172B' },
  { key: 'metrobank', name: 'Metrobank', type: 'bank', color: '#1D4E9E' },
  { key: 'landbank', name: 'Landbank', type: 'bank', color: '#0B7A3B' },
  { key: 'unionbank', name: 'UnionBank', type: 'bank', color: '#EF7D00' },
  { key: 'securitybank', name: 'Security Bank', type: 'bank', color: '#00A1DE' },
  { key: 'pnb', name: 'PNB', type: 'bank', color: '#1B3C7A' },
  { key: 'rcbc', name: 'RCBC', type: 'bank', color: '#2E3192' },
  { key: 'cash', name: 'Cash', type: 'cash', color: '#16A34A' },
]

const byKey = Object.fromEntries(INSTITUTIONS.map((item) => [item.key, item]))

// Finds the bank or e-wallet of an account, from its saved institution or else its name.
export function institutionFor(account) {
  if (!account) return null
  if (byKey[account.institution]) return byKey[account.institution]
  const name = String(account.name || '').toLowerCase().replace(/\s+/g, '')
  return INSTITUTIONS.find((item) => item.key !== 'cash' && name.includes(item.key)) || null
}

export function initialsOf(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')
}
