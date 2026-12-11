'use client'

import Link from 'next/link'
import { Ban, CheckCircle2, LocateFixed, Search, Shield } from 'lucide-react'
import { PopoverSelect, type PopoverSelectOption } from '@/shared/components/PopoverSelect'
import { SendResetEmailButton } from './SendResetEmailButton'
import type { SuperAdminDirectoryUser } from '../services/sa-users-api'
import { formatRelativeTime } from '../utils/sa-formatters'

const ROLE_FILTER_OPTIONS: readonly PopoverSelectOption<'all' | 'USER' | 'SUPERADMIN'>[] = [
  { value: 'all', label: 'All Roles' },
  { value: 'USER', label: 'Users' },
  { value: 'SUPERADMIN', label: 'SuperAdmins' },
]

const STATUS_FILTER_OPTIONS: readonly PopoverSelectOption<'all' | 'active' | 'suspended'>[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
]

export type SuperAdminUserStatus = 'Active' | 'Suspended'
export type SuperAdminStatusFilter = 'All' | SuperAdminUserStatus

export interface SuperAdminManagedUser {
  id: string
  initials: string
  name: string
  email: string
  deviceIcon: string
  deviceSummary: string
  udid: string
  status: SuperAdminUserStatus
  isRestricted?: boolean
}

export interface SuperAdminUsersTableProps {
  users?: SuperAdminDirectoryUser[]
  currentOperatorId?: string | null
  searchQuery?: string
  roleFilter?: 'all' | 'USER' | 'SUPERADMIN'
  statusFilter?: 'all' | 'active' | 'suspended'
  togglingUserId?: string | null
  sendingEmailUserId?: string | null
  onSearchChange?: (value: string) => void
  onRoleFilterChange?: (value: 'all' | 'USER' | 'SUPERADMIN') => void
  onStatusFilterChange?: (value: 'all' | 'active' | 'suspended') => void
  onToggleSuspend?: (user: SuperAdminDirectoryUser) => void | Promise<void>
  onSendResetEmail?: (user: SuperAdminDirectoryUser) => void | Promise<void>
}

function getInitials(fullName?: string, username?: string): string {
  const src = (fullName || username || '').trim()
  if (!src) return 'U'
  const parts = src.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function SuperAdminUsersTable({
  users = [],
  currentOperatorId,
  searchQuery = '',
  roleFilter = 'all',
  statusFilter = 'all',
  togglingUserId = null,
  sendingEmailUserId = null,
  onSearchChange,
  onRoleFilterChange,
  onStatusFilterChange,
  onToggleSuspend,
  onSendResetEmail,
}: SuperAdminUsersTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800/90 dark:bg-[#0D131F]">
      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search by name, Gmail, or phone..."
            aria-label="Search accounts"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F59E0B] focus:outline-none dark:border-slate-800 dark:bg-[#070B12] dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PopoverSelect
            ariaLabel="Filter by role"
            value={roleFilter}
            options={ROLE_FILTER_OPTIONS}
            variant="superadmin"
            onChange={(value) => onRoleFilterChange?.(value)}
          />

          <PopoverSelect
            ariaLabel="Filter by status"
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            variant="superadmin"
            onChange={(value) => onStatusFilterChange?.(value)}
          />
        </div>
      </div>

      {/* Directory Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[54rem] text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/70 font-mono text-xs font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-900/40">
            <tr>
              <th className="px-5 py-3">Account</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Devices</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Last Login</th>
              <th className="px-5 py-3 text-right">Governance</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {users.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  No accounts match your current filters.
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const isSelf = currentOperatorId && user.id === currentOperatorId
                const isAdmin = user.role === 'SUPERADMIN'
                const isBusy = togglingUserId === user.id
                const isSendingEmail = sendingEmailUserId === user.id

                return (
                  <tr
                    key={user.id}
                    className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/40"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/superadmin/users/${encodeURIComponent(user.id)}`}
                        className="group flex items-center gap-3"
                      >
                        <span
                          className={[
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold',
                            isAdmin
                              ? 'border-[#F59E0B]/60 bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]'
                              : 'border-indigo-500/40 bg-indigo-500/15 text-[#4E45DC] dark:text-indigo-300',
                          ].join(' ')}
                        >
                          {getInitials(user.full_name, user.username)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 group-hover:text-amber-600 dark:text-white dark:group-hover:text-[#F59E0B]">
                            {user.full_name || user.username}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {user.email}
                            {user.phone ? ` · ${user.phone}` : ''}
                          </p>
                        </div>
                      </Link>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={[
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold uppercase',
                          isAdmin
                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]'
                            : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
                        ].join(' ')}
                      >
                        {isAdmin ? <Shield className="h-3 w-3" /> : null}
                        {user.role}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 font-mono font-semibold text-slate-700 dark:text-slate-200">
                      {user.device_count ?? 0}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={[
                          'inline-flex rounded-full px-2.5 py-0.5 font-mono text-xs font-bold uppercase',
                          user.is_active
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
                        ].join(' ')}
                      >
                        {user.is_active ? 'ACTIVE' : 'SUSPENDED'}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-slate-500 dark:text-slate-400">
                      {formatRelativeTime(user.last_login)}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <SendResetEmailButton
                          isAdmin={isAdmin}
                          isSending={isSendingEmail}
                          userEmail={user.email}
                          cooldownSeconds={user.password_reset_cooldown_seconds ?? 0}
                          syncedAtPerfMs={user._cooldownSyncedPerfMs ?? 0}
                          onSend={() => {
                            if (!isAdmin) void onSendResetEmail?.(user)
                          }}
                        />

                        <Link
                          href={`/superadmin/find-device?userId=${encodeURIComponent(user.id)}&userEmail=${encodeURIComponent(user.email)}`}
                          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400 bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-2xs transition-colors hover:bg-[#F59E0B] dark:border-amber-400 dark:bg-[#F59E0B] dark:text-slate-950 dark:hover:bg-[#fbbf24]"
                        >
                          <LocateFixed className="h-3 w-3" />
                          Locate
                        </Link>

                        <button
                          type="button"
                          disabled={Boolean(isSelf) || isBusy}
                          title={isSelf ? 'Cannot suspend current active session' : undefined}
                          onClick={() => {
                            if (!isSelf) void onToggleSuspend?.(user)
                          }}
                          className={[
                            'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                            isSelf
                              ? 'cursor-not-allowed border-slate-300 bg-slate-200 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                              : user.is_active
                                ? 'cursor-pointer border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/40'
                                : 'cursor-pointer border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/40',
                          ].join(' ')}
                        >
                          {isSelf || user.is_active ? (
                            <>
                              <Ban className="h-3 w-3" />
                              {isBusy ? 'Updating…' : 'Suspend'}
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              {isBusy ? 'Updating…' : 'Activate'}
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
