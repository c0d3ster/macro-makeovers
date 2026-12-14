import type { User } from '@supabase/supabase-js'

import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '@/providers/AuthContext'

import { ThemeToggle } from './ThemeToggle'

const { saveAccountTheme } = vi.hoisted(() => ({ saveAccountTheme: vi.fn() }))

vi.mock('@/utils/siteTheme', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/siteTheme')>()),
  saveAccountTheme,
}))

describe('ThemeToggle', () => {
  beforeEach(() => {
    document.documentElement.dataset.theme = 'dark'
    localStorage.clear()
    saveAccountTheme.mockReset()
  })

  afterEach(() => {
    delete document.documentElement.dataset.theme
  })

  it('offers the other theme', () => {
    render(<ThemeToggle />)

    expect(
      screen.getByRole('button', { name: 'Switch to light theme' })
    ).toBeInTheDocument()
  })

  it('switches the page theme and remembers it', async () => {
    render(<ThemeToggle />)

    fireEvent.click(
      screen.getByRole('button', { name: 'Switch to light theme' })
    )

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('theme')).toBe('light')
    expect(
      await screen.findByRole('button', { name: 'Switch to dark theme' })
    ).toBeInTheDocument()
  })

  it('switches back to dark', () => {
    document.documentElement.dataset.theme = 'light'
    render(<ThemeToggle />)

    fireEvent.click(
      screen.getByRole('button', { name: 'Switch to dark theme' })
    )

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('leaves the account alone when signed out', () => {
    render(<ThemeToggle />)

    fireEvent.click(
      screen.getByRole('button', { name: 'Switch to light theme' })
    )

    expect(saveAccountTheme).not.toHaveBeenCalled()
  })

  it('saves the choice to the account when signed in', () => {
    const user = { id: 'user-1', user_metadata: {} } as User
    render(
      <AuthContext value={{ user, isLoaded: true, signOut: vi.fn() }}>
        <ThemeToggle />
      </AuthContext>
    )

    fireEvent.click(
      screen.getByRole('button', { name: 'Switch to light theme' })
    )

    expect(saveAccountTheme).toHaveBeenCalledWith('light')
  })
})
