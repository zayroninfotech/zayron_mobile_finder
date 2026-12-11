// # GmailInput Component
// Email input with Gmail validation

'use client'

interface GmailInputProps {
  value: string
  onChange: (value: string) => void
  label?: string
  placeholder?: string
  error?: string
  required?: boolean
  appearance?: 'light' | 'dark'
}

export function GmailInput({
  value,
  onChange,
  label = 'Email Address',
  placeholder = 'you@gmail.com',
  error,
  required = true,
  appearance = 'light',
}: GmailInputProps) {
  const isDark = appearance === 'dark'
  return (
    <div>
      <label className={`mb-1 block text-sm font-medium ${isDark ? 'text-slate-200' : 'text-gray-700'}`}>
        {label}
      </label>
      <input
        type="email"
        value={value}
        onChange={(e) => onChange(e.target.value.toLowerCase())}
        placeholder={placeholder}
        className={`w-full rounded-lg border px-4 py-2 focus:ring-2 ${
          isDark ? 'focus:border-yellow-500 focus:ring-yellow-500' : 'focus:border-blue-500 focus:ring-blue-500'
        } ${
          isDark ? 'border-slate-600 bg-slate-800 text-white placeholder:text-slate-400' : 'border-gray-300 bg-white text-gray-900'
        } ${
          error ? 'border-red-500' : ''
        }`}
        required={required}
        autoComplete="email"
      />
      {error && <p className={`mt-1 text-sm ${isDark ? 'text-red-300' : 'text-red-600'}`} role="alert">{error}</p>}
    </div>
  )
}
