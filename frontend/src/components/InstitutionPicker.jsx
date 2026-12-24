import { INSTITUTIONS, initialsOf, institutionFor } from '../lib/institutions'

// A colored circle with the bank's or e-wallet's initials.
export function AccountBadge({ account, size = 'md' }) {
  const institution = institutionFor(account)
  const sizes = size === 'sm' ? 'h-8 w-8 text-[0.65rem]' : 'h-10 w-10 text-xs'
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-black text-white ${sizes}`}
      style={{ backgroundColor: institution?.color || '#64748b' }}
    >
      {initialsOf(institution?.name || account?.name)}
    </span>
  )
}

// Chips for common banks and e-wallets. Picking one fills in the name and type.
export function InstitutionPicker({ value, onPick, label, multiple = false, selected = [] }) {
  return (
    <div>
      {label ? <p className="text-sm font-semibold text-slate-800">{label}</p> : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {INSTITUTIONS.map((item) => {
          const active = multiple ? selected.includes(item.key) : value === item.key
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => onPick(item)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'}`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
              {item.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}
