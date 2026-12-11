// # SuperAdminGlobalLocationToggle Component
// Toggle switch for global location tracking

'use client'

interface SuperAdminGlobalLocationToggleProps {
  enabled: boolean
  onChange: (enabled: boolean) => void
}

export function SuperAdminGlobalLocationToggle({ enabled, onChange }: SuperAdminGlobalLocationToggleProps) {
  return (
    <button
      onClick={() => onChange(!enabled)}
      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 focus:ring-offset-gray-900 ${
        enabled ? 'bg-yellow-500' : 'bg-gray-600'
      }`}
      role="switch"
      aria-checked={enabled}
      aria-label="Global location tracking"
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )
}
