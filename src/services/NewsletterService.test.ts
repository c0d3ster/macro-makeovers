import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { NewsletterRepository } from '@/libs/newsletter/NewsletterRepository'

import { withSingleBuild } from '@/tests/fixtures/recipeCard'

import type { EmailService } from './EmailService'

import { NewsletterService } from './NewsletterService'

vi.mock('@/libs/DB', () => ({ db: {} }))
vi.mock('@/models', () => ({ schemas: {} }))

const MONDAY = new Date('2026-12-14T14:00:00Z')
const TUESDAY = new Date('2026-12-15T14:00:00Z')
const WEDNESDAY = new Date('2026-12-16T14:00:00Z')

const chili = withSingleBuild({
  slug: 'chili',
  title: 'Chili',
  summary: 'Smoky.',
  servings: 4,
  totalMinutes: 40,
  costTier: 1,
  difficulty: 1,
  tags: [],
  calories: 400,
  carbsG: 40,
  fatG: 10,
  proteinG: 38,
})

const reader = {
  id: 'sub-1',
  email: 'cook@example.com',
  token: 'token-1',
  theme: 'dark' as const,
}
const lightReader = {
  id: 'sub-2',
  email: 'baker@example.com',
  token: 'token-2',
  theme: 'light' as const,
}

const repository = {
  createIssue: vi.fn(),
  claimOpenIssue: vi.fn(),
  listIssueRecipes: vi.fn(),
  listRecipients: vi.fn(),
  recordDeliveries: vi.fn(),
  completeIssue: vi.fn(),
  releaseIssue: vi.fn(),
}
const sendListBatch = vi.fn()

const setup = (isConfigured = true): NewsletterService =>
  new NewsletterService(
    repository as unknown as NewsletterRepository,
    { isConfigured, sendListBatch } as unknown as EmailService
  )

describe('NewsletterService', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    repository.claimOpenIssue.mockResolvedValue('issue-1')
    repository.listIssueRecipes.mockResolvedValue([chili])
    repository.listRecipients.mockResolvedValueOnce([reader]).mockResolvedValue([])
  })

  it('sends the week to everyone, then closes the issue', async () => {
    await expect(setup().sendWeeklyMakeover(MONDAY)).resolves.toEqual({
      status: 'sent',
      sent: 1,
    })

    expect(repository.createIssue).toHaveBeenCalledWith('2026-12-14')
    expect(sendListBatch).toHaveBeenCalledWith(
      [
        {
          to: 'cook@example.com',
          unsubscribeUrl: expect.stringContaining('/unsubscribe?token=token-1'),
        },
      ],
      expect.objectContaining({ subject: 'The Weekly Makeover: Chili' }),
      expect.stringContaining('issue-1')
    )
    expect(repository.recordDeliveries).toHaveBeenCalledWith('issue-1', [reader])
    expect(repository.completeIssue).toHaveBeenCalledWith('issue-1')
  })

  it('sends each reader the theme on their account', async () => {
    repository.listRecipients
      .mockReset()
      .mockResolvedValueOnce([reader, lightReader])
      .mockResolvedValue([])

    await expect(setup().sendWeeklyMakeover(MONDAY)).resolves.toEqual({
      status: 'sent',
      sent: 2,
    })

    expect(sendListBatch).toHaveBeenCalledTimes(2)

    const [darkCall, lightCall] = sendListBatch.mock.calls

    expect(darkCall?.[0]).toEqual([expect.objectContaining({ to: 'cook@example.com' })])
    expect(darkCall?.[1].html).toContain('#0c0b0a')
    expect(lightCall?.[0]).toEqual([expect.objectContaining({ to: 'baker@example.com' })])
    expect(lightCall?.[1].html).toContain('#f5efe3')
    expect(darkCall?.[2]).not.toBe(lightCall?.[2])
    expect(repository.recordDeliveries).toHaveBeenCalledWith('issue-1', [reader])
    expect(repository.recordDeliveries).toHaveBeenCalledWith('issue-1', [lightReader])
  })

  it("starts Monday's issue on Tuesday when Monday was missed", async () => {
    await setup().sendWeeklyMakeover(TUESDAY)

    expect(repository.createIssue).toHaveBeenCalledWith('2026-12-14')
  })

  it('only finishes an open issue later in the week', async () => {
    await setup().sendWeeklyMakeover(WEDNESDAY)

    expect(repository.createIssue).not.toHaveBeenCalled()
    expect(sendListBatch).toHaveBeenCalledTimes(1)
  })

  it('sends nothing when no issue is open', async () => {
    repository.claimOpenIssue.mockResolvedValue(undefined)

    await expect(setup().sendWeeklyMakeover(MONDAY)).resolves.toEqual({
      status: 'nothing_to_send',
      sent: 0,
    })
    expect(sendListBatch).not.toHaveBeenCalled()
  })

  it('leaves the issue open for the next run when a send fails', async () => {
    sendListBatch.mockRejectedValue(new Error('Resend down'))

    await expect(setup().sendWeeklyMakeover(MONDAY)).rejects.toThrow('Resend down')
    expect(repository.recordDeliveries).not.toHaveBeenCalled()
    expect(repository.completeIssue).not.toHaveBeenCalled()
    expect(repository.releaseIssue).toHaveBeenCalledWith('issue-1')
  })

  it('never uses up recipes while email is off', async () => {
    await expect(setup(false).sendWeeklyMakeover(MONDAY)).resolves.toEqual({
      status: 'email_off',
      sent: 0,
    })
    expect(repository.createIssue).not.toHaveBeenCalled()
  })
})
