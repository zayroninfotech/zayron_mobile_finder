'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import type { User } from '@/shared/types/auth.types'
import { LoadingSpinner } from '@/shared/components/LoadingSpinner'
import { useTabSync } from '@/shared/services/tab-sync-channel'
import { saUsersApi } from '../services/sa-users-api'

export function SuperAdminUserDetailView() {
  const params = useParams<{ userId: string }>()
  const userId = params.userId
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRequestingReset, setIsRequestingReset] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'sa.user_status_changed' && event.userId === userId) {
      setUser((prev) => (prev ? { ...prev, is_active: event.isActive } : prev))
    }
  })

  useEffect(() => {
    let active = true
    setIsLoading(true)
    void saUsersApi.getUser(userId)
      .then((result) => {
        if (active) setUser(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Unable to load this account.')
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [userId])

  const requestReset = async () => {
    setIsRequestingReset(true)
    setError('')
    setMessage('')
    try {
      await saUsersApi.requestPasswordReset(userId)
      setMessage('A password reset email was sent to the account address.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to request a password reset.')
    } finally {
      setIsRequestingReset(false)
    }
  }

  if (isLoading) {
    return <div className="flex h-64 items-center justify-center"><LoadingSpinner size="lg" /></div>
  }
  if (!user) {
    return <div className="p-6 text-red-300" role="alert">{error || 'Account not found.'}</div>
  }

  return (
    <div className="w-full space-y-5 text-slate-900 dark:text-slate-100">
      <Link
        className="inline-flex items-center gap-1.5 text-base font-semibold text-amber-700 hover:underline dark:text-[#F59E0B]"
        href="/superadmin/users"
      >
        <span className="material-symbols-outlined text-lg">arrow_back</span>
        Back to users
      </Link>
      <header className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-6 shadow-sm">
        <p className="font-['Red_Hat_Mono',monospace] text-sm font-semibold uppercase tracking-wide text-amber-700 dark:text-[#F59E0B]">
          Account record
        </p>
        <h1 className="mt-1 text-4xl font-bold text-slate-900 dark:text-white">{user.full_name}</h1>
        <p className="mt-2 font-['Red_Hat_Mono',monospace] text-base text-slate-600 dark:text-slate-400">
          @{user.username} · {user.role}
        </p>
      </header>
      <dl className="grid gap-4 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-6 shadow-sm sm:grid-cols-2">
        <div><dt className="text-sm font-['Red_Hat_Mono',monospace] uppercase text-slate-500 dark:text-slate-400">Email</dt><dd className="mt-1 font-medium">{user.email}</dd></div>
        <div><dt className="text-sm font-['Red_Hat_Mono',monospace] uppercase text-slate-500 dark:text-slate-400">Phone</dt><dd className="mt-1 font-medium">{user.phone || 'Not provided'}</dd></div>
        <div><dt className="text-sm font-['Red_Hat_Mono',monospace] uppercase text-slate-500 dark:text-slate-400">Status</dt><dd className="mt-1 font-medium">{user.is_active ? 'Active' : 'Inactive'}</dd></div>
        <div><dt className="text-sm font-['Red_Hat_Mono',monospace] uppercase text-slate-500 dark:text-slate-400">Location consent</dt><dd className="mt-1 font-medium">{user.location_consent ? 'Granted' : 'Not granted'}</dd></div>
        <div><dt className="text-sm font-['Red_Hat_Mono',monospace] uppercase text-slate-500 dark:text-slate-400">Successful logins</dt><dd className="mt-1 font-medium">{user.login_count}</dd></div>
        <div><dt className="text-sm font-['Red_Hat_Mono',monospace] uppercase text-slate-500 dark:text-slate-400">Last login</dt><dd className="mt-1 font-medium">{user.last_login ? new Date(user.last_login).toLocaleString() : 'No login recorded'}</dd></div>
      </dl>
      <section className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Password reset</h2>
        <p className="mt-2 text-base text-slate-600 dark:text-slate-400">
          Send a one-time reset code to the verified email on this account. Passwords and reset codes are never shown here.
        </p>
        <button
          className="mt-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] px-4 py-2 text-sm font-bold text-[#090D16] disabled:opacity-50 cursor-pointer"
          disabled={isRequestingReset || !user.is_active}
          onClick={() => void requestReset()}
          type="button"
        >
          {isRequestingReset ? 'Sending…' : 'Send password reset code'}
        </button>
        {message && <p className="mt-3 text-base text-emerald-700 dark:text-emerald-300" role="status">{message}</p>}
        {error && <p className="mt-3 text-base text-rose-700 dark:text-rose-300" role="alert">{error}</p>}
      </section>
    </div>
  )
}
