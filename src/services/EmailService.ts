import type { Resend } from 'resend'

import { Env } from '@/libs/Env'
import { logger } from '@/libs/Logger'
import { LIST_FOOTER_SLOT } from '@/libs/newsletter/listFooterSlot'
import { NEWSLETTER_NAME } from '@/libs/newsletter/newsletterName'
import { getBaseUrl } from '@/utils/Env'
import { escapeHtml } from '@/utils/escapeHtml'

const NL_RE = /\n/g

// Sent through Resend from the verified macromakeovers.com domain
const FROM_ADDRESS = 'Macro Makeovers <hello@macromakeovers.com>'

type MakeoverIdeaEmail = {
  name: string
  email: string
  dish: string
  recipeUrl: string | null
  details: string | null
}

type SubscriberEmail = {
  to: string
  // Every list email carries a working unsubscribe link
  unsubscribeUrl: string
}

const listFooter = (unsubscribeUrl: string): string => `
  <p style="color:#777;font-size:12px;margin-top:32px">
    You get this because you signed up at macromakeovers.com.
    <a href="${unsubscribeUrl}" style="color:inherit">Unsubscribe</a>
    ${Env.MAILING_ADDRESS ? `<br>${escapeHtml(Env.MAILING_ADDRESS)}` : ''}
  </p>
`

// In the email's own slot when it has one, else at the end
const withListFooter = (html: string, unsubscribeUrl: string): string =>
  html.includes(LIST_FOOTER_SLOT)
    ? html.replace(LIST_FOOTER_SLOT, listFooter(unsubscribeUrl))
    : `${html}${listFooter(unsubscribeUrl)}`

// Lets mail apps show their own unsubscribe button
const listHeaders = (unsubscribeUrl: string): Record<string, string> => ({
  'List-Unsubscribe': `<${unsubscribeUrl}>`,
})

export class EmailService {
  constructor(private resend: Resend | null) {}

  // False without a Resend key, when nothing can be sent
  get isConfigured(): boolean {
    return this.resend !== null
  }

  /**
   * Email a makeover idea from the about page to the support inbox. Replies go to the sender.
   */
  async sendContactFormEmail({
    name,
    email,
    dish,
    recipeUrl,
    details,
  }: MakeoverIdeaEmail): Promise<void> {
    if (!this.resend) {
      logger.warn('Resend not configured - skipping email send', { dish })
      return
    }

    const recipeLine = recipeUrl
      ? `<p><strong>Recipe:</strong> <a href="${escapeHtml(recipeUrl)}">${escapeHtml(recipeUrl)}</a></p>`
      : ''
    const detailsBlock = details
      ? `<p><strong>Details:</strong></p><p>${escapeHtml(details).replace(NL_RE, '<br>')}</p>`
      : ''

    // Resend reports failures in the result instead of throwing
    const { error } = await this.resend.emails.send({
      from: FROM_ADDRESS,
      to: Env.SUPPORT_EMAIL,
      replyTo: email,
      subject: `Makeover idea: ${dish.replace(NL_RE, ' ')}`,
      html: `
        <h2>New makeover idea</h2>
        <p><strong>From:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p>
        <p><strong>Dish:</strong> ${escapeHtml(dish)}</p>
        ${recipeLine}
        ${detailsBlock}
      `,
    })

    if (error) {
      logger.error('Failed to send makeover idea email', {
        error: error.message,
        dish,
      })
      throw new Error(error.message)
    }

    logger.info('Makeover idea email sent', { dish })
  }

  /**
   * Double opt-in: the link confirms the address before any list email goes out
   */
  async sendSubscriptionConfirmEmail({
    to,
    confirmUrl,
    unsubscribeUrl,
  }: SubscriberEmail & { confirmUrl: string }): Promise<void> {
    if (!this.resend) {
      // Local development without Resend: the link is the only way to finish the flow
      logger.warn('Resend not configured - skipping confirmation email', {
        confirmUrl,
      })
      return
    }

    await this.send({
      to,
      subject: `Confirm your ${NEWSLETTER_NAME} sign-up`,
      unsubscribeUrl,
      html: `
        <h2>One more step</h2>
        <p>Confirm your address and you'll get ${NEWSLETTER_NAME}: new macro-friendly recipes, with the
        calories, carbs, fat, and protein for every serving.</p>
        <p><a href="${confirmUrl}"><strong>Confirm my email</strong></a></p>
        <p>Didn't sign up? Ignore this and nothing more will arrive.</p>
      `,
    })
  }

