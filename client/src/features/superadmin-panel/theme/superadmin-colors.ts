// Color palette for superadmin panel

export const superadminColors = {
  primary: '#1E1B4B',
  onPrimary: '#FFFFFF',
  primaryHover: '#312E81',
  background: '#090D16',
  onBackground: '#FFFFFF',
  surface: '#0F172A',
  onSurface: '#FFFFFF',
  surfaceElevated: '#1E293B',
  onSurfaceElevated: '#FFFFFF',
  surfaceVariant: '#1E293B',
  onSurfaceVariant: '#94A3B8',
  outline: '#334155',
  outlineVariant: '#1E293B',
  sovereignGold: '#F59E0B',
  onSovereignGold: '#090D16',
  sovereignGoldDark: '#D97706',
} as const

export type SuperAdminColorKey = keyof typeof superadminColors
