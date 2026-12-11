// Placeholder for live radar map visualization

'use client'

export function UserLiveRadarMap() {
  return (
    <div className="relative h-96 w-full rounded-xl bg-gradient-to-br from-blue-100 via-white to-purple-100 border border-gray-200">
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center text-gray-500">
          <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <p className="text-lg font-medium">Live Radar Map</p>
          <p className="text-sm mt-1">Map visualization coming soon</p>
        </div>
      </div>
      <div className="absolute bottom-4 right-4 p-2 bg-white/80 backdrop-blur-sm rounded-lg shadow">
        <button className="p-1 text-gray-600 hover:text-gray-900" aria-label="Zoom in">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
        </button>
        <button className="p-1 text-gray-600 hover:text-gray-900" aria-label="Zoom out">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 12H6" />
          </svg>
        </button>
      </div>
    </div>
  )
}
