import { Suspense } from 'react'
import type { Metadata } from 'next'
import { SuperAdminLiveLocationView } from '@/features/superadmin-panel/components'

export const metadata: Metadata = {
  title: 'Zayro Finder - Locate Device',
}

export default function SuperAdminLiveLocationPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-400">Loading Locator…</div>}>
      <SuperAdminLiveLocationView />
    </Suspense>
  )
}
