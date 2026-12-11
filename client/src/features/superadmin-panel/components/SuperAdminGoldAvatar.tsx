// # SuperAdminGoldAvatar Component
// Gold-themed avatar for SuperAdmin

'use client'

import { getInitials } from '@/shared/hooks/use-initials'

interface SuperAdminGoldAvatarProps {
  name: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizeClasses = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-20 h-20 text-2xl',
}

export function SuperAdminGoldAvatar({ name, size = 'md', className = '' }: SuperAdminGoldAvatarProps) {
  const initials = getInitials(name)

  return (
    <div
      className={`flex items-center justify-center rounded-full font-bold text-gray-900 bg-gradient-to-br from-yellow-400 to-yellow-600 ${sizeClasses[size]} ${className}`}
      aria-label={name}
    >
      {initials}
    </div>
  )
}
