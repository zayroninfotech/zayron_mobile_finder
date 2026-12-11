'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuthModal } from '@/features/auth/hooks/use-auth-modal'
import { BrandLogo } from '@/shared/components/BrandLogo'
import { LoginForm } from './LoginForm'
import { PasswordResetForm } from './PasswordResetForm'
import { SignupForm } from './SignupForm'

type AccountAuthMode = 'login' | 'signup' | 'reset'

interface AccountAuthPageProps {
  mode: AccountAuthMode
}

const pageCopy: Record<AccountAuthMode, { title: string; description: string }> = {
  login: {
    title: 'Welcome back',
    description: 'Sign in to manage your devices and location sharing.',
  },
  signup: {
    title: 'Create your account',
    description: 'Set up your account before registering a device.',
  },
  reset: {
    title: 'Reset your password',
    description: 'We will send a time-limited email verification code if the account exists.',
  },
}

export function AccountAuthPage({ mode }: AccountAuthPageProps) {
  const router = useRouter()
  const { open } = useAuthModal()
  const copy = pageCopy[mode]
  const openLoginModal = () => {
    open('login')
    router.replace('/')
  }

  return (
    <main className="user-portal flex min-h-[100dvh] items-center justify-center bg-[#faf8ff] px-4 py-10 text-slate-900 dark:bg-obsidian-950 dark:text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-obsidian-900 sm:p-8">
        <Link className="inline-flex items-center gap-2.5 font-display font-extrabold text-indigo-700 dark:text-indigo-400" href="/">
          <BrandLogo size="sm" />
          <span>ZayroFinder</span>
        </Link>
        <h1 className="mt-6 font-display text-3xl font-bold text-slate-900 dark:text-white">{copy.title}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{copy.description}</p>
        <div className="mt-6">
          {mode === 'login' && (
            <LoginForm
              onForgotPassword={() => router.push('/account/reset-password')}
              onSwitchToSignup={() => router.push('/account/signup')}
            />
          )}
          {mode === 'signup' && (
            <SignupForm onSwitchToLogin={openLoginModal} />
          )}
          {mode === 'reset' && (
            <PasswordResetForm onSwitchToLogin={openLoginModal} />
          )}
        </div>
        {mode !== 'login' && (
          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            {mode === 'signup' ? 'Already have an account?' : 'Remembered your password?'}{' '}
            <button
              type="button"
              className="cursor-pointer font-semibold text-indigo-700 underline dark:text-indigo-400"
              onClick={openLoginModal}
            >
              Sign in
            </button>
          </p>
        )}
      </section>
    </main>
  )
}
