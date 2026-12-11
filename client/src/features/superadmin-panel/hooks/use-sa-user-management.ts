// # useSaUserManagement Hook
// SuperAdmin user management

import { useState, useEffect, useCallback } from 'react'
import { saUsersApi } from '../services/sa-users-api'
import type { User } from '@/shared/types/auth.types'

export interface UseSaUserManagementReturn {
  users: User[]
  totalUsers: number
  currentPage: number
  totalPages: number
  searchQuery: string
  isLoading: boolean
  error: Error | null
  fetchUsers: (page?: number) => Promise<void>
  setSearchQuery: (query: string) => void
  setPage: (page: number) => void
}

export function useSaUserManagement(): UseSaUserManagementReturn {
  const [users, setUsers] = useState<User[]>([])
  const [totalUsers, setTotalUsers] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const fetchUsers = useCallback(async (page = 1) => {
    try {
      setIsLoading(true)
      const data = await saUsersApi.getUsers({ page, limit: 20, search: searchQuery })
      setUsers(data.users)
      setTotalUsers(data.total)
      setCurrentPage(data.page)
      setTotalPages(data.totalPages)
    } catch (err) {
      setError(err as Error)
    } finally {
      setIsLoading(false)
    }
  }, [searchQuery])

  const setPage = (page: number) => {
    setCurrentPage(page)
    fetchUsers(page)
  }

  useEffect(() => {
    fetchUsers(1)
  }, [fetchUsers])

  return {
    users,
    totalUsers,
    currentPage,
    totalPages,
    searchQuery,
    isLoading,
    error,
    fetchUsers,
    setSearchQuery,
    setPage,
  }
}
