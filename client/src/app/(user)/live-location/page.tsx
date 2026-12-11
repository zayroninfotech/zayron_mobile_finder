import { Suspense } from 'react'
import { UserLiveLocationView } from '@/features/user-panel/components/UserLiveLocationView'

export default function LiveLocationPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading Finder…</div>}>
      <UserLiveLocationView />
    </Suspense>
  )
}
