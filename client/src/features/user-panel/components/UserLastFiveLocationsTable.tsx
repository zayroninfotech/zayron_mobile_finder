// Table component for last 5 locations

'use client'

import type { LocationUpdate } from '@/shared/types/location.types'

interface UserLastFiveLocationsTableProps {
  locations: LocationUpdate[]
}

export function UserLastFiveLocationsTable({ locations }: UserLastFiveLocationsTableProps) {
  if (locations.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        No location history available
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-500 border-b border-gray-200">
            <th className="pb-3 font-medium">#</th>
            <th className="pb-3 font-medium">Latitude</th>
            <th className="pb-3 font-medium">Longitude</th>
            <th className="pb-3 font-medium">Accuracy</th>
            <th className="pb-3 font-medium">Timestamp</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {locations.map((location, index) => (
            <tr key={location.id} className="hover:bg-gray-50">
              <td className="py-3 font-mono text-gray-900">{index + 1}</td>
              <td className="py-3 font-mono text-gray-900">{location.latitude?.toFixed(7) ?? 'Not captured'}</td>
              <td className="py-3 font-mono text-gray-900">{location.longitude?.toFixed(7) ?? 'Not captured'}</td>
              <td className="py-3 text-gray-600">
                {location.accuracy_meters ? `±${location.accuracy_meters}m` : 'N/A'}
              </td>
              <td className="py-3 text-gray-600">
                <span>{new Date(location.created_at).toLocaleString()}</span>
                <span className="ml-2 text-xs">{location.capture_status.replaceAll('_', ' ').toLowerCase()}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
