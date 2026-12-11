'use client'

import type { Device } from '@/shared/types/device.types'
import { InteractiveGoogleMap, type MapPoint } from '@/shared/components/InteractiveGoogleMap'

interface SuperAdminFindDeviceMapProps {
  device: Device
}

export function SuperAdminFindDeviceMap({ device }: SuperAdminFindDeviceMapProps) {
  const location = device.last_location

  if (!location || location.latitude === null || location.longitude === null) {
    return (
      <div className="h-64 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] text-slate-500 dark:text-slate-400">
        <div className="text-center px-6">
          <span className="material-symbols-outlined text-[2.25rem] opacity-60 mb-2">
            location_searching
          </span>
          <p className="text-sm font-medium">
            No consented location coordinates available for {device.name}
          </p>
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
    <div className="relative h-64 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
      <InteractiveGoogleMap
        points={[point]}
        selectedPointId={point.id}
        accentHex="#F59E0B"
        heightClassName="h-full"
      />
      <div className="absolute left-4 right-4 top-4 z-20 rounded-lg bg-slate-900/90 p-4 backdrop-blur">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <h3 className="font-['Space_Grotesk',sans-serif] text-base font-bold text-white">
              {device.name}
            </h3>
            {device.user_email && (
              <span className="font-['Red_Hat_Mono',monospace] text-xs text-slate-400">
                ({device.user_email})
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-4 font-['Red_Hat_Mono',monospace] text-xs text-slate-300">
            <span>
              LAT: <strong className="text-white">{location.latitude.toFixed(6)}</strong>
            </span>
            <span>
              LON: <strong className="text-white">{location.longitude.toFixed(6)}</strong>
            </span>
            {location.accuracy_meters !== null && (
              <span>
                ACC: <strong className="text-amber-400">±{location.accuracy_meters}m</strong>
              </span>
            )}
            <span>
              UPDATED: <strong className="text-slate-200">{new Date(location.created_at).toLocaleString()}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
