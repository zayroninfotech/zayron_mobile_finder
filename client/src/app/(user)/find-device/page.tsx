import { Suspense } from 'react'
import { UserFindDeviceView } from '@/features/user-panel/components/UserFindDeviceView'

export default function FindDevicePage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading Finder…</div>}>
      <UserFindDeviceView />
    </Suspense>
  )
}
