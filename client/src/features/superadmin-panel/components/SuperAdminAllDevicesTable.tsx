// Table view of all devices

'use client'

import type { Device } from '@/shared/types/device.types'

interface SuperAdminAllDevicesTableProps {
  devices: Device[]
  onDelete?: (deviceId: string) => void
}

export function SuperAdminAllDevicesTable({ devices, onDelete }: SuperAdminAllDevicesTableProps) {
  if (devices.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        No devices found
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-400 border-b border-gray-700">
            <th className="pb-3 font-medium">Device</th>
            <th className="pb-3 font-medium">User</th>
            <th className="pb-3 font-medium">Status</th>
            <th className="pb-3 font-medium">Last Location</th>
            <th className="pb-3 font-medium">Last Seen</th>
            <th className="pb-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-700">
          {devices.map((device) => (
            <tr key={device.id} className="hover:bg-gray-800/50">
              <td className="py-3">
                <div className="font-medium text-white">{device.name}</div>
                <div className="text-xs text-gray-500 font-mono">{device.id.slice(0, 8)}...</div>
              </td>
              <td className="py-3 text-gray-300">{device.user_id}</td>
              <td className="py-3">
                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${device.is_active ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'
                  }`}>
                  {device.is_active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td className="py-3 text-gray-400 font-mono text-xs">
                {device.last_location?.latitude !== null &&
                  device.last_location?.latitude !== undefined &&
                  device.last_location.longitude !== null
                  ? `${device.last_location.latitude.toFixed(4)}, ${device.last_location.longitude.toFixed(4)}`
                  : 'N/A'}
              </td>
              <td className="py-3 text-gray-400">
                {device.last_seen ? new Date(device.last_seen).toLocaleString() : 'Never'}
              </td>
              <td className="py-3">
                {onDelete && (
                  <button
                    onClick={() => onDelete(device.id)}
                    className="text-red-400 hover:text-red-300 text-sm"
                  >
                    Delete
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
