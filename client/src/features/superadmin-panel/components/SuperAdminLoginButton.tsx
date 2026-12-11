// # SuperAdminLoginButton Component
// Gold-themed login button

'use client'

import { ButtonHTMLAttributes, forwardRef } from 'react'

interface SuperAdminLoginButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean
  variant?: 'primary' | 'outline'
}

export const SuperAdminLoginButton = forwardRef<HTMLButtonElement, SuperAdminLoginButtonProps>(
  ({ isLoading = false, variant = 'primary', disabled, children, className = '', ...props }, ref) => {
    const baseClasses = 'w-full py-3 px-4 rounded-lg font-medium text-base transition-colors focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed'
    const variantClasses = {
      primary: 'bg-yellow-500 text-gray-900 hover:bg-yellow-400 focus:ring-yellow-500',
      outline: 'border-2 border-yellow-500 text-yellow-500 hover:bg-yellow-500/10 focus:ring-yellow-500',
    }

    return (
      <button
        ref={ref}
        {...props}
        disabled={disabled || isLoading}
        className={`${baseClasses} ${variantClasses[variant]} ${className}`}
      >
        {isLoading ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5 text-gray-900" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Signing in...
          </span>
        ) : (
          children
        )}
      </button>
    )
  }
)

SuperAdminLoginButton.displayName = 'SuperAdminLoginButton'
