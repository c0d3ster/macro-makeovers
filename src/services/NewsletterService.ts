import { createHash } from 'node:crypto'

import type {
  NewsletterRecipient,
  NewsletterRepository,
} from '@/libs/newsletter/NewsletterRepository'
import type { EmailService } from '@/services/EmailService'

import { logger } from '@/libs/Logger'
import { weeklyMakeoverEmail } from '@/libs/newsletter'
import { addDays, daysSinceMonday, publishToday } from '@/libs/recipes'
import { getBaseUrl } from '@/utils/Env'

import { unsubscribeUrlFor } from './EmailSubscriptionService'

// Resend takes at most 100 emails in one batch
const BATCH_SIZE = 100

// Leaves room inside the route's 300 seconds. What is left goes out on the next run.
const MAX_RUN_MS = 4 * 60 * 1000

// Issues start on Monday. Tuesday is the fallback for a Monday run that never happened.
const LAST_START_DAY = 1

type SendResult = {
  status: 'sent' | 'nothing_to_send' | 'partly_sent' | 'email_off'
  sent: number
}

// The same people always get the same key, so Resend drops a batch it already took when a run
// died before recording it
const batchKey = (
  issueId: string,
  recipients: readonly NewsletterRecipient[]
): string => {
  const people = createHash('sha256')
    .update(recipients.map(({ id }) => id).join(','))
    .digest('hex')
  return `weekly-makeover/${issueId}/${people}`
}

// Sends The Weekly Makeover. Safe to run every day, and twice at once: a week gets one issue, one
// run sends it at a time, and everyone already sent it is skipped.
export class NewsletterService {
  constructor(
    private repository: NewsletterRepository,
    private emailService: EmailService
  ) {}

  async sendWeeklyMakeover(now: Date = new Date()): Promise<SendResult> {
    // Checked first, so a site without Resend never marks recipes as sent
    if (!this.emailService.isConfigured) return { status: 'email_off', sent: 0 }

    const today = publishToday(now)
    const sinceMonday = daysSinceMonday(today)
    if (sinceMonday <= LAST_START_DAY) {
      await this.repository.createIssue(addDays(today, -sinceMonday))
    }

    const issueId = await this.repository.claimOpenIssue()
    if (!issueId) return { status: 'nothing_to_send', sent: 0 }

    try {
      const result = await this.sendIssue(issueId)
      logger.info('Weekly Makeover run finished', { issueId, ...result })
      return result
    } catch (error) {
      await this.repository.releaseIssue(issueId)
      throw error
    }
  }

  private async sendIssue(issueId: string): Promise<SendResult> {
    const recipes = await this.repository.listIssueRecipes(issueId)
    if (recipes.length === 0) {
      await this.repository.completeIssue(issueId)
      return { status: 'nothing_to_send', sent: 0 }
    }

    const content = weeklyMakeoverEmail(recipes, getBaseUrl())
    const stopAt = Date.now() + MAX_RUN_MS
    let sent = 0

    while (Date.now() < stopAt) {
      const recipients = await this.repository.listRecipients(issueId, BATCH_SIZE)
      if (recipients.length === 0) {
        await this.repository.completeIssue(issueId)
        return { status: 'sent', sent }
      }
      await this.emailService.sendListBatch(
        recipients.map(({ email, token }) => ({
          to: email,
          unsubscribeUrl: unsubscribeUrlFor(token),
        })),
        content,
        batchKey(issueId, recipients)
      )
      await this.repository.recordDeliveries(issueId, recipients)
      sent += recipients.length
    }

    await this.repository.releaseIssue(issueId)
    return { status: 'partly_sent', sent }
  }
}
