// Icon-only action button for user panel

'use client'

import { ButtonHTMLAttributes, forwardRef } from 'react'

interface UserActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  'aria-label': string
}

export const UserActionButton = forwardRef<HTMLButtonElement, UserActionButtonProps>(
  ({ variant = 'default', size = 'md', 'aria-label': ariaLabel, children, className = '', ...props }, ref) => {
    const baseClasses = 'inline-flex items-center justify-center rounded-lg transition-colors focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed'
    const variantClasses = {
      default: 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900 focus:ring-gray-500',
      primary: 'bg-blue-100 text-blue-600 hover:bg-blue-200 hover:text-blue-700 focus:ring-blue-500',
      danger: 'bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 focus:ring-red-500',
    }
    const sizeClasses = {
      sm: 'p-1.5',
      md: 'p-2',
      lg: 'p-3',
    }

    return (
      <button
        ref={ref}
        {...props}
        aria-label={ariaLabel}
        className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      >
        {children}
      </button>
    )
  }
)

UserActionButton.displayName = 'UserActionButton'
