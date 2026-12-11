// Empty state when no devices registered

'use client'

import { UserPrimaryButton } from './UserPrimaryButton'

interface UserUnregisteredDeviceStateProps {
  onRegister: () => void
}

export function UserUnregisteredDeviceState({ onRegister }: UserUnregisteredDeviceStateProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
      <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
      <h3 className="text-lg font-medium text-gray-900 mb-2">No devices registered</h3>
      <p className="text-gray-500 mb-6">Add your first device to start tracking its location</p>
      <UserPrimaryButton onClick={onRegister}>Register Device</UserPrimaryButton>
    </div>
  )
}
