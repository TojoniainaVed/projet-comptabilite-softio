import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  DEFAULT_APPEARANCE,
  type AppearanceColor,
  type AppearanceMode,
  type AppearancePreferences,
} from './appearance.types'

interface AppearanceContextValue {
  preferences: AppearancePreferences
  resolvedMode: 'light' | 'dark'
  updatePreferences: (changes: Partial<AppearancePreferences>) => void
  resetPreferences: () => void
}

interface StoredAppearance {
  userId: number | null
  preferences: AppearancePreferences
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null)

const STORAGE_PREFIX = 'softio:appearance:user:'

const isAppearanceMode = (value: unknown): value is AppearanceMode =>
  value === 'light' || value === 'dark' || value === 'system'

const isAppearanceColor = (value: unknown): value is AppearanceColor =>
  value === 'green' ||
  value === 'blue' ||
  value === 'violet' ||
  value === 'orange' ||
  value === 'emerald'

function readPreferences(userId: number): AppearancePreferences {
  try {
    const stored = localStorage.getItem(`${STORAGE_PREFIX}${userId}`)

    if (!stored) return DEFAULT_APPEARANCE

    const parsed: unknown = JSON.parse(stored)

    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_APPEARANCE
    }

    const value = parsed as Record<string, unknown>

    return {
      mode: isAppearanceMode(value.mode)
        ? value.mode
        : DEFAULT_APPEARANCE.mode,
      color: isAppearanceColor(value.color)
        ? value.color
        : DEFAULT_APPEARANCE.color,
      compactSidebar:
        typeof value.compactSidebar === 'boolean'
          ? value.compactSidebar
          : DEFAULT_APPEARANCE.compactSidebar,
    }
  } catch {
    return DEFAULT_APPEARANCE
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [storedAppearance, setStoredAppearance] = useState<StoredAppearance>({
    userId: null,
    preferences: DEFAULT_APPEARANCE,
  })

  const [systemDark, setSystemDark] = useState(false)

  useEffect(() => {
    if (userId === null) {
      setStoredAppearance({
        userId: null,
        preferences: DEFAULT_APPEARANCE,
      })
      return
    }

    setStoredAppearance({
      userId,
      preferences: readPreferences(userId),
    })
  }, [userId])

  const preferences =
    storedAppearance.userId === userId
      ? storedAppearance.preferences
      : DEFAULT_APPEARANCE

  const updatePreferences = useCallback(
    (changes: Partial<AppearancePreferences>) => {
      setStoredAppearance((current) => ({
        userId,
        preferences: {
          ...(current.userId === userId
            ? current.preferences
            : DEFAULT_APPEARANCE),
          ...changes,
        },
      }))
    },
    [userId],
  )

  const resetPreferences = useCallback(() => {
    setStoredAppearance({
      userId,
      preferences: DEFAULT_APPEARANCE,
    })
  }, [userId])

  useEffect(() => {
    if (userId === null || storedAppearance.userId !== userId) return

    try {
      localStorage.setItem(
        `${STORAGE_PREFIX}${userId}`,
        JSON.stringify(storedAppearance.preferences),
      )
    } catch {
      // La personnalisation reste utilisable même si le stockage est indisponible.
    }
  }, [userId, storedAppearance])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const updateSystemMode = () => setSystemDark(media.matches)

    updateSystemMode()
    media.addEventListener('change', updateSystemMode)

    return () => media.removeEventListener('change', updateSystemMode)
  }, [])

  const resolvedMode =
    preferences.mode === 'system'
      ? systemDark
        ? 'dark'
        : 'light'
      : preferences.mode

  useEffect(() => {
    const root = document.documentElement

    root.dataset.theme = resolvedMode
    root.dataset.accent = preferences.color
    root.dataset.sidebar = preferences.compactSidebar ? 'compact' : 'expanded'
    root.style.colorScheme = resolvedMode
  }, [resolvedMode, preferences.color, preferences.compactSidebar])

  const value = useMemo<AppearanceContextValue>(
    () => ({
      preferences,
      resolvedMode,
      updatePreferences,
      resetPreferences,
    }),
    [preferences, resolvedMode, updatePreferences, resetPreferences],
  )

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppearance(): AppearanceContextValue {
  const context = useContext(AppearanceContext)

  if (!context) {
    throw new Error('useAppearance doit être utilisé dans un ThemeProvider.')
  }

  return context
}
