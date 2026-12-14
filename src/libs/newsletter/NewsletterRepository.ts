import type { NodePgDatabase } from 'drizzle-orm/node-postgres'

import { and, asc, eq, inArray, isNull, lt, notExists, or } from 'drizzle-orm'

import type { RecipeCard } from '@/libs/recipes'
import type { schemas } from '@/models'

import { toRecipeCard } from '@/libs/recipes'
import {
  emailSubscribers,
  newsletterDeliveries,
  newsletterIssues,
  newsletterRecipes,
  recipes,
  users,
} from '@/models'

// Not exported from the newsletter barrel on purpose: it pulls in the Drizzle models, which
// client components that import the newsletter's name must not bundle.

export type NewsletterRecipient = {
  id: string
  email: string
  token: string
  // The theme on their account. Light only when they picked it; dark is the site's default.
  theme: 'dark' | 'light'
}

// Longer than a run can last, so a lock only outlives a run that died
const LOCK_MS = 10 * 60 * 1000

export class NewsletterRepository {
  constructor(private database: NodePgDatabase<typeof schemas>) {}

  // Starts the week's issue with every published recipe the list has not seen. Does nothing when
  // the week already has one. A week with nothing new is recorded as complete, so a recipe
  // published the next day waits for the next issue.
  createIssue = (issueDate: string): Promise<void> =>
    this.database.transaction(async (tx) => {
      const [issue] = await tx
        .insert(newsletterIssues)
        .values({ issueDate })
        .onConflictDoNothing()
        .returning({ id: newsletterIssues.id })
      if (!issue) return

      const fresh = await tx
        .select({ recipeId: recipes.id })
        .from(recipes)
        .where(
          and(
            eq(recipes.status, 'published'),
            notExists(
              tx
                .select({ id: newsletterRecipes.recipeId })
                .from(newsletterRecipes)
                .where(eq(newsletterRecipes.recipeId, recipes.id))
            )
          )
        )
      if (fresh.length === 0) {
        await tx
          .update(newsletterIssues)
          .set({ completedAt: new Date() })
          .where(eq(newsletterIssues.id, issue.id))
        return
      }
      await tx
        .insert(newsletterRecipes)
        .values(fresh.map(({ recipeId }) => ({ recipeId, issueId: issue.id })))
    })

  // The oldest unfinished issue, locked for this run. Undefined when there is none, or another
  // run is sending it.
  claimOpenIssue = async (): Promise<string | undefined> => {
    const [open] = await this.database
      .select({ id: newsletterIssues.id })
      .from(newsletterIssues)
      .where(isNull(newsletterIssues.completedAt))
      .orderBy(asc(newsletterIssues.issueDate))
      .limit(1)
    if (!open) return undefined

    const now = new Date()
    const [claimed] = await this.database
      .update(newsletterIssues)
      .set({ lockedUntil: new Date(now.getTime() + LOCK_MS) })
      .where(
        and(
          eq(newsletterIssues.id, open.id),
          isNull(newsletterIssues.completedAt),
          or(
            isNull(newsletterIssues.lockedUntil),
            lt(newsletterIssues.lockedUntil, now)
          )
        )
      )
      .returning({ id: newsletterIssues.id })
    return claimed?.id
  }

  // The issue's recipes as cards. One unpublished since is left out.
  listIssueRecipes = async (issueId: string): Promise<RecipeCard[]> => {
    const rows = await this.database.query.recipes.findMany({
      where: and(
        eq(recipes.status, 'published'),
        inArray(
          recipes.id,
          this.database
            .select({ id: newsletterRecipes.recipeId })
            .from(newsletterRecipes)
            .where(eq(newsletterRecipes.issueId, issueId))
        )
      ),
      orderBy: asc(recipes.title),
      with: {
        builds: true,
        nutrition: true,
        recipeTags: { with: { tag: true } },
      },
    })
    return rows.flatMap((row) => toRecipeCard(row) ?? [])
  }

  // Confirmed subscribers who have not been sent the issue. The order is fixed, so a retry after
  // a crash asks for the same people.
  listRecipients = async (
    issueId: string,
    limit: number
  ): Promise<NewsletterRecipient[]> => {
    const rows = await this.database
      .select({
        id: emailSubscribers.id,
        email: emailSubscribers.email,
        token: emailSubscribers.token,
        theme: users.theme,
      })
      .from(emailSubscribers)
      .leftJoin(users, eq(users.id, emailSubscribers.userId))
      .where(
        and(
          eq(emailSubscribers.status, 'confirmed'),
          notExists(
            this.database
              .select({ id: newsletterDeliveries.subscriberId })
              .from(newsletterDeliveries)
              .where(
                and(
                  eq(newsletterDeliveries.issueId, issueId),
                  eq(newsletterDeliveries.subscriberId, emailSubscribers.id)
                )
              )
          )
        )
      )
      .orderBy(asc(emailSubscribers.createdAt), asc(emailSubscribers.id))
      .limit(limit)
    return rows.map((row) => ({ ...row, theme: row.theme === 'light' ? 'light' : 'dark' }))
  }

  recordDeliveries = async (
    issueId: string,
    recipients: readonly NewsletterRecipient[]
  ): Promise<void> => {
    await this.database
      .insert(newsletterDeliveries)
      .values(recipients.map(({ id }) => ({ issueId, subscriberId: id })))
      .onConflictDoNothing()
  }

  completeIssue = async (issueId: string): Promise<void> => {
    await this.database
      .update(newsletterIssues)
      .set({ completedAt: new Date(), lockedUntil: null })
      .where(eq(newsletterIssues.id, issueId))
  }

  // Lets the next run pick the issue up right away after a failed send
  releaseIssue = async (issueId: string): Promise<void> => {
    await this.database
      .update(newsletterIssues)
      .set({ lockedUntil: null })
      .where(eq(newsletterIssues.id, issueId))
  }
}
