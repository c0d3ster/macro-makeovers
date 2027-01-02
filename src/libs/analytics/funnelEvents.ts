// The funnel from PRD 05 phase 1 (recipe views are page views, so they need no event), then the actions worth counting along the way. Vercel Analytics shows
// each name as its own custom event, so renaming one starts a new series.
export const FUNNEL_EVENTS = [
  'visit',
  'sign_up',
  'profile_completed',
  'plan_created',
  'upgrade_prompt_seen',
  'checkout_started',
  'subscription_active',
  'subscription_canceled',
] as const

const ACTION_EVENTS = [
  'basket_add',
  'basket_remove',
  'bundle_add',
  'email_subscribe',
  'email_confirmed',
  'goal_view',
  'build_select',
  'list_copy',
  'cart_sent',
  'cart_send_failed',
  'grocer_open',
  'makeover_request',
] as const

export const ANALYTICS_EVENTS = [...FUNNEL_EVENTS, ...ACTION_EVENTS] as const

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number]

// Where the visitor came from, flattened so it fits Vercel's flat event properties
export type SourceProperties = {
  source: string
  medium?: string
  campaign?: string
}

type NoProperties = Record<string, never>

// Vercel only takes flat string, number, boolean, or null values
export type AnalyticsEventProperties = {
  visit: SourceProperties & { path: string }
  sign_up: Partial<SourceProperties> & { method: 'email' | 'google' }
  profile_completed: NoProperties
  plan_created: { recipes?: number }
  // Which paid feature the prompt was for, like 'send_to_cart' or 'book'
  upgrade_prompt_seen: { feature: string }
  checkout_started: NoProperties
  subscription_active: NoProperties
  subscription_canceled: NoProperties
  // 'recipe_page' for the full button, 'card' for the round one on a card photo, 'suggestion' for
  // the basket's "Add it", 'basket' for its recipe list
  basket_add: {
    slug: string
    build?: string
    placement: 'recipe_page' | 'card' | 'suggestion'
  }
  basket_remove: { slug: string; placement: 'recipe_page' | 'card' | 'basket' }
  // Comma-joined, since properties cannot be arrays
  bundle_add: { slugs: string }
  email_subscribe: { path: string }
  email_confirmed: NoProperties
  // Goals and builds live in the query string, which page views leave out
  goal_view: { goal: string }
  build_select: { slug: string; build: string }
  list_copy: { items: number }
  // How many items the grocer took, and how many it had no match for
  cart_sent: { grocer: string; matched: number; unmatched: number }
  cart_send_failed: { grocer: string; code: string }
  grocer_open: { grocer: string }
  // Never what was asked for, since the form is free text
  makeover_request: NoProperties
}

// Events with no required properties can be tracked with just a name
export type TrackArgs<E extends AnalyticsEvent> =
  NoProperties extends AnalyticsEventProperties[E]
    ? [properties?: AnalyticsEventProperties[E]]
    : [properties: AnalyticsEventProperties[E]]

export const isAnalyticsEvent = (name: string): name is AnalyticsEvent =>
  (ANALYTICS_EVENTS as readonly string[]).includes(name)

// Drops undefined values so Vercel does not record them as empty properties
export const toEventProperties = (
  properties: object | undefined
): Record<string, string | number | boolean | null> | undefined => {
  if (!properties) return undefined
  const entries = Object.entries(properties).filter(
    ([, value]) => value !== undefined
  )
  return entries.length ? Object.fromEntries(entries) : undefined
}
