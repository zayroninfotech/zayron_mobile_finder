'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { BrandNotFoundView } from '@/shared/components/BrandNotFoundView'

export default function RootNotFoundPage() {
  const pathname = usePathname()
  const router = useRouter()
  const isSuperAdminRoute = pathname?.startsWith('/superadmin') ?? false
  const targetErrorPath = isSuperAdminRoute ? '/superadmin/404-error' : '/404-error'

  useEffect(() => {
    if (pathname && pathname !== targetErrorPath) {
      router.replace(targetErrorPath)
    }
  }, [pathname, router, targetErrorPath])

  return (
    <BrandNotFoundView variant={isSuperAdminRoute ? 'superadmin' : 'user'} />
  )
}
