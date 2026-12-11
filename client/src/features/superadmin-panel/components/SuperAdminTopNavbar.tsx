// # SuperAdminTopNavbar Component
// Top navigation bar for SuperAdmin panel

'use client'

import { BrandLogo } from '@/shared/components/BrandLogo'
import { SuperAdminGoldAvatar } from './SuperAdminGoldAvatar'

interface SuperAdminTopNavbarProps {
  userName: string
  onMenuClick?: () => void
}

export function SuperAdminTopNavbar({ userName, onMenuClick }: SuperAdminTopNavbarProps) {
  return (
    <header className="sticky top-0 z-30 bg-gray-900 border-b border-gray-800">
      <div className="flex items-center justify-between h-16 px-4 lg:px-6">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 text-gray-400 hover:text-white"
          aria-label="Open menu"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <div className="flex-1 lg:flex-none flex items-center gap-2.5">
          <BrandLogo size="sm" />
          <h1 className="text-xl font-bold text-white">ZayroFinder</h1>
        </div>
        <div className="flex items-center gap-4">
          <SuperAdminGoldAvatar name={userName} size="md" />
          <span className="hidden sm:block text-sm font-medium text-gray-300">{userName}</span>
        </div>
      </div>
    </header>
  )
}
