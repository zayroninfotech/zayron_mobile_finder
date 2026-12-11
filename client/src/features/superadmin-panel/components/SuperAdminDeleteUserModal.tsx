// # SuperAdminDeleteUserModal Component
// Modal for confirming user deletion

'use client'

import { SuperAdminPrimaryButton } from './SuperAdminPrimaryButton'
import { SuperAdminDangerButton } from './SuperAdminDangerButton'
import type { User } from '@/shared/types/auth.types'

interface SuperAdminDeleteUserModalProps {
  user: User | null
  onClose: () => void
  onConfirm: (userId: string) => Promise<void>
  isOpen: boolean
}

export function SuperAdminDeleteUserModal({ user, onClose, onConfirm, isOpen }: SuperAdminDeleteUserModalProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  if (!isOpen || !user) return null

  const handleConfirm = async () => {
    setError('')
    setIsLoading(true)
    try {
      await onConfirm(user.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-md bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold text-white">Delete User</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-900/30 border border-red-700 rounded-lg text-red-300 text-sm">
              {error}
            </div>
          )}

          <div className="text-center">
            <p className="text-gray-300 mb-2">Are you sure you want to delete this user?</p>
            <div className="bg-gray-700 rounded-lg p-4 text-left">
              <p className="font-medium text-white">{user.full_name}</p>
              <p className="text-sm text-gray-400">@{user.username}</p>
              <p className="text-sm text-gray-400">{user.email}</p>
            </div>
            <p className="text-red-400 text-sm mt-4">This action cannot be undone.</p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-700">
            <SuperAdminPrimaryButton variant="secondary" onClick={onClose} disabled={isLoading}>
              Cancel
            </SuperAdminPrimaryButton>
            <SuperAdminDangerButton onClick={handleConfirm} isLoading={isLoading}>
              Delete User
            </SuperAdminDangerButton>
          </div>
        </div>
      </div>
    </div>
  )
}

// Need to import useState
import { useState } from 'react'
