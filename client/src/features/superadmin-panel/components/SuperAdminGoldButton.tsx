// # SuperAdminGoldButton Component
// Gold accent button

'use client'

import { ButtonHTMLAttributes, forwardRef } from 'react'

interface SuperAdminGoldButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'gold' | 'gold-outline'
  size?: 'sm' | 'md' | 'lg'
}

export const SuperAdminGoldButton = forwardRef<HTMLButtonElement, SuperAdminGoldButtonProps>(
  ({ variant = 'gold', size = 'md', children, className = '', ...props }, ref) => {
    const baseClasses = 'inline-flex items-center justify-center font-medium rounded-lg transition-colors focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed'
    const variantClasses = {
      gold: 'bg-gradient-to-r from-yellow-500 to-yellow-600 text-gray-900 hover:from-yellow-400 hover:to-yellow-500 focus:ring-yellow-500',
      'gold-outline': 'border-2 border-yellow-500 text-yellow-500 hover:bg-yellow-500/10 focus:ring-yellow-500',
    }
    const sizeClasses = {
      sm: 'px-3 py-1.5 text-sm',
      md: 'px-4 py-2 text-base',
      lg: 'px-6 py-3 text-lg',
    }

    return (
      <button
        ref={ref}
        {...props}
        className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      >
        {children}
      </button>
    )
  }
)

SuperAdminGoldButton.displayName = 'SuperAdminGoldButton'
