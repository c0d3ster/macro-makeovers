import { date, index, pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core'

import { emailSubscribers } from './emailSubscribers'
import { recipes } from './recipes'

// The Weekly Makeover email. The SQL migration is the source of truth, including RLS (no
// policies: only the server reads or writes these).

// One row per week, even a week with nothing new, so a week is never sent twice
export const newsletterIssues = pgTable('newsletter_issues', {
  id: uuid('id').primaryKey().defaultRandom(),
  // The Monday the issue belongs to
  issueDate: date('issue_date', { mode: 'string' }).notNull().unique(),
  // Held by the run that is sending, so two runs never send at once
  lockedUntil: timestamp('locked_until', { withTimezone: true, mode: 'date' }),
  // Null until every subscriber has been sent it
  completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
    .defaultNow()
    .notNull(),
})

// Recipes the list already knows about. A published recipe with no row goes in the next issue.
export const newsletterRecipes = pgTable(
  'newsletter_recipes',
  {
    recipeId: uuid('recipe_id')
      .primaryKey()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    // Null for recipes that were live before the first issue
    issueId: uuid('issue_id').references(() => newsletterIssues.id, {
      onDelete: 'cascade',
    }),
  },
  (table) => [index('newsletter_recipes_issue_idx').on(table.issueId)]
)

// Who has been sent each issue, so a run that stops halfway picks up where it left off
export const newsletterDeliveries = pgTable(
  'newsletter_deliveries',
  {
    issueId: uuid('issue_id')
      .notNull()
      .references(() => newsletterIssues.id, { onDelete: 'cascade' }),
    subscriberId: uuid('subscriber_id')
      .notNull()
      .references(() => emailSubscribers.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.issueId, table.subscriberId] }),
    index('newsletter_deliveries_subscriber_idx').on(table.subscriberId),
  ]
)
