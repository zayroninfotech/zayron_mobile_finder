// # InitialsAvatar Component
// Display user initials in a colored circle

import { getInitials } from '@/shared/hooks/use-initials'

interface InitialsAvatarProps {
  name: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizeClasses = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg',
}

const colorPalette = [
  'bg-blue-500',
  'bg-green-500',
  'bg-purple-500',
  'bg-pink-500',
  'bg-indigo-500',
  'bg-teal-500',
  'bg-orange-500',
  'bg-cyan-500',
]

function stringToColor(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  return colorPalette[Math.abs(hash) % colorPalette.length]
}

export function InitialsAvatar({ name, size = 'md', className = '' }: InitialsAvatarProps) {
  const initials = getInitials(name)
  const colorClass = stringToColor(name)

  return (
    <div
      className={`flex items-center justify-center rounded-full font-medium text-white ${sizeClasses[size]} ${colorClass} ${className}`}
      aria-label={name}
    >
      {initials}
    </div>
  )
}
