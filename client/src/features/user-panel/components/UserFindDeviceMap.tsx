// Map view for selected device

'use client'

import type { Device } from '@/shared/types/device.types'
import { InteractiveGoogleMap, type MapPoint } from '@/shared/components/InteractiveGoogleMap'

interface UserFindDeviceMapProps {
  device: Device
}

export function UserFindDeviceMap({ device }: UserFindDeviceMapProps) {
  const location = device.last_location

  if (!location || location.latitude === null || location.longitude === null) {
    return (
      <div className="h-96 flex items-center justify-center text-gray-500">
        <div className="text-center">
          <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 18.657A8 8 0 016.343 7.343M12 3v18M3 12h18" />
          </svg>
          <p>No location data available for this device</p>
        </div>
      </div>
    )
  }

  const point: MapPoint = {
    id: String(device.id),
    latitude: location.latitude,
    longitude: location.longitude,
    accuracy_meters: location.accuracy_meters,
    created_at: location.created_at,
    label: device.name,
  }

  return (
    <div className="relative h-96 overflow-hidden rounded-xl">
      <InteractiveGoogleMap
        points={[point]}
        selectedPointId={point.id}
        accentHex="#2563EB"
        heightClassName="h-full"
      />
      <div className="absolute bottom-4 left-4 right-4 z-20 mx-auto max-w-md rounded-xl bg-white/90 p-5 text-center shadow-lg backdrop-blur-sm">
        <h3 className="mb-2 font-semibold text-gray-900">{device.name}</h3>
        <div className="mb-4 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Latitude</span>
            <span className="font-mono font-medium text-gray-900">{location.latitude.toFixed(7)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Longitude</span>
            <span className="font-mono font-medium text-gray-900">{location.longitude.toFixed(7)}</span>
          </div>
          {location.accuracy_meters && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Accuracy</span>
              <span className="font-medium text-gray-900">±{location.accuracy_meters}m</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Last Updated</span>
            <span className="font-medium text-gray-900">{new Date(location.created_at).toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
