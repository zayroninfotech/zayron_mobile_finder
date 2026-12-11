// # SuperAdminKpiGrid Component
// KPI cards for SuperAdmin dashboard

'use client'

interface SuperAdminKpiGridProps {
  stats: {
    totalUsers: number
    activeUsers: number
    totalDevices: number
    activeDevices: number
    totalLocations: number
    locationsToday: number
  }
}

const kpiItems = [
  { key: 'totalUsers', label: 'Total Users', color: 'blue' },
  { key: 'activeUsers', label: 'Active Users', color: 'green' },
  { key: 'totalDevices', label: 'Total Devices', color: 'purple' },
  { key: 'activeDevices', label: 'Active Devices', color: 'indigo' },
  { key: 'totalLocations', label: 'Total Locations', color: 'orange' },
  { key: 'locationsToday', label: 'Locations Today', color: 'yellow' },
] as const

const colorClasses = {
  blue: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  green: 'bg-green-500/20 text-green-400 border-green-500/30',
  purple: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  indigo: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
  orange: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  yellow: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
}

export function SuperAdminKpiGrid({ stats }: SuperAdminKpiGridProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {kpiItems.map((item) => (
        <div
          key={item.key}
          className={`p-5 rounded-xl border ${colorClasses[item.color]} bg-gray-800/50`}
        >
          <p className="text-sm font-medium text-gray-400">{item.label}</p>
          <p className="text-3xl font-bold text-white mt-1">
            {stats[item.key as keyof typeof stats].toLocaleString()}
          </p>
        </div>
      ))}
    </div>
  )
}
