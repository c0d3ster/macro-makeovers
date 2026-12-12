import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { RecipeReleaseButton } from './RecipeReleaseButton'

const mocks = vi.hoisted(() => ({
  scheduleRecipe: vi.fn(),
  setRecipeStatus: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}))
vi.mock('@/apiClients', () => ({
  useScheduleRecipe: () => mocks.scheduleRecipe,
  useSetRecipeStatus: () => mocks.setRecipeStatus,
}))

const props = {
  id: 'recipe-1',
  suggestedDate: '2026-12-21',
  minDate: '2026-12-13',
  releases: [{ id: 'recipe-2', title: 'Chicken Parm', publishOn: '2026-12-14' }],
}

describe('RecipeReleaseButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.scheduleRecipe.mockResolvedValue(undefined)
    mocks.setRecipeStatus.mockResolvedValue(undefined)
  })

  it('opens on the next open Monday with the other releases listed', async () => {
    render(<RecipeReleaseButton {...props} />)

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))

    expect(screen.getByText('Mon, Dec 14 · Chicken Parm')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mon, Dec 14, Chicken Parm' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Schedule for Mon, Dec 21' }))

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())

    expect(mocks.scheduleRecipe).toHaveBeenCalledWith('recipe-1', '2026-12-21')
  })

  it('schedules for a day picked on the calendar and warns about a shared week', async () => {
    render(<RecipeReleaseButton {...props} />)

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    fireEvent.click(screen.getByRole('button', { name: 'Thu, Dec 17' }))

    expect(screen.getByText('Same week as Chicken Parm.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Schedule for Thu, Dec 17' }))

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())

    expect(mocks.scheduleRecipe).toHaveBeenCalledWith('recipe-1', '2026-12-17')
  })

  it('keeps days before the earliest date closed', () => {
    render(<RecipeReleaseButton {...props} />)

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))

    expect(screen.getByRole('button', { name: 'Sat, Dec 12' })).toBeDisabled()
  })

  it('publishes right away', async () => {
    render(<RecipeReleaseButton {...props} />)

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    fireEvent.click(screen.getByRole('button', { name: 'Publish now' }))

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())

    expect(mocks.setRecipeStatus).toHaveBeenCalledWith('recipe-1', 'published')
    expect(mocks.scheduleRecipe).not.toHaveBeenCalled()
  })

  it('moves or removes a scheduled draft', async () => {
    render(<RecipeReleaseButton {...props} publishOn='2026-12-28' />)

    fireEvent.click(screen.getByRole('button', { name: 'Reschedule' }))

    expect(screen.getByRole('button', { name: 'Schedule for Mon, Dec 28' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Unschedule' }))

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())

    expect(mocks.scheduleRecipe).toHaveBeenCalledWith('recipe-1', null)
  })
})
