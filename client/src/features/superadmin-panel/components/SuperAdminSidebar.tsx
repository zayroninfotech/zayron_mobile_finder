// # SuperAdminSidebar Component
// Navigation sidebar for SuperAdmin panel

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BrandLogo } from '@/shared/components/BrandLogo'
import { SuperAdminSidebarNavItem } from './SuperAdminSidebarNavItem'

const navItems = [
  { href: '/superadmin/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { href: '/superadmin/audit-log', label: 'Live Location', icon: 'location' },
  { href: '/superadmin/find-device', label: 'Find Device', icon: 'device' },
  { href: '/superadmin/users', label: 'Users', icon: 'users' },
  { href: '/superadmin/reset-password', label: 'Reset Password', icon: 'settings' },
  { href: '/superadmin/profile-settings', label: 'Profile', icon: 'settings' },
]

export function SuperAdminSidebar() {
  const pathname = usePathname()

  return (
    <aside className="fixed inset-y-0 left-0 z-40 w-64 bg-gray-900 border-r border-gray-800 hidden lg:block">
      <div className="flex flex-col h-full">
        <div className="p-4 border-b border-gray-800 flex items-center gap-2.5">
          <BrandLogo size="sm" />
          <div>
            <h1 className="text-xl font-bold text-white">ZayroFinder</h1>
            <p className="text-xs text-gray-400">SuperAdmin Panel</p>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <SuperAdminSidebarNavItem
              key={item.href}
              href={item.href}
              label={item.label}
              isActive={pathname === item.href}
            />
          ))}
        </nav>
        <div className="p-4 border-t border-gray-800">
          <p className="text-xs text-gray-500 text-center">SuperAdmin</p>
        </div>
      </div>
    </aside>
  )
}
