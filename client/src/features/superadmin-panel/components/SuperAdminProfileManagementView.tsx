'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Check,
  Download,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Save,
  Shield,
  User as UserIcon,
} from 'lucide-react'
import { useNotify } from '@/shared/components/ToastProvider'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'
import { downloadCsvFile } from '@/shared/utils/csv'
import type { User } from '@/shared/types/auth.types'
import { saAuthApi } from '../services/sa-auth-api'
import { saDashboardApi } from '../services/sa-dashboard-api'
import { describeAuditRecord } from '../utils/sa-formatters'

export interface SuperAdminOperatorProfile {
  fullName: string
  email: string
  username: string
  initials: string
  clearanceTitle: string
  provisionedTenure: string
  role: string
}

export interface SuperAdminSessionItem {
  id: string
  deviceLabel: string
  deviceTypeLabel: string
  ipAddress: string
  locationLabel: string
  isCurrent: boolean
  userAgent: string
  badgeLabel: string
}

export interface SuperAdminProfileManagementViewProps {
  initialProfile?: Partial<SuperAdminOperatorProfile>
  initialSessions?: SuperAdminSessionItem[]
  onSaveProfile?: (profile: SuperAdminOperatorProfile) => void | Promise<void>
  onRotatePassword?: (payload: {
    currentPassword: string
    newPassword: string
  }) => void | Promise<void>
  onTerminateOtherSessions?: () => void | Promise<void>
}

