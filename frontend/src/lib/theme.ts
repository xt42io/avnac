import { useCallback, useEffect, useSyncExternalStore } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'avnac-theme'

const THEME_ORDER: ThemePreference[] = ['system', 'light', 'dark']
const DARK_QUERY = '(prefers-color-scheme: dark)'

const listeners = new Set<() => void>()
let fallbackPreference: ThemePreference = 'system'

function isThemePreference(v: unknown): v is ThemePreference {
  return v === 'system' || v === 'light' || v === 'dark'
}

export function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isThemePreference(stored) ? stored : 'system'
  } catch {
    return fallbackPreference
  }
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference !== 'system') return preference
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'
}

export function applyTheme(preference: ThemePreference = readThemePreference()) {
  document.documentElement.dataset.theme = resolveTheme(preference)
}

export function setThemePreference(preference: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    fallbackPreference = preference
  }
  applyTheme(preference)
  for (const listener of listeners) listener()
}

export function nextThemePreference(preference: ThemePreference): ThemePreference {
  return THEME_ORDER[(THEME_ORDER.indexOf(preference) + 1) % THEME_ORDER.length]
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_STORAGE_KEY) return
    applyTheme()
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function getServerThemePreference(): ThemePreference {
  return 'system'
}

export function useTheme() {
  const preference = useSyncExternalStore(subscribe, readThemePreference, getServerThemePreference)

  useEffect(() => {
    applyTheme(preference)
    if (preference !== 'system') return
    const media = window.matchMedia(DARK_QUERY)
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [preference])

  const cycleTheme = useCallback(() => {
    setThemePreference(nextThemePreference(preference))
  }, [preference])

  return { preference, setPreference: setThemePreference, cycleTheme }
}
