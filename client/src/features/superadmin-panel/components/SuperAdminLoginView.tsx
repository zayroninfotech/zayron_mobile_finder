// # SuperAdminLoginView Component
// SuperAdmin login page

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useSaAuth } from '../hooks/use-sa-auth'
import { BrandLogo } from '@/shared/components/BrandLogo'
import { SuperAdminLoginButton } from './SuperAdminLoginButton'
import { SuperAdminGoldAvatar } from './SuperAdminGoldAvatar'

export function SuperAdminLoginView() {
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const { login, isLoading } = useSaAuth()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await login(identifier, password)
      router.replace('/superadmin/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    }
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-gray-900 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex justify-center">
            <BrandLogo size="lg" />
          </div>
          <h1 className="text-3xl font-bold text-white mt-4">SuperAdmin Portal</h1>
          <p className="text-gray-400 mt-2">Sign in to access admin panel</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 bg-gray-800 p-8 rounded-xl border border-gray-700">
          {error && (
            <div className="p-4 bg-red-900/30 border border-red-700 rounded-lg text-red-300 text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="identifier" className="block text-sm font-medium text-gray-300 mb-1">
              Email or username
            </label>
            <input
              id="identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
              required
              autoComplete="username"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-1">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
              required
              autoComplete="current-password"
            />
          </div>

          <SuperAdminLoginButton type="submit" isLoading={isLoading}>
            Sign In
          </SuperAdminLoginButton>
          <Link
            className="block text-center text-sm text-yellow-400 hover:text-yellow-300 hover:underline"
            href="/superadmin/reset-password"
          >
            Forgot password?
          </Link>
        </form>
      </div>
    </div>
  )
}
