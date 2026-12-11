export const THEME_STORAGE_KEY = 'theme'
export const LEGACY_THEME_KEYS = ['zf-user-theme', 'zf-sa-theme'] as const

export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");document.documentElement.classList.toggle("dark",t==="dark");localStorage.removeItem("zf-user-theme");localStorage.removeItem("zf-sa-theme");}catch(e){document.documentElement.classList.remove("dark");}})();`

export function readStoredDarkPreference(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark'
  } catch {
    return false
  }
}

export function applyThemeClass(isDark: boolean): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', isDark)
}

export function persistThemePreference(isDark: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light')
    for (const legacyKey of LEGACY_THEME_KEYS) {
      window.localStorage.removeItem(legacyKey)
    }
  } catch {
    // Ignore storage restrictions
  }
}
