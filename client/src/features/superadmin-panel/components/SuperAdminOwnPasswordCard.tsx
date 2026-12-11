// # SuperAdminOwnPasswordCard Component
// SuperAdmin's own password change card

'use client'

import { useState } from 'react'
import { SuperAdminPrimaryButton } from './SuperAdminPrimaryButton'

export function SuperAdminOwnPasswordCard() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match')
      return
    }

    if (newPassword.length < 14) {
      setError('SuperAdmin password must be at least 14 characters')
      return
    }

    setIsLoading(true)
    // TODO: Call API to change password
    await new Promise((r) => setTimeout(r, 1000))
    setIsLoading(false)
    setSuccess(true)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
  }

  return (
    <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-white mb-4">Change Password</h2>

      {success && (
        <div className="mb-4 p-4 bg-green-900/30 border border-green-700 rounded-lg text-green-300">
          Password updated successfully!
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Current Password</label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">New Password (min 14 chars)</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
            required
            minLength={14}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Confirm New Password</label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
            required
          />
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <SuperAdminPrimaryButton type="submit" isLoading={isLoading}>
          {success ? 'Password Updated' : 'Update Password'}
        </SuperAdminPrimaryButton>
      </form>
    </div>
  )
}
