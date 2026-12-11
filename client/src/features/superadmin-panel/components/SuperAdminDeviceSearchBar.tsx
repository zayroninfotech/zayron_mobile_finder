'use client'

interface SuperAdminDeviceSearchBarProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  id?: string
}

export function SuperAdminDeviceSearchBar({
  value,
  onChange,
  placeholder = 'Search devices...',
  id,
}: SuperAdminDeviceSearchBarProps) {
  return (
    <div className="relative w-full">
      <span
        aria-hidden="true"
        className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[1.125rem] text-slate-400 dark:text-slate-500"
      >
        search
      </span>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-11 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] pl-9 pr-8 font-['Geist',sans-serif] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#F59E0B] focus:outline-none focus:ring-1 focus:ring-[#F59E0B] transition-colors"
      />
      {value && (
        <button
          aria-label="Clear device search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          onClick={() => onChange('')}
          type="button"
        >
          <span className="material-symbols-outlined text-[1rem]">close</span>
        </button>
      )}
    </div>
  )
}
