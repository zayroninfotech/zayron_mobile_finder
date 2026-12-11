'use client'

import { useRouter } from 'next/navigation'
import { useAuthModal } from '@/features/auth/hooks/use-auth-modal'
import { PasswordResetForm } from '@/features/auth/components/PasswordResetForm'

export function SuperAdminResetPasswordPage() {
  const router = useRouter()
  const { open } = useAuthModal()
  const openLoginModal = () => {
    open('login')
    router.replace('/')
  }

  return (
    <main className="superadmin-portal flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4 py-10 text-slate-900 dark:bg-[#070B12] dark:text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl sm:p-8 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
        <p className="text-sm font-semibold uppercase tracking-wide text-amber-600 dark:text-yellow-500">
          SuperAdmin access
        </p>
        <h1 className="mt-3 text-3xl font-bold">
          Reset your password
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          A one-time email code verifies the reset. SuperAdmin passwords require at least 14 characters.
        </p>
        <div className="mt-6">
          <PasswordResetForm
            onSwitchToLogin={openLoginModal}
            role="SUPERADMIN"
          />
        </div>
      </section>
    </main>
  )
}
