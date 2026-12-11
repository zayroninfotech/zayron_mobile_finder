'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthModal } from '@/features/auth/hooks/use-auth-modal'

export default function AuthPage() {
  const router = useRouter()
  const { open } = useAuthModal()

  useEffect(() => {
    open('login')
    router.replace('/')
  }, [open, router])

  return <p role="status">Opening sign in…</p>
}
