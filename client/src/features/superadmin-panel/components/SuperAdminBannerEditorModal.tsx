// # SuperAdminBannerEditorModal Component
// Modal for creating/editing dynamic banners

'use client'

import { useState } from 'react'
import { SuperAdminPrimaryButton } from './SuperAdminPrimaryButton'
import { SuperAdminDangerButton } from './SuperAdminDangerButton'
import type { Banner } from '@/shared/types/banner.types'

interface SuperAdminBannerEditorModalProps {
  initialBanner?: Banner | null
  onClose?: () => void
  onSave?: (banner: Partial<Banner>) => Promise<void>
}

export function SuperAdminBannerEditorModal({ initialBanner, onClose = () => {}, onSave = async () => {} }: SuperAdminBannerEditorModalProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    background_color: '#F59E0B',
    text_color: '#1F2937',
    is_active: true,
    start_date: '',
    end_date: '',
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const open = () => {
    if (initialBanner) {
      setFormData({
        title: initialBanner.title,
        message: initialBanner.message,
        background_color: initialBanner.background_color,
        text_color: initialBanner.text_color,
        is_active: initialBanner.is_active,
        start_date: initialBanner.start_date ? initialBanner.start_date.split('T')[0] : '',
        end_date: initialBanner.end_date ? initialBanner.end_date.split('T')[0] : '',
      })
    } else {
      setFormData({
        title: '',
        message: '',
        background_color: '#F59E0B',
        text_color: '#1F2937',
        is_active: true,
        start_date: '',
        end_date: '',
      })
    }
    setIsOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)
    try {
      await onSave(formData)
      setIsOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save banner')
    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) {
    return (
      <SuperAdminPrimaryButton variant="outline" onClick={open} size="sm">
        {initialBanner ? 'Edit Banner' : 'Create Banner'}
      </SuperAdminPrimaryButton>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-2xl bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold text-white">
            {initialBanner ? 'Edit Banner' : 'Create New Banner'}
          </h2>
          <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-white">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-900/30 border border-red-700 rounded-lg text-red-300 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Title</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Message</label>
            <textarea
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              rows={3}
              className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
              required
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Background Color</label>
              <input
                type="color"
                value={formData.background_color}
                onChange={(e) => setFormData({ ...formData, background_color: e.target.value })}
                className="w-full h-10 bg-gray-700 border border-gray-600 rounded-lg cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Text Color</label>
              <input
                type="color"
                value={formData.text_color}
                onChange={(e) => setFormData({ ...formData, text_color: e.target.value })}
                className="w-full h-10 bg-gray-700 border border-gray-600 rounded-lg cursor-pointer"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Start Date</label>
              <input
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">End Date</label>
              <input
                type="date"
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input
              type="checkbox"
              checked={formData.is_active}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              className="w-4 h-4 text-yellow-500 border-gray-600 rounded focus:ring-yellow-500"
            />
            Active
          </label>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-700">
            <SuperAdminPrimaryButton variant="secondary" onClick={() => setIsOpen(false)}>
              Cancel
            </SuperAdminPrimaryButton>
            {initialBanner && (
              <SuperAdminDangerButton variant="danger-outline" onClick={() => {}} size="sm">
                Delete
              </SuperAdminDangerButton>
            )}
            <SuperAdminPrimaryButton type="submit" isLoading={isLoading}>
              {initialBanner ? 'Update' : 'Create'}
            </SuperAdminPrimaryButton>
          </div>
        </form>
      </div>
    </div>
  )
}
