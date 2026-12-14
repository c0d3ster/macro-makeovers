import type { User } from '@supabase/supabase-js'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { accountTheme, syncAccountTheme } from './siteTheme'

const { updateUser } = vi.hoisted(() => ({
  updateUser: vi.fn().mockResolvedValue({ error: null }),
}))

vi.mock('@/libs/supabase/client', () => ({
  createClient: () => ({ auth: { updateUser } }),
}))

const member = (metadata: Record<string, unknown>): User =>
  ({ id: 'user-1', user_metadata: metadata }) as User

describe('siteTheme', () => {
  beforeEach(() => {
    document.documentElement.dataset.theme = 'dark'
    localStorage.clear()
    updateUser.mockClear()
  })

  afterEach(() => {
    delete document.documentElement.dataset.theme
  })

  it('reads only a valid theme from the account', () => {
    expect(accountTheme(member({ theme: 'light' }))).toBe('light')
    expect(accountTheme(member({ theme: 'blue' }))).toBeNull()
    expect(accountTheme(member({}))).toBeNull()
  })

  it("shows the account's theme on sign-in", () => {
    syncAccountTheme(member({ theme: 'light' }))

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('theme')).toBe('light')
    expect(updateUser).not.toHaveBeenCalled()
  })

  it("saves this device's choice to an account without one", () => {
    localStorage.setItem('theme', 'light')

    syncAccountTheme(member({}))

    expect(updateUser).toHaveBeenCalledWith({ data: { theme: 'light' } })
  })

  it('saves nothing when neither has picked a theme', () => {
    syncAccountTheme(member({}))

    expect(updateUser).not.toHaveBeenCalled()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
