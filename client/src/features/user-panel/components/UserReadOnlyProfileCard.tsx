// Read-only profile information display

'use client'

import { InitialsAvatar } from '@/shared/components/InitialsAvatar'
import type { User } from '@/shared/types/auth.types'

interface UserReadOnlyProfileCardProps {
  user: Pick<User, 'full_name' | 'email' | 'username' | 'phone' | 'phone_verified'>
}

export function UserReadOnlyProfileCard({ user }: UserReadOnlyProfileCardProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Profile Information</h2>
      <div className="flex items-start gap-4">
        <InitialsAvatar name={user.full_name || user.username} size="xl" />
        <div className="flex-1 min-w-0 space-y-3">
          <div>
            <p className="text-sm text-gray-500">Full Name</p>
            <p className="font-medium text-gray-900 break-words">{user.full_name}</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <p className="text-sm text-gray-500">Email</p>
              <p className="font-medium text-gray-900 break-all">{user.email}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Username</p>
              <p className="font-medium text-gray-900">@{user.username}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Phone</p>
              <p className="font-medium text-gray-900">
                {user.phone || 'Not set'}
                {user.phone_verified && (
                  <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                    Verified
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
