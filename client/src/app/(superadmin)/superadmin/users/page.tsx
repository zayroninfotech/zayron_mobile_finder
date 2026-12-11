'use client'

import { useCallback, useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import {
  SuperAdminUsersTable,
  useSuperAdminPortal,
} from '@/features/superadmin-panel/components'
import {
  saUsersApi,
  type SuperAdminDirectoryUser,
} from '@/features/superadmin-panel/services/sa-users-api'
import { isAbortError, isCacheFresh, saTabCache } from '@/features/superadmin-panel/services/sa-tab-cache'
import { useNotify } from '@/shared/components/ToastProvider'
import { HttpClientError } from '@/shared/services/http-client'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'
import { downloadCsvFile } from '@/shared/utils/csv'

export default function SuperAdminUsersPage() {
  const notify = useNotify()
  const { account } = useSuperAdminPortal()

  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | 'USER' | 'SUPERADMIN'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all')
  const cacheKey = `${searchQuery.trim()}|${roleFilter}|${statusFilter}`
  const initialUsersCache = saTabCache.getUsers(cacheKey)
  const [users, setUsers] = useState<SuperAdminDirectoryUser[]>(
    () => initialUsersCache?.users ?? [],
  )
  const [isLoading, setIsLoading] = useState(!initialUsersCache)
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null)
  const [sendingEmailUserId, setSendingEmailUserId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadUsers = useCallback(
    async (isCancelled?: () => boolean) => {
      const key = `${searchQuery.trim()}|${roleFilter}|${statusFilter}`
      const cached = saTabCache.getUsers(key)
      if (cached && isCacheFresh(cached.updatedAt)) {
        setUsers(cached.users)
        setError(null)
        setIsLoading(false)
        return
      }
      try {
        if (!cached) setIsLoading(true)
        setError(null)
        const nextUsers = await saTabCache.fetchUsers(key, async () => {
          const res = await saUsersApi.getUsers({
            limit: 100,
            search: searchQuery.trim() || undefined,
            role: roleFilter,
            status: statusFilter,
          })
          return res.users
        })
        if (isCancelled?.()) return
        setUsers(nextUsers)
      } catch (err) {
        if (isCancelled?.() || isAbortError(err)) return
        if (cached) {
          setUsers(cached.users)
          return
        }
        setError(err instanceof Error ? err.message : 'Unable to load directory.')
      } finally {
        if (!isCancelled?.()) {
          setIsLoading(false)
        }
      }
    },
    [searchQuery, roleFilter, statusFilter],
  )

  useEffect(() => {
    let cancelled = false
    const key = `${searchQuery.trim()}|${roleFilter}|${statusFilter}`
    const cached = saTabCache.getUsers(key)
    if (cached) {
      setUsers(cached.users)
      setIsLoading(false)
      if (isCacheFresh(cached.updatedAt)) {
        return () => {
          cancelled = true
        }
      }
    }
    const timer = setTimeout(() => {
      void loadUsers(() => cancelled)
    }, 150)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [loadUsers, searchQuery, roleFilter, statusFilter])

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'sa.user_status_changed') {
      saTabCache.patchUserActive(event.userId, event.isActive)
      setUsers((prev) =>
        prev.map((row) =>
          row.id === event.userId ? { ...row, is_active: event.isActive } : row,
        ),
      )
    }
  })

  const handleToggleSuspend = (user: SuperAdminDirectoryUser) => {
    if (togglingUserId) return
    const previousActive = user.is_active
    const nextActive = !previousActive

    // 1. Update local tab + cache + BroadcastChannel FIRST across all open tabs (zero HTTP latency)
    saTabCache.patchUserActive(user.id, nextActive)
    saTabCache.patchDashboardUserActive(user.id, nextActive)
    setUsers((prev) =>
      prev.map((row) =>
        row.id === user.id ? { ...row, is_active: nextActive } : row,
      ),
    )
    broadcastTabEvent({
      type: 'sa.user_status_changed',
      userId: user.id,
      isActive: nextActive,
      email: user.email,
    })
    notify.success(
      nextActive ? 'Account activated' : 'Account suspended',
      `${user.email} is now ${nextActive ? 'ACTIVE' : 'SUSPENDED'}.`,
    )

    // 2. Sync to server internally in background without blocking the SuperAdmin
    void saUsersApi
      .setUserActive(user.id, nextActive)
      .then((updated) => {
        setUsers((prev) =>
          prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)),
        )
      })
      .catch((err) => {
        setUsers((prev) =>
          prev.map((row) =>
            row.id === user.id ? { ...row, is_active: previousActive } : row,
          ),
        )
        broadcastTabEvent({
          type: 'sa.user_status_changed',
          userId: user.id,
          isActive: previousActive,
          email: user.email,
          reverted: true,
        })
        notify.error(
          'Governance update failed',
          err instanceof Error ? err.message : 'Could not update account status.',
        )
      })
  }

  const handleSendResetEmail = async (user: SuperAdminDirectoryUser) => {
    if (sendingEmailUserId || user.role === 'SUPERADMIN') return
    setSendingEmailUserId(user.id)
    try {
      const result = await saUsersApi.requestPasswordReset(user.id)
      saTabCache.patchUserResetCooldown(
        user.id,
        result.cooldownSeconds,
        result.syncedAtPerfMs,
        result.cooldownUntil,
      )
      setUsers((prev) =>
        prev.map((row) =>
          row.id === user.id
            ? {
                ...row,
                password_reset_cooldown_seconds: result.cooldownSeconds,
                password_reset_cooldown_until: result.cooldownUntil,
                _cooldownSyncedPerfMs: result.syncedAtPerfMs,
              }
            : row,
        ),
      )
      notify.success(
        'Reset OTP email sent',
        `Sent a 6-digit password reset OTP to ${user.email}.`,
      )
    } catch (err) {
      if (err instanceof HttpClientError && err.status === 429 && err.retryAfter) {
        const syncedAtPerfMs = typeof performance !== 'undefined' ? performance.now() : 0
        saTabCache.patchUserResetCooldown(user.id, err.retryAfter, syncedAtPerfMs)
        setUsers((prev) =>
          prev.map((row) =>
            row.id === user.id
              ? {
                  ...row,
                  password_reset_cooldown_seconds: err.retryAfter,
                  _cooldownSyncedPerfMs: syncedAtPerfMs,
                }
              : row,
          ),
        )
      }
      notify.error(
        'Failed to send reset email',
        err instanceof Error ? err.message : 'Unable to send password reset email.',
      )
    } finally {
      setSendingEmailUserId(null)
    }
  }

  const handleExportCsv = () => {
    downloadCsvFile(
      `zayrofinder-users-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'ID',
        'Full Name',
        'Username',
        'Email',
        'Phone',
        'Role',
        'Devices',
        'Status',
        'Last Login',
      ],
      users.map((u) => [
        u.id,
        u.full_name,
        u.username,
        u.email,
        u.phone || '',
        u.role,
        u.device_count ?? 0,
        u.is_active ? 'ACTIVE' : 'SUSPENDED',
        u.last_login || '',
      ]),
    )
    notify.success('CSV exported', `Downloaded ${users.length} account record(s).`)
  }

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-[#F59E0B]">
            Identity Directory
          </p>
          <h1 className="mt-0.5 font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
            User Management
          </h1>
          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Search live PostgreSQL accounts, review enrolled device counts, and manage active or suspended status.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg bg-[#F59E0B] px-4 py-2 text-sm font-bold text-slate-950 shadow-xs transition-colors hover:bg-[#fbbf24]"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {error ? (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="cursor-pointer rounded-md border border-rose-500/40 px-3 py-1 font-semibold hover:bg-rose-500/20"
          >
            Retry
          </button>
        </div>
      ) : null}

      {isLoading && users.length === 0 ? (
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D131F]" />
      ) : (
        <SuperAdminUsersTable
          users={users}
          currentOperatorId={account?.id}
          searchQuery={searchQuery}
          roleFilter={roleFilter}
          statusFilter={statusFilter}
          togglingUserId={togglingUserId}
          sendingEmailUserId={sendingEmailUserId}
          onSearchChange={setSearchQuery}
          onRoleFilterChange={setRoleFilter}
          onStatusFilterChange={setStatusFilter}
          onToggleSuspend={handleToggleSuspend}
          onSendResetEmail={handleSendResetEmail}
        />
      )}
    </div>
  )
}