function getInitials(name?: string, username?: string): string {
  const src = (name || username || '').trim()
  if (!src) return 'SA'
  const parts = src.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function SuperAdminProfileManagementView({
  onSaveProfile,
  onRotatePassword,
}: SuperAdminProfileManagementViewProps) {
  const notify = useNotify()

  const [account, setAccount] = useState<User | null>(null)
  const [auditCount, setAuditCount] = useState(0)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [phoneVerified, setPhoneVerified] = useState(false)
  const [acousticAlerts, setAcousticAlerts] = useState(true)
  const [smsAlerts, setSmsAlerts] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [isLoading, setIsLoading] = useState(true)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)
  const [isSendingReset, setIsSendingReset] = useState(false)
  const [isExportingCsv, setIsExportingCsv] = useState(false)

  const loadOperatorState = useCallback(async () => {
    try {
      setIsLoading(true)
      const [sessionRes, auditRes] = await Promise.all([
        saAuthApi.getProfile(),
        saDashboardApi.getAuditLogs({ limit: 1 }).catch(() => null),
      ])
      const acc = sessionRes?.data?.account
      if (acc) {
        setAccount(acc)
        setFullName(acc.full_name || '')
        setPhone(acc.phone || '')
        setPhoneVerified(Boolean(acc.phone && acc.phone_verified))
        setAcousticAlerts(acc.acoustic_alerts_enabled ?? true)
        setSmsAlerts(acc.sms_alerts_enabled ?? false)
      }
      if (auditRes) {
        setAuditCount(auditRes.total)
      }
    } catch (err) {
      notify.error(
        'Failed to load operator profile',
        err instanceof Error ? err.message : 'Unable to fetch operator details.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [notify])

  useEffect(() => {
    void loadOperatorState()
  }, [loadOperatorState])

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'sa.profile_updated') {
      setAccount(event.account)
      setFullName(event.account.full_name || '')
      setPhone(event.account.phone || '')
      setPhoneVerified(Boolean(event.account.phone && event.account.phone_verified))
      setAcousticAlerts(event.account.acoustic_alerts_enabled ?? true)
      setSmsAlerts(event.account.sms_alerts_enabled ?? false)
    }
  })

  const handleSaveProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSavingProfile) return
    const nextName = fullName.trim()
    if (!nextName) {
      notify.error('Full name required', 'Enter your operator display name.')
      return
    }
    if (onSaveProfile) {
      setIsSavingProfile(true)
      void Promise.resolve(
        onSaveProfile({
          fullName: nextName,
          email: account?.email || '',
          username: account?.username || '',
          initials: getInitials(nextName, account?.username),
          clearanceTitle: account?.role || 'SUPERADMIN',
          provisionedTenure: account?.date_joined
            ? new Date(account.date_joined).toLocaleDateString()
            : '—',
          role: account?.role || 'SUPERADMIN',
        }),
      )
        .then(() => {
          notify.success('Operator profile saved', 'SuperAdmin operator preferences updated cleanly.')
        })
        .catch((err) => {
          notify.error(
            'Profile update failed',
            err instanceof Error ? err.message : 'Could not update operator profile.',
          )
        })
        .finally(() => {
          setIsSavingProfile(false)
        })
      return
    }

    const normalizedPhone = phone.trim() ? phone.trim() : null
    const nextPhoneVerified = normalizedPhone ? phoneVerified : false
    const prevAccount = account

    if (prevAccount) {
      const optimisticAccount: User = {
        ...prevAccount,
        full_name: nextName,
        phone: normalizedPhone,
        phone_verified: nextPhoneVerified,
        acoustic_alerts_enabled: acousticAlerts,
        sms_alerts_enabled: smsAlerts,
      }
      // Deliver update immediately across all SuperAdmin tabs via BroadcastChannel
      setAccount(optimisticAccount)
      broadcastTabEvent({ type: 'sa.profile_updated', account: optimisticAccount })
    }
    notify.success('Operator profile saved', 'SuperAdmin operator preferences updated cleanly.')

    void (async () => {
      try {
        const res = await saAuthApi.updateProfile({
          full_name: nextName,
          phone: normalizedPhone,
          phone_verified: nextPhoneVerified,
          acoustic_alerts_enabled: acousticAlerts,
          sms_alerts_enabled: smsAlerts,
        })
        const updated = res.data.account
        setAccount(updated)
        setPhone(updated.phone || '')
        setPhoneVerified(Boolean(updated.phone && updated.phone_verified))
        setAcousticAlerts(updated.acoustic_alerts_enabled ?? true)
        setSmsAlerts(updated.sms_alerts_enabled ?? false)
        broadcastTabEvent({ type: 'sa.profile_updated', account: updated })
      } catch (err) {
        if (prevAccount) {
          setAccount(prevAccount)
          setFullName(prevAccount.full_name || '')
          setPhone(prevAccount.phone || '')
          setPhoneVerified(Boolean(prevAccount.phone && prevAccount.phone_verified))
          setAcousticAlerts(prevAccount.acoustic_alerts_enabled ?? true)
          setSmsAlerts(prevAccount.sms_alerts_enabled ?? false)
          broadcastTabEvent({ type: 'sa.profile_updated', account: prevAccount })
        }
        notify.error(
          'Profile update failed',
          err instanceof Error ? err.message : 'Could not update operator profile.',
        )
      }
    })()
  }

  const handleUpdatePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isUpdatingPassword) return
    if (!currentPassword) {
      notify.error('Current password required', 'Enter your current operator password.')
      return
    }
    if (newPassword.length < 14) {
      notify.error(
        'Password too short',
        'SuperAdmin passwords must be at least 14 characters long.',
      )
      return
    }
    if (newPassword !== confirmPassword) {
      notify.error('Passwords do not match', 'New password and confirmation must match.')
      return
    }
    setIsUpdatingPassword(true)
    try {
      if (onRotatePassword) {
        await onRotatePassword({ currentPassword, newPassword })
      } else {
        await saAuthApi.updatePassword(currentPassword, newPassword)
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      notify.success('Password rotated', 'Operator credentials updated cleanly.')
    } catch (err) {
      notify.error(
        'Password update failed',
        err instanceof Error ? err.message : 'Unable to rotate password.',
      )
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  const handleSendResetEmail = async () => {
    if (!account?.email || isSendingReset) return
    setIsSendingReset(true)
    try {
      await saAuthApi.requestPasswordReset(account.email)
      notify.success(
        'Reset email dispatched',
        `Recovery instructions sent to ${account.email}.`,
      )
    } catch (err) {
      notify.error(
        'Reset email failed',
        err instanceof Error ? err.message : 'Unable to dispatch reset email.',
      )
    } finally {
      setIsSendingReset(false)
    }
  }

  const handleExportAuditCsv = async () => {
    if (isExportingCsv) return
    setIsExportingCsv(true)
    try {
      const res = await saDashboardApi.getAuditLogs({ page: 1, limit: 100 })
      downloadCsvFile(
        `zayrofinder-audit-summary-${new Date().toISOString().slice(0, 10)}.csv`,
        ['ID', 'Timestamp', 'Action', 'Username Email', 'Username Role', 'Details', 'Coords', 'Status'],
        res.events.map((event) => {
          const info = describeAuditRecord(event)
          return [
            event.id,
            event.timestamp,
            info.badge,
            event.username_email || 'system',
            event.username_role || 'SYSTEM',
            info.details,
            info.coords,
            info.status,
          ]
        }),
      )
      notify.success('Audit CSV exported', `Downloaded ${res.events.length} audit summary rows.`)
    } catch (err) {
      notify.error(
        'Export failed',
        err instanceof Error ? err.message : 'Unable to export audit summary.',
      )
    } finally {
      setIsExportingCsv(false)
    }
  }

  if (isLoading) {
    return (
      <div className="w-full space-y-5">
        <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D131F]" />
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D131F]" />
      </div>
    )
  }

  return (
    <div className="w-full space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-[#F59E0B]">
            Operator Credentials
          </p>
          <h1 className="mt-0.5 font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
            Profile &amp; Security
          </h1>
          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Maintain your SuperAdmin identity, rotate credentials, and export full audit summaries.
          </p>
        </div>

        <button
          type="button"
          disabled={isExportingCsv}
          onClick={() => void handleExportAuditCsv()}
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg border border-[#F59E0B]/50 bg-amber-500/15 px-4 py-2 text-sm font-semibold text-amber-700 transition-colors hover:bg-amber-500/25 disabled:opacity-50 dark:text-[#F59E0B]"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {/* Top Identity Summary Card */}
      <section className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0D131F]">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/60 bg-amber-500/15 font-mono text-lg font-bold text-amber-700 dark:text-[#F59E0B]">
          {getInitials(account?.full_name, account?.username)}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">
              {account?.full_name || account?.username}
            </h2>
            <span className="inline-flex items-center gap-1 rounded bg-[#F59E0B] px-2 py-0.5 font-mono text-xs font-bold uppercase text-slate-950">
              <Shield className="h-3 w-3" />
              {account?.role || 'SUPERADMIN'}
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono text-sm text-slate-500 dark:text-slate-400">
            {account?.email}
          </p>
        </div>
      </section>

      {/* Operator Details Card */}
      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        noValidate
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0D131F] sm:p-6"
      >
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Operator Details
        </h2>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="sa-full-name"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Full Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5">
              <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="sa-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3.5 text-base text-slate-900 focus:border-[#F59E0B] focus:outline-none dark:border-slate-800 dark:bg-[#070B12] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="sa-email-readonly"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Operator Gmail
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="sa-email-readonly"
                type="email"
                readOnly
                value={account?.email ?? ''}
                className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 py-2.5 pl-9 pr-3.5 text-base text-slate-500 dark:border-slate-800 dark:bg-[#090E17] dark:text-slate-400"
              />
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="sa-emergency-phone"
            className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
          >
            Emergency Mobile Phone (Optional)
          </label>
          <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="sa-emergency-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  if (!e.target.value.trim()) setPhoneVerified(false)
                }}
                placeholder="e.g. +916203564885"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3.5 font-mono text-base text-slate-900 focus:border-[#F59E0B] focus:outline-none dark:border-slate-800 dark:bg-[#070B12] dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (!phone.trim()) {
                  notify.info('Phone needed', 'Enter a mobile number before marking verified.')
                  return
                }
                setPhoneVerified((v) => !v)
              }}
              className={[
                'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition-colors',
                phoneVerified
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#070B12] dark:text-slate-300',
              ].join(' ')}
            >
              <Check className="h-3.5 w-3.5" />
              {phoneVerified ? 'Verified' : 'Mark Verified'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 dark:border-slate-800 dark:bg-[#070B12] dark:text-slate-200">
            <span>Acoustic Beacon Alerts</span>
            <input
              type="checkbox"
              checked={acousticAlerts}
              onChange={(e) => setAcousticAlerts(e.target.checked)}
              className="h-4 w-4 accent-[#F59E0B]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 dark:border-slate-800 dark:bg-[#070B12] dark:text-slate-200">
            <span>SMS Escalation Opt-In</span>
            <input
              type="checkbox"
              checked={smsAlerts}
              onChange={(e) => setSmsAlerts(e.target.checked)}
              className="h-4 w-4 accent-[#F59E0B]"
            />
          </label>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={isSavingProfile}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-slate-950 shadow-xs transition-colors hover:bg-[#fbbf24] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {isSavingProfile ? 'Saving…' : 'Save Operator Profile'}
          </button>
        </div>
      </form>

      {/* Security & Password Rotation Card */}
      <form
        onSubmit={(e) => void handleUpdatePassword(e)}
        noValidate
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0D131F] sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Security &amp; Password Rotation
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Update your console password directly or send a 6-digit recovery code email.
            </p>
          </div>
          <button
            type="button"
            disabled={isSendingReset}
            onClick={() => void handleSendResetEmail()}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-[#070B12] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <KeyRound className="h-3.5 w-3.5 text-amber-600 dark:text-[#F59E0B]" />
            {isSendingReset ? 'Sending…' : 'Send Reset Email'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="sa-current-password"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Current Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="sa-current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-base text-slate-900 focus:border-[#F59E0B] focus:outline-none dark:border-slate-800 dark:bg-[#070B12] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="sa-new-password"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              New Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="sa-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 14 characters"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-base text-slate-900 focus:border-[#F59E0B] focus:outline-none dark:border-slate-800 dark:bg-[#070B12] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="sa-confirm-password"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Confirm New Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="sa-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-base text-slate-900 focus:border-[#F59E0B] focus:outline-none dark:border-slate-800 dark:bg-[#070B12] dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={isUpdatingPassword}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-slate-950 shadow-xs transition-colors hover:bg-[#fbbf24] disabled:opacity-60"
          >
            <Lock className="h-3.5 w-3.5" />
            {isUpdatingPassword ? 'Updating…' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  )
}
