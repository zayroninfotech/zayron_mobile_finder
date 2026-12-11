// Color palette for user panel

export const userColors = {
  accent: '#0284C7',
  success: '#15803D',
  onSuccess: '#FFFFFF',
  warning: '#D97706',
  onWarning: '#0F172A',
  error: '#DC2626',
  onError: '#FFFFFF',
  primary: '#4E45DC',
  onPrimary: '#FFFFFF',
  primaryHover: '#3F37B8',
  secondary: '#EEF2FF',
  onSecondary: '#1E1B4B',
  background: '#F8FAFC',
  onBackground: '#0F172A',
  surface: '#FFFFFF',
  onSurface: '#0F172A',
  surfaceVariant: '#F1F5F9',
  onSurfaceVariant: '#475569',
  outline: '#CBD5E1',
  outlineVariant: '#E2E8F0',
} as const

export type UserColorKey = keyof typeof userColors
