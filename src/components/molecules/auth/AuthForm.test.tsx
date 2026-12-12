import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthForm } from './AuthForm'

const { signUp, signInWithOAuth } = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithOAuth:
    vi.fn<(args: { options: { redirectTo: string } }) => Promise<{ error: null }>>(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('@/libs/supabase/client', () => ({
  createClient: () => ({ auth: { signUp, signInWithOAuth } }),
}))
vi.mock('@/libs/Toast', () => ({ Toast: { success: vi.fn(), error: vi.fn() } }))

const BOX = /Send me The Weekly Makeover/

const submit = (): void => {
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'cook@example.com' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'long-enough' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
}

const expectSignUpWith = async (weeklyMakeover: boolean): Promise<void> => {
  await waitFor(() => expect(signUp).toHaveBeenCalled())

  expect(signUp).toHaveBeenCalledWith(
    expect.objectContaining({
      options: expect.objectContaining({
        data: expect.objectContaining({ weekly_makeover: weeklyMakeover }),
      }),
    })
  )
}

describe('AuthForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    signUp.mockResolvedValue({ data: { user: null, session: null }, error: null })
    signInWithOAuth.mockResolvedValue({ error: null })
  })

  const googleRedirect = async (): Promise<URL> => {
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalled())
    return new URL(signInWithOAuth.mock.calls[0]?.[0].options.redirectTo ?? '')
  }

  it('keeps the Weekly Makeover box off the sign-in form', () => {
    render(<AuthForm />)

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('joins the email list by default at sign-up', async () => {
    render(<AuthForm />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(screen.getByRole('checkbox', { name: BOX })).toBeChecked()

    submit()
    await expectSignUpWith(true)
  })

  it('lets a new Google account join by default', async () => {
    render(<AuthForm />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))

    const url = await googleRedirect()

    expect(url.pathname).toBe('/auth/callback')
    expect(url.searchParams.get('weekly_makeover')).toBeNull()
  })

  it('tells the callback when the box was unchecked before Google', async () => {
    render(<AuthForm />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    fireEvent.click(screen.getByRole('checkbox', { name: BOX }))

    const url = await googleRedirect()

    expect(url.searchParams.get('weekly_makeover')).toBe('0')
  })

  it('stays off the list when the box is unchecked', async () => {
    render(<AuthForm />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    fireEvent.click(screen.getByRole('checkbox', { name: BOX }))

    submit()
    await expectSignUpWith(false)
  })
})
