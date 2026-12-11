'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  Check,
  KeyRound,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useNotify } from '@/shared/components/ToastProvider'
import { httpClient } from '@/shared/services/http-client'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'
import type { User } from '@/shared/types/auth.types'
import { userProfileApi } from '../services/user-profile-api'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function UserProfileEditView() {
  const router = useRouter()
  const notify = useNotify()
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null)

  const [profile, setProfile] = useState<User | null>(null)
  const [deviceCount, setDeviceCount] = useState(0)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [phoneVerified, setPhoneVerified] = useState(false)
  const [acousticAlerts, setAcousticAlerts] = useState(true)
  const [smsAlerts, setSmsAlerts] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isSendingReset, setIsSendingReset] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const loadProfile = useCallback(async () => {
    try {
      setIsLoading(true)
      const meRes = await httpClient.request<{
        success: boolean
        data: {
          profile: User
          summary?: { device_count?: number }
        }
      }>('/api/v1/me')
      const userData = meRes.data.profile
      setProfile(userData)
      setDeviceCount(meRes.data.summary?.device_count ?? 0)
      setFullName(userData.full_name || '')
      setPhone(userData.phone || '')
      setPhoneVerified(Boolean(userData.phone && userData.phone_verified))
      setAcousticAlerts(userData.acoustic_alerts_enabled ?? true)
      setSmsAlerts(userData.sms_alerts_enabled ?? false)
    } catch (err) {
      notify.error(
        'Failed to load profile',
        err instanceof Error ? err.message : 'Unable to fetch account settings.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [notify])

  useEffect(() => {
    void loadProfile()
  }, [loadProfile])

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'user.profile_updated') {
      setProfile(event.profile)
      setFullName(event.profile.full_name || '')
      setPhone(event.profile.phone || '')
      setPhoneVerified(Boolean(event.profile.phone && event.profile.phone_verified))
      setAcousticAlerts(event.profile.acoustic_alerts_enabled ?? true)
      setSmsAlerts(event.profile.sms_alerts_enabled ?? false)
    }
  })

  useEffect(() => {
    const dialog = deleteDialogRef.current
    if (!dialog) return
    if (isDeleteModalOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isDeleteModalOpen && dialog.open) {
      dialog.close()
    }
  }, [isDeleteModalOpen])

  const handleTogglePhoneVerified = () => {
    const trimmedPhone = phone.trim()
    if (!trimmedPhone) {
      notify.info('Phone number needed', 'Enter a recovery mobile phone before marking it verified.')
      return
    }
    setPhoneVerified((prev) => !prev)
  }

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSaving) return
    const nextName = fullName.trim()
    if (!nextName) {
      notify.error('Full name required', 'Enter your display full name.')
      return
    }
    const normalizedPhone = phone.trim() ? phone.trim() : null
    const nextPhoneVerified = normalizedPhone ? phoneVerified : false
    const prevProfile = profile

    if (prevProfile) {
      const optimisticProfile: User = {
        ...prevProfile,
        full_name: nextName,
        phone: normalizedPhone,
        phone_verified: nextPhoneVerified,
        acoustic_alerts_enabled: acousticAlerts,
        sms_alerts_enabled: smsAlerts,
      }
      // Deliver update immediately to all open tabs via BroadcastChannel before server call
      setProfile(optimisticProfile)
      broadcastTabEvent({ type: 'user.profile_updated', profile: optimisticProfile })
    }

    notify.success('Profile saved', 'Account preferences updated cleanly.')

    void (async () => {
      try {
        const updated = await userProfileApi.updateProfile({
          full_name: nextName,
          phone: normalizedPhone,
          phone_verified: nextPhoneVerified,
          acoustic_alerts_enabled: acousticAlerts,
          sms_alerts_enabled: smsAlerts,
        })
        setProfile(updated)
        setPhone(updated.phone || '')
        setPhoneVerified(Boolean(updated.phone && updated.phone_verified))
        setAcousticAlerts(updated.acoustic_alerts_enabled ?? true)
        setSmsAlerts(updated.sms_alerts_enabled ?? false)
        broadcastTabEvent({ type: 'user.profile_updated', profile: updated })
      } catch (err) {
        if (prevProfile) {
          setProfile(prevProfile)
          setFullName(prevProfile.full_name || '')
          setPhone(prevProfile.phone || '')
          setPhoneVerified(Boolean(prevProfile.phone && prevProfile.phone_verified))
          setAcousticAlerts(prevProfile.acoustic_alerts_enabled ?? true)
          setSmsAlerts(prevProfile.sms_alerts_enabled ?? false)
          broadcastTabEvent({ type: 'user.profile_updated', profile: prevProfile })
        }
        notify.error(
          'Update failed',
          err instanceof Error ? err.message : 'Could not update profile settings.',
        )
      }
    })()
  }

  const handleSendResetEmail = async () => {
    if (!profile?.email || isSendingReset) return
    setIsSendingReset(true)
    try {
      await userProfileApi.requestPasswordReset(profile.email)
      notify.success(
        'Password reset email sent',
        `A 6-digit password reset code was dispatched to ${profile.email}.`,
      )
    } catch (err) {
      notify.error(
        'Reset email failed',
        err instanceof Error ? err.message : 'Could not dispatch reset email.',
      )
    } finally {
      setIsSendingReset(false)
    }
  }

  const handleConfirmDeleteAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!profile?.email || isDeleting) return
    if (confirmEmail.trim().toLowerCase() !== profile.email.toLowerCase()) {
      notify.error('Email mismatch', 'Type your exact account email to confirm deletion.')
      return
    }
    setIsDeleting(true)
    try {
      await userProfileApi.deleteAccount(confirmEmail.trim())
      setIsDeleteModalOpen(false)
      notify.info('Account deleted', 'Your account and device data have been permanently deleted.')
      router.replace('/')
    } catch (err) {
      notify.error(
        'Deletion failed',
        err instanceof Error ? err.message : 'Unable to delete account.',
      )
    } finally {
      setIsDeleting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="w-full space-y-5">
        <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1623]" />
        <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1623]" />
      </div>
    )
  }

  return (
    <div className="w-full space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#4E45DC] dark:text-indigo-400">
          Account Preferences
        </p>
        <h1 className="mt-0.5 font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
          Profile &amp; Settings
        </h1>
        <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
          Manage your personal account identity, recovery phone, alert preferences, and security settings.
        </p>
      </div>

      {/* Top Identity Summary Card */}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623] sm:flex-row sm:items-center">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#4E45DC] text-xl font-bold text-white shadow-xs">
          {getInitials(profile?.full_name || profile?.username || 'User')}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">
            {profile?.full_name || profile?.username}
          </h2>
          <p className="truncate text-sm text-slate-500 dark:text-slate-400">
            {profile?.email}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold uppercase text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {profile?.is_active !== false ? 'ACTIVE' : 'SUSPENDED'}
            </span>
            <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold uppercase text-[#4E45DC] dark:bg-indigo-950/60 dark:text-indigo-300">
              {profile?.role ?? 'USER'}
            </span>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {deviceCount} enrolled {deviceCount === 1 ? 'device' : 'devices'}
            </span>
          </div>
        </div>
      </section>

      {/* Main Profile & Alert Settings Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        noValidate
        className="space-y-5 rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623] sm:p-6"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="profile-full-name"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="profile-full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-[#4E45DC] focus:outline-none focus:ring-2 focus:ring-[#4E45DC]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="profile-email-readonly"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              Account Gmail (Read-only)
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="profile-email-readonly"
                type="email"
                readOnly
                value={profile?.email ?? ''}
                className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3.5 text-base text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400"
              />
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="profile-recovery-phone"
            className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
          >
            Recovery Mobile Phone (Optional)
          </label>
          <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="profile-recovery-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  if (!e.target.value.trim()) setPhoneVerified(false)
                }}
                placeholder="e.g. +919876543210"
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#4E45DC] focus:outline-none focus:ring-2 focus:ring-[#4E45DC]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={handleTogglePhoneVerified}
              className={[
                'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition-colors',
                phoneVerified
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
              ].join(' ')}
            >
              {phoneVerified ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Phone Verified
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                  Mark phone verified
                </>
              )}
            </button>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            Alert Preferences
          </h3>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Acoustic Beacon Siren (2.4 kHz)
              </p>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Play an audible alert on your paired tracker tab when triggered from Device Finder.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={acousticAlerts}
              aria-label="Toggle Acoustic Beacon Siren"
              onClick={() => setAcousticAlerts((v) => !v)}
              className={[
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                acousticAlerts ? 'bg-[#4E45DC]' : 'bg-slate-300 dark:bg-slate-700',
              ].join(' ')}
            >
              <span
                className={[
                  'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform',
                  acousticAlerts ? 'translate-x-5' : 'translate-x-0',
                ].join(' ')}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                SMS Recovery Alerts
              </p>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Receive fallback SMS notifications when a recovery phone number is verified.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={smsAlerts}
              aria-label="Toggle SMS Recovery Alerts"
              onClick={() => setSmsAlerts((v) => !v)}
              className={[
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                smsAlerts ? 'bg-[#4E45DC]' : 'bg-slate-300 dark:bg-slate-700',
              ].join(' ')}
            >
              <span
                className={[
                  'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform',
                  smsAlerts ? 'translate-x-5' : 'translate-x-0',
                ].join(' ')}
              />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={isSendingReset}
            onClick={() => void handleSendResetEmail()}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <KeyRound className="h-3.5 w-3.5 text-slate-500" />
            {isSendingReset ? 'Sending…' : 'Send Password Reset Email'}
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#4E45DC] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3F37B8] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {isSaving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Danger Zone — Delete Account */}
      <section className="flex flex-col gap-4 rounded-xl border border-rose-200 bg-rose-50/40 p-5 dark:border-rose-500/30 dark:bg-rose-950/20 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-rose-700 dark:text-rose-400">
            Danger Zone — Delete Account
          </h2>
          <p className="mt-1 text-sm text-rose-600/90 dark:text-rose-300/80">
            Permanently delete your account, enrolled devices, and stored location history. This action cannot be undone.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setConfirmEmail('')
            setIsDeleteModalOpen(true)
          }}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rose-700"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete Account
        </button>
      </section>

      {/* Native <dialog> Delete Account Confirmation */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-account-dialog-title"
        onClose={() => setIsDeleteModalOpen(false)}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 dark:border-slate-800 dark:bg-[#0F1623] dark:text-white"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <h3 id="delete-account-dialog-title" className="text-lg font-bold">
              Confirm Permanent Account Deletion
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Type <strong className="font-mono text-slate-800 dark:text-slate-200">{profile?.email}</strong> below to permanently remove your account and all enrolled devices.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleConfirmDeleteAccount(e)} className="mt-5 space-y-4">
          <input
            type="email"
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            placeholder={profile?.email ?? 'you@gmail.com'}
            aria-label="Confirm your account email"
            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-rose-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(false)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isDeleting}
              className="cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {isDeleting ? 'Deleting…' : 'Confirm Permanent Delete'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