  /**
   * Sent once, right after the address is confirmed
   */
  async sendWelcomeEmail({ to, unsubscribeUrl }: SubscriberEmail): Promise<void> {
    if (!this.resend) {
      logger.warn('Resend not configured - skipping welcome email')
      return
    }

    const site = getBaseUrl()
    await this.send({
      to,
      subject: `Welcome to ${NEWSLETTER_NAME}`,
      unsubscribeUrl,
      html: `
        <h2>You're in</h2>
        <p>Macro Makeovers rebuilds the foods people already love so they keep the flavor and
        fit your macros: more protein, less fat, and every number shown.</p>
        <p>A few places to start:</p>
        <ul>
          <li><a href="${site}/recipes">Every recipe</a>, with the makeover against the traditional version</li>
          <li><a href="${site}/guides/nutrition">The nutrition guide</a>: protein targets and the ratio for each goal</li>
          <li><a href="${site}/basket">The basket</a>: add a few recipes and see what buying them together saves</li>
        </ul>
        <p>${NEWSLETTER_NAME} arrives on Mondays when there's a new recipe. Reply any time, this address reaches a person.</p>
      `,
    })
  }

  private async send({
    to,
    subject,
    html,
    unsubscribeUrl,
  }: SubscriberEmail & { subject: string; html: string }): Promise<void> {
    if (!this.resend) return
    const { error } = await this.resend.emails.send({
      from: FROM_ADDRESS,
      to,
      subject,
      html: withListFooter(html, unsubscribeUrl),
      headers: listHeaders(unsubscribeUrl),
    })
    if (error) {
      logger.error('Failed to send list email', { subject, error: error.message })
      throw new Error(error.message)
    }
    logger.info('List email sent', { subject })
  }

  // One list email to many people, each with their own unsubscribe link. Resend accepts the whole
  // batch or none of it, and ignores a repeat of the same key for 24 hours. Throws on a refusal.
  async sendListBatch(
    recipients: SubscriberEmail[],
    { subject, html }: { subject: string; html: string },
    idempotencyKey: string
  ): Promise<void> {
    if (!this.resend) throw new Error('Resend is not configured')
    const { error } = await this.resend.batch.send(
      recipients.map(({ to, unsubscribeUrl }) => ({
        from: FROM_ADDRESS,
        to,
        subject,
        html: withListFooter(html, unsubscribeUrl),
        headers: listHeaders(unsubscribeUrl),
      })),
      { idempotencyKey }
    )
    if (error) throw new Error(`Resend refused the batch: ${error.message}`)
    logger.info('List batch sent', { subject, count: recipients.length })
  }

  // Subscription emails (welcome, payment failed, cancellation). The webhook logs a failure and
  // carries on, so a send problem never makes Stripe retry an event.
  async sendBillingEmail(to: string, email: BillingEmailContent): Promise<void> {
    if (!this.resend) {
      logger.warn('Resend not configured - skipping billing email', {
        subject: email.subject,
      })
      return
    }

    const paragraphs = email.paragraphs
      .map((text) => `<p>${escapeHtml(text)}</p>`)
      .join('')
    const link = email.link
      ? `<p><a href="${escapeHtml(email.link.href)}">${escapeHtml(email.link.label)}</a></p>`
      : ''

    const { error } = await this.resend.emails.send({
      from: FROM_ADDRESS,
      to,
      replyTo: Env.SUPPORT_EMAIL,
      subject: email.subject,
      html: `${paragraphs}${link}`,
      text: [
        ...email.paragraphs,
        email.link ? `${email.link.label}: ${email.link.href}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    })
    if (error) throw new Error(`Resend refused the email: ${error.message}`)
    logger.info('Billing email sent', { subject: email.subject })
  }
}

export type BillingEmailContent = {
  subject: string
  paragraphs: string[]
  link?: { label: string; href: string }
}
