import { Suspense } from 'react'
import { UserTrackerBeaconView } from '@/features/user-panel/components/UserTrackerBeaconView'

export default function TrackerBeaconPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading Beacon…</div>}>
      <UserTrackerBeaconView />
    </Suspense>
  )
}
