import type { Metadata } from 'next'
import { SuperAdminConfigurationView } from '@/features/superadmin-panel/components'

export const metadata: Metadata = {
  title: 'Zayro Finder - System Configuration',
}

export default function SuperAdminConfigurationPage() {
  return <SuperAdminConfigurationView />
}
