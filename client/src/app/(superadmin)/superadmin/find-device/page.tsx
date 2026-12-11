import { Suspense } from 'react'
import type { Metadata } from 'next'
import { SuperAdminFindDeviceView } from '@/features/superadmin-panel/components'

export const metadata: Metadata = {
  title: 'Zayro Finder - Locate Device',
}

export default function SuperAdminFindDevicePage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-400">Loading Locator…</div>}>
      <SuperAdminFindDeviceView />
    </Suspense>
  )
}
