import type { User } from '@supabase/supabase-js'

import { logger } from '@/libs/Logger'
import { createClient } from '@/libs/supabase/client'

export type SiteTheme = 'dark' | 'light'

const STORAGE_KEY = 'theme'

const isSiteTheme = (value: unknown): value is SiteTheme =>
  value === 'dark' || value === 'light'

// The theme saved on a member's account, if they ever picked one
export const accountTheme = (user: User): SiteTheme | null => {
  const theme: unknown = user.user_metadata.theme
  return isSiteTheme(theme) ? theme : null
}

// A choice made on this device, as opposed to one that follows the system setting
export const storedTheme = (): SiteTheme | null => {
  try {
    const theme = localStorage.getItem(STORAGE_KEY)
    return isSiteTheme(theme) ? theme : null
  } catch {
    return null
  }
}

// Shows the theme now and remembers it on this device
export const applyTheme = (theme: SiteTheme): void => {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage can be blocked. The choice still applies for this visit.
  }
}

// Keeps it on the account too, so other devices and The Weekly Makeover match. A database
// trigger copies it to the profile row.
export const saveAccountTheme = async (theme: SiteTheme): Promise<void> => {
  const { error } = await createClient().auth.updateUser({ data: { theme } })
  if (error) logger.warn('Could not save the theme to the account', { error: error.message })
}

// On sign-in the account's theme wins. An account without one takes this device's choice.
export const syncAccountTheme = (user: User): void => {
  const saved = accountTheme(user)
  if (saved) {
    if (document.documentElement.dataset.theme !== saved || storedTheme() !== saved) {
      applyTheme(saved)
    }
    return
  }
  const local = storedTheme()
  if (local) void saveAccountTheme(local)
}
