// Refresh GPS action button

'use client'

interface UserRefreshGpsButtonProps {
  deviceId: string
  isLoading: boolean
  onClick: () => void
}

export function UserRefreshGpsButton({ deviceId, isLoading, onClick }: UserRefreshGpsButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={isLoading}
      className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg font-medium hover:bg-blue-100 transition-colors disabled:opacity-50"
    >
      <svg className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
      </svg>
      {isLoading ? 'Refreshing...' : 'Refresh GPS'}
    </button>
  )
}
