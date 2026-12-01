export type AppearanceMode = 'light' | 'dark' | 'system'

export type AppearanceColor =
  | 'green'
  | 'blue'
  | 'violet'
  | 'orange'
  | 'emerald'

export interface AppearancePreferences {
  mode: AppearanceMode
  color: AppearanceColor
  compactSidebar: boolean
}

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  mode: 'light',
  color: 'green',
  compactSidebar: false,
}
