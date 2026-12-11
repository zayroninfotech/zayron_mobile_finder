// # StatusPill Component
// Status indicator pill

type StatusVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral'

interface StatusPillProps {
  label: string
  variant: StatusVariant
  size?: 'sm' | 'md'
  className?: string
}

const variantClasses: Record<StatusVariant, string> = {
  success: 'bg-green-100 text-green-800',
  warning: 'bg-yellow-100 text-yellow-800',
  error: 'bg-red-100 text-red-800',
  info: 'bg-blue-100 text-blue-800',
  neutral: 'bg-gray-100 text-gray-800',
}

const sizeClasses = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-3 py-1 text-sm',
}

export function StatusPill({ label, variant, size = 'md', className = '' }: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      {label}
    </span>
  )
}
